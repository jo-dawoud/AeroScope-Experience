"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createFlight } from "./flight";
import { Beats, beatNames, chapterStarts, chapterNames, source } from "./beats";
import questions from "@/data/business-questions.json";

const total = beatNames.length;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const easing = gsap.parseEase("power2.inOut");
const pretty = new Intl.NumberFormat("en-US");

export default function Flight({
  portraits,
}: {
  portraits: Record<string, string>;
}) {
  const root = useRef<HTMLElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    stage = useRef<HTMLDivElement>(null);
  const curtain = useRef<HTMLDivElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const started = useRef(false),
    guide = useRef(false),
    progress = useRef(0);
  const tracks = useRef<HTMLAudioElement[]>([]),
    context = useRef<AudioContext | null>(null),
    filter = useRef<BiquadFilterNode | null>(null);
  const [opened, setOpened] = useState(false),
    [entering, setEntering] = useState(false),
    [sound, setSound] = useState(false),
    [playing, setPlaying] = useState(false),
    [fallback, setFallback] = useState(false),
    [active, setActive] = useState(0),
    [drawer, setDrawer] = useState<"index" | "sources">("index");
  const motion = useRef(false),
    audioOn = useRef(false);
  const analyser = useRef<AnalyserNode | null>(null);

  function mix(p: number, immediate = false) {
    const storm =
      easing(clamp((p - 0.205) / 0.043)) *
      (1 - easing(clamp((p - 0.28) / 0.045)));
    const clear = easing(clamp((p - 0.46) / 0.17));
    const end = 1 - easing(clamp((p - 0.91) / 0.09));
    const gains = [
      0.16 * (1 - storm) * (1 - clear),
      0.14 * storm,
      0.15 * clear,
    ].map((g) => g * end);
    tracks.current.forEach((track, i) => {
      const volume = audioOn.current && !document.hidden ? gains[i] : 0;
      gsap.killTweensOf(track);
      if (immediate) track.volume = volume;
      else gsap.to(track, { volume, duration: 1.05, overwrite: true });
    });
    if (filter.current && context.current)
      filter.current.frequency.setTargetAtTime(
        3600 - storm * 1200,
        context.current.currentTime,
        0.22,
      );
  }

  function startSound() {
    audioOn.current = true;
    if (!tracks.current.length) {
      tracks.current = ["flight", "storm", "clear"].map((name) => {
        const track = new Audio("/audio/" + name + ".mp3");
        track.loop = true;
        track.volume = 0;
        return track;
      });
      try {
        const ctx = new AudioContext();
        context.current = ctx;
        const lowpass = ctx.createBiquadFilter();
        lowpass.type = "lowpass";
        lowpass.frequency.value = 3600;
        const meter = ctx.createAnalyser();
        meter.fftSize = 64;
        lowpass.connect(meter);
        meter.connect(ctx.destination);
        analyser.current = meter;
        filter.current = lowpass;
        tracks.current.forEach((track) =>
          ctx.createMediaElementSource(track).connect(lowpass),
        );
      } catch {
        /* HTML audio remains available on browsers without Web Audio. */
      }
    }
    void context.current?.resume().catch(() => {});
    const attempts = tracks.current.map((track) => track.play());
    setSound(true);
    mix(progress.current);
    void Promise.all(attempts).catch(() => {
      audioOn.current = false;
      setSound(false);
      tracks.current.forEach((track) => track.pause());
    });
  }

  function mute() {
    if (!audioOn.current) {
      startSound();
      return;
    }
    audioOn.current = false;
    setSound(false);
    mix(progress.current, true);
    tracks.current.forEach((track) => track.pause());
  }

  function explore(audible: boolean) {
    if (started.current) return;
    started.current = true;
    if (audible) startSound();
    setEntering(true);
    if (!motion.current) {
      setOpened(true);
      setEntering(false);
      return;
    }
    gsap
      .timeline({
        onComplete: () => {
          setOpened(true);
          setEntering(false);
          document
            .querySelector<HTMLElement>(".flight-controls button")
            ?.focus({ preventScroll: true });
        },
      })
      .fromTo(
        ".entry-cloud",
        { scale: 0.04, opacity: 0.4 },
        { scale: 3.4, opacity: 1, duration: 0.76, ease: "power2.in" },
      )
      .set(".cover-content", { visibility: "hidden" })
      .to(".cover", {
        clipPath: "circle(0% at 95% 8%)",
        duration: 0.82,
        ease: "power3.inOut",
      });
  }

  function navigate(i: number) {
    dialog.current?.close();
    if (fallback) {
      stage.current
        ?.querySelectorAll(".beat")
        [i]?.scrollIntoView({ block: "start" });
      return;
    }
    const max = ScrollTrigger.maxScroll(window);
    scrollTo({ top: (max * (i + 0.41)) / total, behavior: "instant" });
  }

  useEffect(() => {
    document.documentElement.classList.add("flight-page");
    gsap.registerPlugin(ScrollTrigger);
    const media = window.matchMedia(
      "(max-width: 850px), (prefers-reduced-motion: reduce)",
    );
    let engine: ReturnType<typeof createFlight> | undefined;
    let trigger: gsap.core.Timeline | undefined;
    let frame = 0,
      last = 0,
      lastMix = -1;
    const beats = Array.from(
      stage.current!.querySelectorAll<HTMLElement>(".beat"),
    );
    function paint(p: number) {
      progress.current = p;
      let i = Math.min(total - 1, Math.floor(p * total));
      if (p === 1) i = total - 1;
      const local = p * total - i;
      root.current?.style.setProperty("--progress", String(p));
      root.current!.dataset.beat = String(i);
      setActive(i);
      if (Math.abs(p - lastMix) > 0.012) {
        mix(p);
        lastMix = p;
      }
      if (!document.hidden) engine?.draw(p);
      for (const [index, beat] of beats.entries()) {
        const visible = index === i;
        beat.toggleAttribute("inert", !visible);
        beat.classList.toggle("current", visible);
        if (!visible) continue;
        const enter = easing(clamp(local / 0.21));
        const leave = easing(clamp((local - 0.79) / 0.21));
        const hold = local > 0.79 ? 1 - leave : enter;
        beat.style.setProperty(
          "--hold",
          String(
            index === 0
              ? Math.max(0.8, hold)
              : index === total - 1
                ? enter
                : hold,
          ),
        );
        beat.style.setProperty("--in", String(index === 0 ? 1 : enter));
        beat.style.setProperty(
          "--out",
          String(index === total - 1 ? 0 : leave),
        );
        beat.style.setProperty("--local", String(local));
        const variants = Array.from(
          beat.querySelectorAll<HTMLElement>("[data-variant]"),
        );
        const v = Math.min(
          variants.length - 1,
          Math.floor(local * variants.length),
        );
        for (const [j, variant] of variants.entries()) {
          const phase = clamp(local * variants.length - j);
          const intro = easing(clamp(phase / 0.23)),
            outro = easing(clamp((phase - 0.79) / 0.21));
          variant.toggleAttribute("inert", j !== v);
          variant.classList.toggle("variant-current", j === v);
          variant.style.setProperty("--variant-in", String(intro));
          variant.style.setProperty("--variant-out", String(outro));
        }
        const amount = easing(clamp((local - 0.09) / 0.45));
        beat.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
          const n = Number(el.dataset.count);
          el.textContent = el.dataset.decimal
            ? (n * amount).toFixed(2)
            : pretty.format(Math.round(n * amount));
        });
        beat
          .querySelector("[data-arc]")
          ?.setAttribute("stroke-dasharray", 81.39 * amount + " 100");
        const line = beat.querySelector<SVGPathElement>("[data-line]");
        if (line) {
          const drawn = easing(clamp((local - 0.034) / 0.34));
          line.setAttribute("stroke-dasharray", drawn + " 1");
          const point = line.getPointAtLength(line.getTotalLength() * drawn);
          const cursor = beat.querySelector("[data-cursor]");
          cursor?.setAttribute("cx", String(point.x));
          cursor?.setAttribute("cy", String(point.y));
        }
        const barProgress = i === 5 ? clamp((local - 0.5) * 2) : local;
        beat
          .querySelectorAll<HTMLElement>("[data-bar]")
          .forEach(
            (bar, j) =>
              (bar.style.transform = `scaleX(${easing(clamp((barProgress - 0.12 - j * 0.08) / 0.37))})`),
          );
        beat
          .querySelectorAll<HTMLElement>("[data-code]")
          .forEach((line, j) =>
            line.classList.toggle("scan", Math.floor(local * 3) === j),
          );
      }
    }
    const setup = () => {
      trigger?.scrollTrigger?.kill();
      trigger?.kill();
      engine?.dispose();
      engine = undefined;
      motion.current = !media.matches;
      if (motion.current) {
        try {
          engine = createFlight(canvas.current!);
        } catch {
          motion.current = false;
        }
      }
      const simple = !motion.current;
      setFallback(simple);
      if (simple) {
        for (const beat of beats) {
          beat.removeAttribute("inert");
          beat
            .querySelectorAll("[inert]")
            .forEach((el) => el.removeAttribute("inert"));
          beat.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
            const n = Number(el.dataset.count);
            el.textContent = el.dataset.decimal
              ? n.toFixed(2)
              : pretty.format(n);
          });
          beat
            .querySelector("[data-line]")
            ?.removeAttribute("stroke-dasharray");
          beat
            .querySelector("[data-arc]")
            ?.setAttribute("stroke-dasharray", "81.39 100");
          beat
            .querySelectorAll<HTMLElement>("[data-bar]")
            .forEach((el) => el.style.removeProperty("transform"));
        }
        return;
      }
      const state = { p: 0 };
      trigger = gsap.timeline({
        scrollTrigger: {
          trigger: root.current,
          start: "top top",
          end: "bottom bottom",
          scrub: true,
        },
      });
      trigger.to(state, {
        p: 1,
        duration: 1,
        ease: "none",
        onUpdate: () => paint(state.p),
      });
      paint(trigger.scrollTrigger?.progress ?? 0);
    };
    setup();
    const resize = () => {
      engine?.resize();
      engine?.draw(progress.current);
    };
    const stop = () => {
      guide.current = false;
      setPlaying(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (
        [
          "ArrowUp",
          "ArrowDown",
          "PageUp",
          "PageDown",
          "Home",
          "End",
          " ",
        ].includes(e.key)
      )
        stop();
    };
    const visibility = () => {
      last = 0;
      if (document.hidden) {
        stop();
        tracks.current.forEach((t) => t.pause());
        void context.current?.suspend();
      } else if (audioOn.current) {
        void context.current?.resume();
        tracks.current.forEach((t) => void t.play().catch(() => {}));
        mix(progress.current);
      }
    };
    const samples = new Uint8Array(64);
    const tick = (now: number) => {
      if (analyser.current && audioOn.current && !document.hidden) {
        analyser.current.getByteTimeDomainData(samples);
        const peak = samples.reduce(
          (max, x) => Math.max(max, Math.abs(x - 128)),
          0,
        );
        root.current?.style.setProperty("--loudness", String(clamp(peak / 8)));
      }
      if (last && guide.current && !document.hidden && started.current) {
        if (scrollY >= ScrollTrigger.maxScroll(window) - 1) stop();
        else
          scrollBy({
            top: Math.min(now - last, 65) * 0.086,
            behavior: "instant",
          });
      }
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    media.addEventListener("change", setup);
    window.addEventListener("resize", resize);
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.documentElement.classList.remove("flight-page");
      cancelAnimationFrame(frame);
      trigger?.scrollTrigger?.kill();
      trigger?.kill();
      engine?.dispose();
      tracks.current.forEach((t) => {
        gsap.killTweensOf(t);
        t.pause();
      });
      void context.current?.close();
      media.removeEventListener("change", setup);
      window.removeEventListener("resize", resize);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  useEffect(() => {
    if (opened) {
      ScrollTrigger.refresh();
      ScrollTrigger.update();
    }
  }, [opened]);

  const chapter = chapterStarts.findLastIndex((start) => start <= active);
  return (
    <main
      ref={root}
      className={`flight ${fallback ? "fallback" : ""} ${opened ? "opened" : ""}`}
    >
      <div className="flight-stage" ref={stage} inert={!opened}>
        <canvas ref={canvas} className="world" aria-hidden="true" />
        <div className="world-scrim" />
        <div className="flight-header">
          <a
            href="#"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              navigate(0);
            }}
          >
            AeroScope<span>.</span>
          </a>
          <p className="mono">FLIGHT STUDY / 2015</p>
          <div className="flight-controls">
            <button
              onClick={mute}
              aria-pressed={sound}
              aria-label={sound ? "Mute sound" : "Enable sound"}
            >
              <span
                className={sound ? "sound-wave live" : "sound-wave"}
                aria-hidden="true"
              >
                <i />
                <i />
                <i />
                <i />
              </span>{" "}
              {sound ? "Sound on" : "Sound off"}
            </button>
            {!fallback && (
              <button
                onClick={() => {
                  guide.current = !guide.current;
                  setPlaying(guide.current);
                }}
                aria-pressed={playing}
              >
                {playing ? "Pause" : "Auto flight"}
              </button>
            )}
            <button
              onClick={() => {
                guide.current = false;
                setPlaying(false);
                setDrawer("index");
                dialog.current?.showModal();
              }}
            >
              Index <span aria-hidden="true">+</span>
            </button>
          </div>
        </div>
        <div className="scene-frame">
          <Beats portraits={portraits} />
        </div>
        <div className="flight-footer">
          <p className="mono">
            {String(chapter + 1).padStart(2, "0")} / {chapterNames[chapter]}
          </p>
          <div className="flight-track" aria-hidden="true">
            <i />
            {active === 0 && <span>Scroll to fly ↓</span>}
          </div>
          <button
            onClick={() => {
              guide.current = false;
              setPlaying(false);
              setDrawer("sources");
              dialog.current?.showModal();
            }}
          >
            Evidence &amp; sources ↗
          </button>
        </div>
      </div>
      {!opened && (
        <div
          className="cover"
          ref={curtain}
          aria-label="AeroScope introduction"
        >
          <div className="cover-top">
            <span className="brand">
              AeroScope<span>.</span>
            </span>
            <span className="mono">A FLIGHT DATA EXPERIENCE</span>
          </div>
          <div className="cover-content">
            <span className="mono eyebrow">United States / 2015</span>
            <h1>
              AeroScope<span>.</span>
            </h1>
            <p>A journey through 5.8 million flights.</p>
            <div className="entry-actions">
              <button
                className="explore"
                disabled={entering}
                onClick={() => explore(true)}
              >
                Explore <span aria-hidden="true">↗</span>
              </button>
              <button
                className="quiet"
                disabled={entering}
                onClick={() => explore(false)}
              >
                Explore muted
              </button>
            </div>
            <span className="mono sound-hint">
              Sound on for the full experience
            </span>
          </div>
          <div className="cover-coordinates">
            <span>01 / DEPARTURE</span>
            <span>DEPI DATA ANALYSIS / ROUND 5</span>
          </div>
          <div className="entry-cloud" aria-hidden="true" />
        </div>
      )}
      <dialog ref={dialog} className="drawer">
        <button
          className="drawer-close"
          onClick={() => dialog.current?.close()}
          aria-label="Close drawer"
        >
          ×
        </button>
        <h2>{drawer === "index" ? "Flight plan" : "Evidence & sources"}</h2>
        {drawer === "index" ? (
          <ol>
            {chapterNames.map((name, i) => (
              <li key={name}>
                <button onClick={() => navigate(chapterStarts[i])}>
                  <small>0{i + 1}</small>
                  {name}
                  <span>↗</span>
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <>
            <p>
              Historical U.S. domestic flights. Arrival delay uses eligible
              completed flights and a 15-minute threshold. Cancellation rate
              uses all scheduled flights.
            </p>
            <p>
              <a href={source + "/tree/main/Power_BI"}>
                Original Power BI report ↗
              </a>{" "}
              ·{" "}
              <a href={source + "/tree/main/SQL/Results"}>
                Reference results ↗
              </a>
            </p>
            {questions.map((q) => (
              <details key={q.id}>
                <summary>{q.question}</summary>
                <p>{q.reference_answer}</p>
                {q.missing && <p>Partial coverage · {q.missing}</p>}
              </details>
            ))}
          </>
        )}
      </dialog>
    </main>
  );
}
