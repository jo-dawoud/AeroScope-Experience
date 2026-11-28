"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { createWorld } from "./world";
import { createAmbience } from "./audio";
import { clamp, cuePose, damp, smooth } from "./motion";
import { ReadingClock } from "./reading-clock";
import { clearance, composePanel, safePanel, type PanelLayout } from "./composition";
import {
  chapters,
  evidence,
  landmarks,
  LandmarkContent,
  source,
} from "./landmarks";
import questions from "@/data/business-questions.json";
import { checkpoints as stops } from "./journey";

type World = Awaited<ReturnType<typeof createWorld>>;
type Sound = ReturnType<typeof createAmbience>;
type Drawer = "route" | "evidence";
const fmt = new Intl.NumberFormat("en-US");
const mobileQuery = "(max-width: 1100px) and (hover: none) and (pointer: coarse)";
const debug =
  process.env.NODE_ENV !== "production" ||
  process.env.NEXT_PUBLIC_FLIGHT_DIAGNOSTICS === "1";

function navigateStory(engine: World | null, reading: ReadingClock, index: number) {
  const from = landmarks[reading.index];
  const to = landmarks[index];
  reading.select(index);
  if (!engine) return;
  const { clock } = engine;
  const distance = clock.distance;
  const gap = distance >= 0 && distance <= clock.length
    ? to.u * clock.length - distance
    : (to.u - from.u) * clock.length;
  clock.navigate(distance + clamp(gap, -1200, 1200));
}

function measurePanel(scene: HTMLElement, crew: boolean): PanelLayout {
  const width = scene.offsetWidth;
  const height = scene.offsetHeight;
  const parts = crew
    ? Array.from(
        scene.querySelectorAll<HTMLElement>("[data-compose]"),
        (part) => {
          let left = 0,
            top = 0;
          let node: HTMLElement | null = part;
          while (node && node !== scene) {
            left += node.offsetLeft;
            top += node.offsetTop;
            node = node.offsetParent as HTMLElement | null;
          }
          return {
            name: part.dataset.compose!,
            left: left - 7,
            top: top - 4,
            right: left + Math.max(part.offsetWidth, part.scrollWidth) + 7,
            bottom: top + Math.max(part.offsetHeight, part.scrollHeight) + 7,
          };
        },
      )
    : [
        {
          name: "landmark",
          left: -9,
          top: -6,
          right: Math.max(width, scene.scrollWidth) + 11,
          bottom: Math.max(height, scene.scrollHeight) + 8,
        },
      ];
  return { width, height, parts };
}

function buildCue(element: HTMLElement, index: number) {
  const main = element.querySelectorAll("[data-word] > span, [data-word] > em");
  const facts = element.querySelectorAll("[data-detail]");
  const portrait = element.querySelector("[data-portrait]");
  const roles = element.querySelectorAll("[data-role]");
  const tokens = element.querySelectorAll("[data-token]");
  const bars = element.querySelectorAll("[data-bar]");
  const timeline = gsap.timeline({
    paused: true,
    defaults: { ease: "power2.out" },
  });
  const timing = { progress: 0 };
  timeline.to(timing, { progress: 1, duration: 1, ease: "none" }, 0);
  if (main.length)
    timeline.fromTo(
      main,
      {
        clipPath: "inset(-0.2em 100% -0.25em -0.08em)",
        x: index % 2 ? 38 : -38,
      },
      {
        clipPath: "inset(-0.2em -0.12em -0.25em -0.08em)",
        x: 0,
        duration: 0.23,
        stagger: 0.04,
      },
      0,
    );
  if (facts.length)
    timeline.fromTo(
      facts,
      { opacity: 0, y: 13 },
      { opacity: 1, y: 0, stagger: 0.04, duration: 0.18 },
      0.07,
    );
  if (roles.length)
    timeline.fromTo(
      roles,
      { opacity: 0, clipPath: "inset(0 100% 0 0)" },
      {
        opacity: 1,
        clipPath: "inset(0 0% 0 0)",
        stagger: 0.05,
        duration: 0.18,
      },
      0.1,
    );
  if (portrait) {
    timeline.fromTo(
      portrait,
      { clipPath: index % 2 ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)" },
      { clipPath: "inset(0 0 0 0)", duration: 0.32 },
      0,
    );
    timeline.fromTo(
      portrait.querySelector("img"),
      { scale: 0.96, xPercent: index % 2 ? 2 : -2 },
      { scale: 1, xPercent: 0, duration: 0.37 },
      0,
    );
  }
  tokens.forEach((token, i) =>
    timeline.fromTo(
      token,
      {
        x: (i - 1) * 41,
        y: i % 2 ? -42 : 32,
        rotate: (i - 1) * 14,
        opacity: 0.24,
      },
      { x: 0, y: 0, rotate: 0, opacity: 1, duration: 0.3 },
      0.07 + i * 0.035,
    ),
  );
  const codeLines = element.querySelectorAll("[data-code-line]");
  const chartLabels = element.querySelectorAll("[data-chart-label]");
  if (codeLines.length)
    timeline.fromTo(
      codeLines,
      { clipPath: "inset(0 100% 0 0)", opacity: 0 },
      {
        clipPath: "inset(0 0% 0 0)",
        opacity: 1,
        stagger: 0.035,
        duration: 0.18,
      },
      0.08,
    );
  if (chartLabels.length)
    timeline.fromTo(
      chartLabels,
      { opacity: 0, y: 7 },
      { opacity: 1, y: 0, duration: 0.16, stagger: 0.035 },
      0.12,
    );
  bars.forEach((bar, i) =>
    timeline.fromTo(
      bar,
      { scaleX: 0 },
      { scaleX: 1, duration: 0.25 },
      0.08 + i * 0.04,
    ),
  );
  const numbers = Array.from(
    element.querySelectorAll<HTMLElement>("[data-number]"),
  ).map((el) => ({
    el,
    value: Number(el.dataset.number),
    decimals: Number(el.dataset.decimal),
  }));
  const arc = element.querySelector("[data-arc]");
  const line = element.querySelector<SVGPathElement>("[data-trend]");
  const dot = element.querySelector("[data-dot]");
  const pins = element.querySelectorAll<HTMLElement>("[data-pin]");
  const count = element
    .querySelector("[data-word]")
    ?.classList.contains("large-count");
  let pathLength = 0,
    last = -1;
  return {
    paint(value: number) {
      if (
        value === last ||
        (Math.abs(value - last) < 0.002 && value !== 0 && value !== 1)
      )
        return;
      last = value;
      timeline.progress(value);
      const amount = smooth(0.08, count ? 0.69 : 0.74, value);
      for (const { el, decimals, value: full } of numbers) {
        const text = decimals
          ? (full * amount).toFixed(decimals)
          : fmt.format(Math.round(full * amount));
        if (el.textContent !== text) el.textContent = text;
      }
      arc?.setAttribute("stroke-dasharray", `${81.39 * amount} 100`);
      if (line && dot) {
        pathLength ||= line.getTotalLength();
        const drawn = smooth(0.12, 0.83, value);
        line.setAttribute("stroke-dasharray", `${drawn} 1`);
        const point = line.getPointAtLength(pathLength * drawn);
        dot.setAttribute("cx", String(point.x));
        dot.setAttribute("cy", String(point.y));
        pins.forEach(
          (pin, i) =>
            (pin.style.opacity = String(
              smooth(0.36 + i * 0.24, 0.52 + i * 0.24, value),
            )),
        );
      }
    },
    dispose() {
      timeline.revert();
      timeline.kill();
    },
  };
}

export default function Flight({
  portraits,
}: {
  portraits: Record<string, string>;
}) {
  const main = useRef<HTMLElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    list = useRef<HTMLDivElement>(null),
    intro = useRef<HTMLDivElement>(null);
  const drawer = useRef<HTMLDialogElement>(null),
    rail = useRef<HTMLInputElement>(null);
  const world = useRef<World | null>(null),
    audio = useRef<Sound | null>(null);
  const launching = useRef(false),
    live = useRef(false),
    pausedRef = useRef(false),
    dialogPause = useRef(false);
  const muted = useRef(true),
    inputHold = useRef(false),
    readableMode = useRef<() => void>(() => {});
  const [reading] = useState(() => new ReadingClock(landmarks.map((stop) => stop.minimum)));
  const [loaded, setLoaded] = useState(0),
    [ready, setReady] = useState(false),
    [fallback, setFallback] = useState(false);
  const [opened, setOpened] = useState(false),
    [opening, setOpening] = useState(false),
    [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(false),
    [arrival, setArrival] = useState(false),
    [activeChapter, setActiveChapter] = useState(0);
  const [panel, setPanel] = useState<Drawer>("route");
  const [audioIssue, setAudioIssue] = useState(false);
  const [layoutIssue, setLayoutIssue] = useState(false);
  const [mobile, setMobile] = useState(false);

  function changeSound(enable: boolean) {
    muted.current = !enable;
    if (!enable) {
      audio.current?.mute();
      setSound(false);
      return;
    }
    try {
      const ambience = (audio.current ??= createAmbience());
      ambience.pause(
        pausedRef.current || dialogPause.current || document.hidden,
      );
      setSound(true);
      setAudioIssue(false);
      void ambience.start().catch(() => {
        if (audio.current === ambience) {
          ambience.mute();
          muted.current = true;
          setSound(false);
          setAudioIssue(true);
        }
      });
    } catch {
      muted.current = true;
      setSound(false);
      setAudioIssue(true);
    }
  }

  function enter(audible: boolean, skip = false) {
    if (!ready || launching.current) return;
    launching.current = true;
    if (audible) changeSound(true);
    setOpening(true);
    if (!fallback && !skip) {
      live.current = true;
      gsap
        .timeline({ onComplete: finishEntrance })
        .to(".intro-inner", {
          opacity: 0,
          x: -35,
          filter: "blur(9px)",
          duration: 0.38,
          ease: "power2.in",
        })
        .fromTo(
          ".lift-vapor",
          { scale: 0.65, opacity: 0 },
          { scale: 1.22, opacity: 1, duration: 0.76, ease: "power2.inOut" },
          0.12,
        )
        .to(
          ".cover-v3",
          { opacity: 0, duration: 1.05, ease: "power2.out" },
          0.58,
        );
    } else {
      live.current = true;
      finishEntrance();
    }
  }
  function finishEntrance() {
    setOpened(true);
    setOpening(false);
    requestAnimationFrame(() =>
      main.current
        ?.querySelector<HTMLButtonElement>(".controls-v3 button")
        ?.focus({ preventScroll: true }),
    );
  }
  function togglePause() {
    const value = !pausedRef.current;
    pausedRef.current = value;
    reading.interrupt();
    setPaused(value);
    audio.current?.pause(value || document.hidden || dialogPause.current);
  }
  function jump(index: number) {
    drawer.current?.close();
    if (fallback) {
      document
        .getElementById(landmarks[index].id)
        ?.scrollIntoView({ block: "start" });
      return;
    }
    navigateStory(world.current, reading, index);
    if (pausedRef.current) togglePause();
  }
  function restart() {
    if (fallback) {
      window.scrollTo(0, 0);
      return;
    }
    world.current?.clock.restart();
    world.current?.resetCamera();
    reading.select(0, false);
    audio.current?.restart();
    if (pausedRef.current) togglePause();
    setArrival(false);
  }
  function showDrawer(type: Drawer) {
    setPanel(type);
    dialogPause.current = true;
    reading.interrupt();
    audio.current?.pause(true);
    drawer.current?.showModal();
  }

  useEffect(() => {
    let stop = false,
      animation = 0,
      last = 0,
      quality = 1.25;
    let slowTime = 0,
      fastTime = 0,
      elapsed = 0,
      audioTicker = 0;
    let storedContextLost = false;
    const element = main.current!;
    const scenes = Array.from(
      list.current!.querySelectorAll<HTMLElement>(".landmark"),
    );
    const mobileMedia = window.matchMedia(mobileQuery);
    let mobileMode = mobileMedia.matches;
    queueMicrotask(() => setMobile(mobileMode));
    quality = mobileMode ? 0.9 : 1.25;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        (window.matchMedia("(max-width: 800px)").matches && !mobileMode)) {
      const scheduled = requestAnimationFrame(() => {
        setFallback(true);
        setReady(true);
        setLoaded(100);
      });
      return () => cancelAnimationFrame(scheduled);
    }
    const cues = scenes.map(buildCue);
    const images = scenes.map((scene) => Array.from(scene.querySelectorAll("img")));
    function imageReady(image: HTMLImageElement) {
      return image.complete && image.naturalWidth > 0;
    }
    images.flat().forEach(imageReady);
    function accessibleFallback() {
      setFallback(true);
      setReady(true);
      for (const [i, el] of scenes.entries()) {
        cues[i].paint(1);
        el.removeAttribute("inert");
        el.style.removeProperty("--weight");
      }
    }
    readableMode.current = () => {
      storedContextLost = true;
      audio.current?.pause(true);
      accessibleFallback();
    };
    const onWheel = (event: WheelEvent) => {
      if (
        !live.current ||
        dialogPause.current ||
        pausedRef.current ||
        event.ctrlKey ||
        storedContextLost
      )
        return;
      event.preventDefault();
      const delta =
        event.deltaY *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 560 : 1);
      world.current?.clock.wheel(delta);
    };
    const onKey = (event: KeyboardEvent) => {
      if (
        !live.current ||
        !world.current ||
        dialogPause.current ||
        pausedRef.current ||
        event.target instanceof HTMLInputElement
      )
        return;
      if (
        ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(
          event.key,
        )
      ) {
        event.preventDefault();
        if (event.key === "Home" || event.key === "End") {
          navigateStory(world.current, reading, event.key === "End" ? landmarks.length - 1 : 0);
          return;
        }
        world.current.clock.wheel(
          ["ArrowDown", "PageDown"].includes(event.key) ? 170 : -170,
        );
      }
    };
    let touchY: number | null = null;
    const touchStart = (event: TouchEvent) => {
      if (mobileMode && (event.touches.length !== 1 ||
          (event.target as HTMLElement).closest("button, a, input, dialog, .flight-head, .flight-foot"))) {
        touchY = null;
        return;
      }
      touchY = event.touches[0]?.clientY ?? null;
    };
    const touchMove = (event: TouchEvent) => {
      if (
        touchY === null ||
        event.touches.length !== 1 ||
        dialogPause.current ||
        pausedRef.current ||
        !live.current ||
        storedContextLost
      )
        return;
      event.preventDefault();
      const y = event.touches[0].clientY;
      world.current?.clock.wheel((touchY - y) * 4);
      touchY = y;
    };
    const touchEnd = () => { touchY = null; };
    function visibility() {
      last = 0;
      reading.interrupt();
      audio.current?.pause(
        document.hidden || pausedRef.current || dialogPause.current,
      );
    }
    let layoutDirty = true;
    function resize() {
      layoutDirty = true;
      const nextMobile = mobileMedia.matches;
      if (nextMobile !== mobileMode) {
        mobileMode = nextMobile;
        setMobile(nextMobile);
        quality = nextMobile ? 0.9 : 1.25;
        world.current?.setMobile(nextMobile);
      }
    }
    function onLost(event: Event) {
      event.preventDefault();
      storedContextLost = true;
      cancelAnimationFrame(animation);
      accessibleFallback();
    }
    scenes.forEach((scene) => { scene.inert = true; });
    let layouts: PanelLayout[] = [];
    const observer = new ResizeObserver(resize);
    scenes.forEach((scene) => {
      observer.observe(scene);
      if (scene.classList.contains("crew-v3"))
        scene
          .querySelectorAll("[data-compose]")
          .forEach((part) => observer.observe(part));
    });
    if (intro.current) observer.observe(intro.current);
    void document.fonts.ready.then(resize);
    const accents = new Set([
      "departure",
      "normalize",
      "processed",
      "sql-rate",
      "cancellations",
      "crew-0",
      "landing",
    ]);
    let previousChapter = 0,
      railValue = -1,
      previousIndex = -1,
      previousRevision = -1,
      lift = 0,
      drift = 0,
      accentPhase = "";
    let recovered = false;
    const screen = { width: 1, height: 1, header: 77, perspective: 1000 };
    let introWidth = 0,
      introHeight = 0,
      introInset = 0;
    function render(now: number) {
      if (stop || storedContextLost) return;
      animation = requestAnimationFrame(render);
      if (document.hidden) return;
      const engine = world.current;
      if (!engine) return;
      const delta = last ? (now - last) / 1000 : 0.016;
      last = now;
      const frozen = pausedRef.current || dialogPause.current;
      if ((!live.current || frozen) && elapsed > 0 && !layoutDirty) return;
      if (layoutDirty) {
        layoutDirty = false;
        const width = element.clientWidth;
        const height = element.clientHeight;
        if (screen.width !== width || screen.height !== height) engine.resize();
        screen.width = width;
        screen.height = height;
        const header = element.querySelector<HTMLElement>(".flight-head")!;
        screen.header = mobileMode ? header.offsetTop + header.offsetHeight : header.offsetHeight;
        screen.perspective = parseFloat(
          getComputedStyle(list.current!).perspective,
        );
        layouts = scenes.map((scene, i) => measurePanel(scene, landmarks[i].crew));
        introWidth = intro.current?.offsetWidth ?? 0;
        introHeight = intro.current?.offsetHeight ?? 0;
      }
      const dt = frozen ? 0 : Math.min(Math.max(delta, 0.001), 0.2);
      elapsed += dt;
      if (delta > 0.039) {
        slowTime += dt;
        fastTime = 0;
      } else {
        slowTime = Math.max(0, slowTime - dt * 0.6);
        fastTime += dt;
      }
      if (slowTime > 1.05 && quality > 0.61) {
        quality = Math.max(0.59, quality * 0.79);
        engine.quality(quality);
        slowTime = 0;
      }
      if (fastTime > 8 && quality < (mobileMode ? 0.88 : 1.03)) {
        quality = Math.min(mobileMode ? 0.9 : 1.25, quality * 1.15);
        engine.quality(quality);
        fastTime = 0;
      }
      // The GSAP ticker can lag the flight clock on a slow frame. Hold the
      // cover angle until the actual copy has faded before starting the chase.
      const coverOpacity = intro.current
        ? Number(intro.current.style.opacity || 1)
        : 0;
      const frame = reading.frame;
      const index = frame.index;
      const landmark = landmarks[index];
      const sample = engine.draw(dt, live.current, coverOpacity > 0.01, landmark);
      const composeStart = debug ? performance.now() : 0;
      const aircraft = sample.aircraftBounds;
      const worldVisible = element.classList.contains("is-open");
      let coverBounds;
      if (intro.current && aircraft) {
        const { width, height } = screen;
        const left = width * 0.08;
        const inset = clamp(
          left + introWidth + 36 - aircraft.left,
          0,
          width * 0.039,
        );
        const nextInset = Math.round(inset * 100) / 100;
        if (nextInset !== introInset) {
          introInset = nextInset;
          intro.current.style.setProperty("--cover-inset", `${introInset}px`);
        }
        if (debug) {
          const leftEdge =
            left - introInset - 9 + (Number(gsap.getProperty(intro.current, "x")) || 0);
          const top = height / 2 - introHeight * 0.48;
          const rect = {
            left: leftEdge,
            right: leftEdge + introWidth + 12,
            top,
            bottom: top + introHeight,
          };
          coverBounds = {
            ...rect,
            opacity: coverOpacity,
            clearance: clearance(rect, aircraft),
          };
        }
      }
      const haze = sample.coverOcclusion * (live.current ? 0.37 : 0);
      element.style.setProperty("--haze", String(haze));
      element.style.setProperty("--travel", String(index / (landmarks.length - 1)));
      if (rail.current && !inputHold.current && index !== railValue) {
        rail.current.value = String(index);
        rail.current.setAttribute("aria-valuetext", landmark.label);
        railValue = index;
      }
      if (frame.revision !== previousRevision) {
        if (previousIndex >= 0) {
          const previous = scenes[previousIndex];
          previous.style.setProperty("--weight", "0");
          previous.inert = true;
        }
        previousIndex = index;
        previousRevision = frame.revision;
        accentPhase = "";
        lift = 0;
        drift = 0;
        recovered = false;
      }
      const scene = scenes[index];
      const hullDrift = aircraft ? (aircraft.top / screen.height - 0.68) * 2.5 : 0;
      drift = damp(drift, hullDrift + sample.bank * 0.35, 4, dt);
      const pose = cuePose(landmark, frame, drift);
      const mobileY = screen.header + 13 + layouts[index].height * pose.scale / 2;
      if (mobileMode) {
        pose.x = (screen.width > screen.height ? 27 : 50) +
          landmark.side * (1 - frame.entrance + frame.exit) * 3;
        pose.y = 100 * mobileY / screen.height;
        pose.angle = 0;
      }
      let x = (pose.x * screen.width) / 100;
      let scale = pose.scale;
      let angle = pose.angle;
      const projectedHull = aircraft ?? (mobileMode ? {
        left: screen.width * 0.28, right: screen.width * 0.72,
        top: screen.height * 0.75, bottom: screen.height * 0.94,
      } : {
        left: screen.width * 0.37, right: screen.width * 0.65,
        top: screen.height * 0.74, bottom: screen.height * 0.91,
      });
      let composition = composePanel(
        layouts[index], screen, projectedHull,
        { ...pose, x, y: (pose.y * screen.height) / 100 }, lift, dt,
      );
      if (frame.phase === "hold" && frame.unreadable >= 0.5) recovered = true;
      if (recovered) {
        const safe = safePanel(layouts[index], screen, projectedHull, {
          x, y: (pose.y * screen.height) / 100, scale, angle,
        });
        if (safe) {
          x = safe.pose.x;
          scale = safe.pose.scale;
          angle = safe.pose.angle;
          composition = safe.placement;
        }
      }
      lift = composition.lift;
      const opacity = pose.weight * composition.visibility;
      cues[index].paint(pose.cue);
      scene.style.setProperty(
        "--pose",
        `translate3d(${x.toFixed(2)}px,${composition.y.toFixed(2)}px,0) translate(-50%,-50%) scale(${scale.toFixed(4)}) rotateY(${angle.toFixed(2)}deg)`,
      );
      scene.style.setProperty("--weight", opacity.toFixed(4));
      const inert = !worldVisible || opacity < 0.64;
      if (scene.inert !== inert) scene.inert = inert;

      const complete = frame.entrance === 1;
      const fits = composition.bounds.every((bounds) =>
        bounds.left >= 0 && bounds.right <= screen.width &&
        bounds.top >= 0 && bounds.bottom <= screen.height,
      );
      const mediaReady = (document.fonts.status === "loaded" || recovered) && images[index].every(imageReady);
      const fullyReadable = worldVisible && frame.phase === "hold" &&
        complete && opacity >= 0.9 && fits && mediaReady && composition.clearance > 0;
      if (worldVisible && !frozen && frame.phase === "hold" &&
          frame.unreadable >= 3 && !fullyReadable) {
        // A broken image or an impossible viewport must expose the complete
        // readable journey instead of leaving the aircraft alone forever.
        storedContextLost = true;
        setLayoutIssue(true);
        accessibleFallback();
        return;
      }
      const readable = worldVisible && !frozen
        ? reading.advance(delta, fullyReadable)
        : frame.readable;

      const accentReady = (frame.phase === "enter" && frame.entrance >= 0.24) ||
        (frame.phase === "exit" && frame.exit >= 0.12);
      if (worldVisible && accents.has(landmark.id) && accentReady && accentPhase !== frame.phase) {
        accentPhase = frame.phase;
        const isSeekEntrance = frame.explicitlySelected && frame.phase === "enter";
        if (!isSeekEntrance && !muted.current && !engine.clock.navigating && !frozen)
          audio.current?.accent(frame.phase === "exit");
      }
      const compositionTime = debug ? performance.now() - composeStart : 0;
      if (previousChapter !== landmark.chapter) {
        previousChapter = landmark.chapter;
        setActiveChapter(previousChapter);
      }
      const isArrival = landmark.arrival && complete;
      if (element.dataset.arrived !== String(isArrival)) {
        element.dataset.arrived = String(isArrival);
        setArrival(isArrival);
      }
      if (elapsed - audioTicker > 0.075) {
        audioTicker = elapsed;
        audio.current?.mix(
          sample.storm,
          smooth(25, 160, Math.abs(sample.velocity)),
          smooth(stops.normalize, stops.processed + 0.035, sample.storyAir),
          smooth(0.6, 0.998, sample.finish),
        );
        element.style.setProperty(
          "--meter",
          String(
            muted.current ? 0 : clamp((audio.current?.peak() ?? 0) * 4, 0, 1),
          ),
        );
      }
      if (debug)
        canvas.current!.dataset.flight = JSON.stringify({
          ...sample,
          frameTime: delta,
          compositionTime,
          quality,
          story: {
            ...frame,
            readable,
            id: landmark.id,
            chapter: landmark.chapter,
            total: landmarks.length,
            complete,
            fits,
            mediaReady,
            recovered,
            fullyReadable,
            opacity: worldVisible ? opacity : 0,
          },
          landmarks: [{
            ...pose,
            id: landmark.id,
            y: (100 * composition.y) / screen.height,
            opacity: worldVisible ? opacity : 0,
            weight: opacity,
            clearance: composition.clearance,
            bounds: composition.bounds,
          }],
          coverBounds,
          model: "A350",
          audio: audio.current?.state() ?? null,
        });
    }
    if (mobileMode && !canvas.current!.getContext("webgl2")) {
      accessibleFallback();
    } else void createWorld(canvas.current!, (value) => {
      if (!stop) setLoaded(value);
    }, mobileMode)
      .then((engine) => {
        if (stop) {
          engine.dispose();
          return;
        }
        world.current = engine;
        setReady(true);
        animation = requestAnimationFrame(render);
      })
      .catch(() => {
        if (!stop) { storedContextLost = true; accessibleFallback(); }
      });
    element.addEventListener("wheel", onWheel, { passive: false });
    element.addEventListener("touchstart", touchStart, { passive: true });
    element.addEventListener("touchmove", touchMove, { passive: false });
    element.addEventListener("touchend", touchEnd);
    element.addEventListener("touchcancel", touchEnd);
    window.addEventListener("resize", resize);
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", visibility);
    canvas.current!.addEventListener("webglcontextlost", onLost);
    const canvasElement = canvas.current!;
    return () => {
      stop = true;
      cancelAnimationFrame(animation);
      observer.disconnect();
      cues.forEach((cue) => cue.dispose());
      world.current?.dispose();
      world.current = null;
      audio.current?.dispose();
      audio.current = null;
      element.removeEventListener("wheel", onWheel);
      element.removeEventListener("touchstart", touchStart);
      element.removeEventListener("touchmove", touchMove);
      element.removeEventListener("touchend", touchEnd);
      element.removeEventListener("touchcancel", touchEnd);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", visibility);
      canvasElement.removeEventListener("webglcontextlost", onLost);
    };
  }, [reading]);

  return (
    <main
      ref={main}
      className={`aeroscope ${fallback ? "static-flight" : ""} ${opened ? "is-open" : ""} ${mobile ? "mobile-flight" : ""}`}
    >
      <canvas className="flight-world" ref={canvas} aria-hidden="true" />
      {layoutIssue && (
        <p className="layout-fallback-note" role="status">
          The flight layout could not fit this screen. The complete readable journey is shown below.
        </p>
      )}
      <div className="mist-pass" aria-hidden="true" />
      <div className="film-edges" aria-hidden="true" />
      <header className="flight-head">
        <a
          className="airmark"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            if (opened) jump(0);
          }}
        >
          <svg viewBox="0 0 30 30" aria-hidden="true">
            <path d="m3 21 12-17 12 17M8 21h14m-13 4h12" />
          </svg>
          AeroScope
        </a>
        <span className="flight-code micro">
          FLIGHT STUDY <i /> UNITED STATES / 2015
        </span>
        {opened && (
          <div className="controls-v3">
            <button
              data-action="sound"
              onClick={() => changeSound(!sound)}
              aria-label={sound ? "Mute ambience" : "Enable ambience"}
              aria-pressed={sound}
            >
              <span className="meter" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              {sound ? "SOUND ON" : "SOUND OFF"}
            </button>
            {!fallback && (
              <button data-action="pause" data-paused={paused} aria-label={mobile ? (paused ? "Resume flight" : "Pause flight") : undefined} onClick={togglePause}>
                {paused ? "RESUME" : "PAUSE"}
              </button>
            )}
            <button data-action="plan" aria-label={mobile ? "Open flight plan" : undefined} onClick={() => showDrawer("route")}>
              FLIGHT PLAN <b>+</b>
            </button>
            {mobile && !fallback && (
              <button data-action="readable" aria-label="Readable mode" onClick={() => readableMode.current()}>
                READABLE
              </button>
            )}
          </div>
        )}
      </header>
      <div className="world-typography" ref={list} inert={!opened}>
        {landmarks.map((landmark) => (
          <article
            id={landmark.id}
            key={landmark.id}
            className={`landmark ${landmark.crew ? "crew-v3" : ""} ${landmark.arrival ? "arrival-v3" : ""} ${landmark.id === "departure" ? "departure-v3" : ""}`}
            aria-label={landmark.label}
            data-side={landmark.side}
          >
            <div className="landmark-index micro" data-compose="chapter label">
              <span>{String(landmark.chapter + 1).padStart(2, "0")}</span>
              <i />
              {chapters[landmark.chapter].name}
            </div>
            <LandmarkContent id={landmark.id} portraits={portraits} />
            {landmark.arrival && (
              <button className="replay-v3 micro" onClick={restart}>
                ↺ REPLAY FLIGHT
              </button>
            )}
          </article>
        ))}
      </div>
      {opened && (
        <footer className="flight-foot">
          <div className="status-v3 micro">
            <span className="signal" />
            <strong>
              {arrival
                ? "Arrived"
                : paused
                  ? "Paused"
                  : chapters[activeChapter].name}
            </strong>
            <span>
              {String(activeChapter + 1).padStart(2, "0")} /{" "}
              {String(chapters.length).padStart(2, "0")}
            </span>
          </div>
          {!fallback && (
            <div className="route-rail">
              <span className="micro route-hint">
                {mobile ? "SWIPE UP TO ACCELERATE" : "SCROLL TO ACCELERATE"} <span>{mobile ? "↑" : "↓"}</span>
              </span>
              <input
                type="range"
                ref={rail}
                min="0"
                max={landmarks.length - 1}
                defaultValue="0"
                aria-label="Story progress"
                onPointerDown={() => {
                  inputHold.current = true;
                }}
                onPointerUp={() => {
                  inputHold.current = false;
                }}
                onPointerCancel={() => {
                  inputHold.current = false;
                }}
                onChange={(event) => {
                  jump(Number(event.target.value));
                }}
              />
            </div>
          )}
          <button
            onClick={() => showDrawer("evidence")}
            className="micro evidence-v3"
          >
            EVIDENCE &amp; SOURCES ↗
          </button>
        </footer>
      )}
      {!opened && (
        <div className="cover-v3">
          <div className="cover-grid" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="intro-inner" ref={intro}>
            <p className="intro-kicker micro">
              <span className="signal" /> AEROSCOPE / FLIGHT 001
            </p>
            <h1>
              <span className="intro-title-first">Beyond</span>
              <span className="intro-title-second">
                the Delay<span>.</span>
              </span>
            </h1>
            <p className="intro-sub">A journey through 5.8 million flights.</p>
            <div className="intro-actions">
              <button
                className="explore-v3"
                disabled={!ready || opening}
                onClick={() => enter(true)}
              >
                <span>{ready ? "Explore" : "Preparing flight"}</span>
                <span aria-hidden="true">{ready ? "↗" : loaded + "%"}</span>
              </button>
              <button
                className="silent-v3"
                disabled={!ready || opening}
                onClick={() => enter(false)}
              >
                Explore muted
              </button>
            </div>
            <div className="load-v3 micro" role="status">
              <span>
                <i style={{ width: loaded + "%" }} />
              </span>
              {!ready
                ? "LOADING AIRCRAFT & ATMOSPHERE"
                : fallback
                  ? "READABLE EDITION"
                  : "SOUND ON FOR THE FULL EXPERIENCE"}
            </div>
          </div>
          <span className="cover-foot-left micro">
            DEPI · DATA ANALYSIS TRACK · ROUND 5
          </span>
          <span className="cover-foot-right micro">01 / DEPARTURE</span>
          <div className="lift-vapor" aria-hidden="true" />
        </div>
      )}
      {audioIssue && (
        <p className="audio-warning micro" role="status">
          AMBIENCE UNAVAILABLE · FLIGHT CONTINUES SILENTLY
        </p>
      )}
      <dialog
        ref={drawer}
        className="v3-drawer"
        onClose={() => {
          dialogPause.current = false;
          reading.interrupt();
          audio.current?.pause(pausedRef.current || document.hidden);
        }}
      >
        <button
          className="close-v3"
          aria-label="Close dialog"
          onClick={() => drawer.current?.close()}
        >
          ×
        </button>
        <p className="micro">AEROSCOPE / FLIGHT 001</p>
        <h2>{panel === "route" ? "Flight plan" : "Evidence"}</h2>
        {panel === "route" ? (
          <ol>
            {chapters.map((chapter, i) => (
              <li key={chapter.name}>
                <button onClick={() => jump(chapter.index)}>
                  <span className="micro">0{i + 1}</span>
                  {chapter.name}
                  <span>↗</span>
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <>
            <p>
              Historical U.S. domestic flights in 2015. Arrival delay uses
              eligible completed flights and a 15-minute threshold. Cancellation
              rates use all scheduled flights.
            </p>
            <p>
              <a href={evidence}>Reference results ↗</a> ·{" "}
              <a href={source + "/tree/main/Power_BI"}>Original report ↗</a> ·{" "}
              <a href="/ASSET_CREDITS.md">Asset credits ↗</a>
            </p>
            {questions.map((question) => (
              <details key={question.id}>
                <summary>{question.question}</summary>
                <p>{question.reference_answer}</p>
                {question.missing && <p>{question.missing}</p>}
              </details>
            ))}
          </>
        )}
      </dialog>
    </main>
  );
}
