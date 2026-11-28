const filenames = ["flight", "storm", "clear"];

function seamless(context: AudioContext, original: AudioBuffer) {
  const overlap = Math.min(
    Math.floor(original.sampleRate * 0.72),
    Math.floor(original.length / 5),
  );
  const length = original.length - overlap;
  const buffer = context.createBuffer(
    original.numberOfChannels,
    length,
    original.sampleRate,
  );
  for (let channel = 0; channel < original.numberOfChannels; channel++) {
    const input = original.getChannelData(channel),
      output = buffer.getChannelData(channel);
    for (let i = 0; i < overlap; i++) {
      const mix = i / overlap;
      output[i] =
        input[length + i] * Math.cos((mix * Math.PI) / 2) +
        input[i] * Math.sin((mix * Math.PI) / 2);
    }
    output.set(input.subarray(overlap, length), overlap);
  }
  return buffer;
}
export function createAmbience() {
  const context = new AudioContext();
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1700;
  const main = context.createGain();
  main.gain.value = 0;
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -15;
  const meter = context.createAnalyser();
  meter.fftSize = 64;
  filter.connect(main);
  main.connect(compressor);
  compressor.connect(meter);
  meter.connect(context.destination);
  const levels = filenames.map(() => {
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(filter);
    return gain;
  });
  const sources: AudioBufferSourceNode[] = [];
  const bytes = new Uint8Array(64);
  let enabled = false,
    paused = false,
    disposed = false,
    ended = false;
  let currentAccent: AudioBufferSourceNode | null = null;
  function cancelAccent() {
    currentAccent?.stop();
    currentAccent = null;
  }
  let lastAccent = -10,
    accents = 0;
  const noise = context.createBuffer(
    1,
    Math.floor(context.sampleRate * 0.3),
    context.sampleRate,
  );
  let seed = 129;
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    samples[i] = seed / 2147483648 - 1;
  }
  const ready = Promise.all(
    filenames.map(async (name, index) => {
      const file = await fetch("/audio/" + name + ".mp3");
      if (!file.ok) throw new Error("Ambient track unavailable");
      const decoded = await context.decodeAudioData(await file.arrayBuffer());
      if (disposed) return;
      const track = context.createBufferSource();
      track.buffer = seamless(context, decoded);
      track.loop = true;
      track.connect(levels[index]);
      track.start();
      sources[index] = track;
    }),
  );
  // Loading starts with the gesture. Prevent an unhandled rejection if the tab is closed.
  void ready.catch(() => {});
  function sync() {
    main.gain.setTargetAtTime(
      enabled && !paused && !ended ? 0.65 : 0,
      context.currentTime,
      0.14,
    );
  }
  return {
    async start() {
      enabled = true;
      const resumed = context.resume();
      sync();
      await Promise.all([ready, resumed]);
    },
    mute() {
      enabled = false;
      cancelAccent();
      main.gain.cancelScheduledValues(context.currentTime);
      main.gain.setValueAtTime(0, context.currentTime);
    },
    pause(value: boolean) {
      paused = value;
      sync();
      if (value) {
        cancelAccent();
        void context.suspend().catch(() => {});
      } else if (enabled) void context.resume().catch(() => {});
    },
    restart() {
      ended = false;
      accents = 0;
      lastAccent = -10;
      cancelAccent();
      sync();
    },
    accent(exiting: boolean) {
      const now = context.currentTime;
      if (
        !enabled ||
        paused ||
        ended ||
        document.hidden ||
        context.state !== "running" ||
        now - lastAccent < 1.25 ||
        sources.filter(Boolean).length < 3
      )
        return;
      lastAccent = now;
      accents++;
      const hiss = context.createBufferSource();
      hiss.buffer = noise;
      currentAccent = hiss;
      const band = context.createBiquadFilter();
      band.type = "bandpass";
      band.Q.value = 0.8;
      band.frequency.setValueAtTime(exiting ? 1150 : 530, now);
      band.frequency.exponentialRampToValueAtTime(
        exiting ? 420 : 1450,
        now + 0.25,
      );
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(exiting ? 0.024 : 0.041, now + 0.073);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.29);
      hiss.connect(band);
      band.connect(gain);
      gain.connect(main);
      hiss.onended = () => {
        if (currentAccent === hiss) currentAccent = null;
        hiss.disconnect();
        band.disconnect();
        gain.disconnect();
      };
      hiss.start(now);
    },
    mix(storm: number, boost: number, clear: number, finish: number) {
      ended = finish >= 1;
      sync();
      const now = context.currentTime;
      levels[0].gain.setTargetAtTime(
        0.41 * (1 - storm) * (1 - clear),
        now,
        0.28,
      );
      levels[1].gain.setTargetAtTime(0.35 * storm, now, 0.34);
      levels[2].gain.setTargetAtTime(
        0.43 * clear * (1 - storm) * (1 - finish),
        now,
        0.34,
      );
      filter.frequency.setTargetAtTime(
        1400 + 2200 * boost - storm * 500,
        now,
        0.24,
      );
      for (const node of sources)
        node?.playbackRate.setTargetAtTime(1 + boost * 0.055, now, 0.38);
    },
    peak() {
      meter.getByteTimeDomainData(bytes);
      return bytes.reduce((n, x) => Math.max(n, Math.abs(x - 128)), 0) / 128;
    },
    state() {
      return {
        running: context.state === "running",
        accents,
        enabled,
        paused,
        loaded: sources.filter(Boolean).length,
        gain: main.gain.value,
      };
    },
    dispose() {
      disposed = true;
      cancelAccent();
      for (const node of sources) node?.stop();
      void context.close().catch(() => {});
    },
  };
}
