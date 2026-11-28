"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { createWorld } from "./world";
import { createAmbience } from "./audio";
import { clamp, cuePose, cueWindow, damp, smooth } from "./motion";
import { clearance, composePanel, type PanelLayout } from "./composition";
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
const debug =
  process.env.NODE_ENV !== "production" ||
  process.env.NEXT_PUBLIC_FLIGHT_DIAGNOSTICS === "1";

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
        duration: 0.33,
        stagger: 0.09,
      },
      0,
    );
  if (facts.length)
    timeline.fromTo(
      facts,
      { opacity: 0, y: 13 },
      { opacity: 1, y: 0, stagger: 0.08, duration: 0.26 },
      0.12,
    );
  if (roles.length)
    timeline.fromTo(
      roles,
      { opacity: 0, clipPath: "inset(0 100% 0 0)" },
      {
        opacity: 1,
        clipPath: "inset(0 0% 0 0)",
        stagger: 0.12,
        duration: 0.27,
      },
      0.24,
    );
  if (portrait) {
    timeline.fromTo(
      portrait,
      { clipPath: index % 2 ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)" },
      { clipPath: "inset(0 0 0 0)", duration: 0.57 },
      0,
    );
    timeline.fromTo(
      portrait.querySelector("img"),
      { scale: 0.96, xPercent: index % 2 ? 2 : -2 },
      { scale: 1, xPercent: 0, duration: 0.8 },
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
      { x: 0, y: 0, rotate: 0, opacity: 1, duration: 0.61 },
      0.14 + i * 0.065,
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
        stagger: 0.12,
        duration: 0.32,
      },
      0.2,
    );
  if (chartLabels.length)
    timeline.fromTo(
      chartLabels,
      { opacity: 0, y: 7 },
      { opacity: 1, y: 0, duration: 0.26, stagger: 0.08 },
      0.35,
    );
  bars.forEach((bar, i) =>
    timeline.fromTo(
      bar,
      { scaleX: 0 },
      { scaleX: 1, duration: 0.43 },
      0.16 + i * 0.09,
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
    inputHold = useRef(false);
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
    const engine = world.current;
    if (engine) engine.clock.navigate(landmarks[index].u * engine.clock.length);
    if (pausedRef.current) togglePause();
  }
  function restart() {
    if (fallback) {
      window.scrollTo(0, 0);
      return;
    }
    world.current?.clock.restart();
    world.current?.resetCamera();
    if (pausedRef.current) togglePause();
    setArrival(false);
  }
  function showDrawer(type: Drawer) {
    setPanel(type);
    dialogPause.current = true;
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
    const media = window.matchMedia(
      "(max-width: 800px), (prefers-reduced-motion: reduce)",
    );
    if (media.matches) {
      const scheduled = requestAnimationFrame(() => {
        setFallback(true);
        setReady(true);
        setLoaded(100);
      });
      return () => cancelAnimationFrame(scheduled);
    }
    const cues = scenes.map(buildCue);
    function accessibleFallback() {
      setFallback(true);
      setReady(true);
      for (const [i, el] of scenes.entries()) {
        cues[i].paint(1);
        el.removeAttribute("inert");
        el.style.removeProperty("--weight");
      }
    }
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
          world.current.clock.navigate(
            event.key === "End" ? world.current.clock.length : 0,
          );
          return;
        }
        world.current.clock.wheel(
          ["ArrowDown", "PageDown"].includes(event.key) ? 170 : -170,
        );
      }
    };
    let touchY: number | null = null;
    const touchStart = (event: TouchEvent) => {
      touchY = event.touches[0]?.clientY ?? null;
    };
    const touchMove = (event: TouchEvent) => {
      if (
        touchY === null ||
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
    function visibility() {
      last = 0;
      audio.current?.pause(
        document.hidden || pausedRef.current || dialogPause.current,
      );
    }
    let layoutDirty = true;
    function resize() {
      layoutDirty = true;
    }
    function onLost(event: Event) {
      event.preventDefault();
      storedContextLost = true;
      cancelAnimationFrame(animation);
      accessibleFallback();
    }
    const windows = landmarks.map((_, index) => cueWindow(landmarks, index));
    const cards = scenes.map(() => ({
      visible: false,
      inert: false,
      projectionY: 0,
      lift: 0,
    }));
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
    let previousU = 0,
      previousChapter = 0,
      railValue = -1,
      seekOpacity = 1;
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
        screen.header = element.querySelector<HTMLElement>(".flight-head")!.offsetHeight;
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
      if (fastTime > 8 && quality < 1.03) {
        quality = Math.min(1.25, quality * 1.15);
        engine.quality(quality);
        fastTime = 0;
      }
      // The GSAP ticker can lag the flight clock on a slow frame. Hold the
      // cover angle until the actual copy has faded before starting the chase.
      const coverOpacity = intro.current
        ? Number(intro.current.style.opacity || 1)
        : 0;
      const sample = engine.draw(dt, live.current, undefined, coverOpacity > 0.01);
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
      const u = sample.progress;
      const targetSeekOpacity = engine.clock.navigating
        ? 1 - smooth(185, 375, Math.abs(sample.velocity))
        : 1;
      seekOpacity = damp(seekOpacity, targetSeekOpacity, 16, dt);
      const haze = sample.coverOcclusion * (live.current ? 0.37 : 0);
      element.style.setProperty("--haze", String(haze));
      element.style.setProperty("--travel", String(u));
      const nextRail = Math.round(u * 1000);
      if (rail.current && !inputHold.current && nextRail !== railValue) {
        rail.current.value = String(nextRail);
        railValue = nextRail;
      }
      let best = 0,
        minDistance = 1;
      const diagnostic:
        | Array<
            ReturnType<typeof cuePose> & {
              id: string;
              depth: number;
              projected: boolean;
              opacity: number;
              clearance: number;
              bounds: ReturnType<typeof composePanel>["bounds"];
            }
          >
        | undefined = debug ? [] : undefined;
      for (const [index, landmark] of landmarks.entries()) {
        const diff = u - landmark.u;
        if (Math.abs(diff) < minDistance) {
          minDistance = Math.abs(diff);
          best = index;
        }
        const window = windows[index];
        const scene = scenes[index];
        const card = cards[index];
        const inWindow =
          diff >= window.enterAt &&
          (window.stop.arrival || diff <= window.exitAt);
        if (!inWindow) {
          if (card.visible || !card.inert) {
            scene.style.setProperty("--weight", "0");
            scene.inert = true;
            card.visible = false;
            card.inert = true;
            card.projectionY = 0;
            card.lift = 0;
          }
          continue;
        }
        const projection = engine.project(index);
        card.projectionY = damp(card.projectionY, projection.y, 16, dt);
        const pose = cuePose(window, u, card.projectionY);
        const safeDepth = Number.isFinite(projection.depth)
          ? smooth(3, 25, projection.depth)
          : 0;
        pose.weight *= safeDepth * seekOpacity;
        const x = (pose.x * screen.width) / 100;
        const composition = composePanel(
          layouts[index],
          screen,
          aircraft,
          { ...pose, x, y: (pose.y * screen.height) / 100 },
          card.lift,
          dt,
        );
        card.lift = composition.lift;
        pose.weight *= composition.visibility;
        cues[index].paint(pose.cue);
        // All transforms are ready before opacity becomes nonzero, even after a seek.
        scene.style.setProperty(
          "--pose",
          `translate3d(${x.toFixed(2)}px,${composition.y.toFixed(2)}px,0) translate(-50%,-50%) scale(${pose.scale.toFixed(4)}) rotateY(${pose.angle.toFixed(2)}deg)`,
        );
        scene.style.setProperty("--weight", pose.weight.toFixed(4));
        const inert = pose.weight < 0.64;
        if (card.inert !== inert) scene.inert = inert;
        card.inert = inert;
        card.visible = true;
        diagnostic?.push({
          id: landmark.id,
          depth: projection.depth,
          projected: projection.projected,
          ...pose,
          y: (100 * composition.y) / screen.height,
          opacity: worldVisible ? pose.weight : 0,
          clearance: composition.clearance,
          bounds: composition.bounds,
        });
        if (
          live.current &&
          !muted.current &&
          accents.has(landmark.id) &&
          Math.abs(sample.velocity) < 170 &&
          !engine.clock.navigating &&
          pose.weight > 0.08 &&
          Math.abs(u - previousU) < 0.007
        ) {
          const entry = landmark.u + window.enterAt * 0.62;
          const exit = landmark.u + window.releaseAt + 0.003;
          if (previousU < entry && u >= entry) audio.current?.accent(false);
          else if (!landmark.arrival && previousU < exit && u >= exit)
            audio.current?.accent(true);
        }
      }
      const compositionTime = debug ? performance.now() - composeStart : 0;
      previousU = u;
      if (previousChapter !== landmarks[best].chapter) {
        previousChapter = landmarks[best].chapter;
        setActiveChapter(previousChapter);
      }
      const isArrival = u > 0.989;
      if (element.dataset.arrived !== String(isArrival)) {
        element.dataset.arrived = String(isArrival);
        setArrival(isArrival);
      }
      if (elapsed - audioTicker > 0.075) {
        audioTicker = elapsed;
        audio.current?.mix(
          sample.storm,
          smooth(25, 160, Math.abs(sample.velocity)),
          smooth(stops.normalize, stops.processed + 0.035, u),
          smooth(0.944, 1, u),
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
          landmarks: diagnostic,
          coverBounds,
          model: "A350",
          audio: audio.current?.state() ?? null,
        });
    }
    void createWorld(canvas.current!, (value) => {
      if (!stop) setLoaded(value);
    })
      .then((engine) => {
        if (stop) {
          engine.dispose();
          return;
        }
        world.current = engine;
        engine.setAnchors(landmarks);
        setReady(true);
        animation = requestAnimationFrame(render);
      })
      .catch(() => {
        if (!stop) accessibleFallback();
      });
    element.addEventListener("wheel", onWheel, { passive: false });
    element.addEventListener("touchstart", touchStart, { passive: true });
    element.addEventListener("touchmove", touchMove, { passive: false });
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
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", visibility);
      canvasElement.removeEventListener("webglcontextlost", onLost);
    };
  }, []);

  return (
    <main
      ref={main}
      className={`aeroscope ${fallback ? "static-flight" : ""} ${opened ? "is-open" : ""}`}
    >
      <canvas className="flight-world" ref={canvas} aria-hidden="true" />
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
              <button onClick={togglePause}>
                {paused ? "RESUME" : "PAUSE"}
              </button>
            )}
            <button onClick={() => showDrawer("route")}>
              FLIGHT PLAN <b>+</b>
            </button>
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
                SCROLL TO ACCELERATE <span>↓</span>
              </span>
              <input
                type="range"
                ref={rail}
                min="0"
                max="1000"
                defaultValue="0"
                aria-label="Flight progress"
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
                  const engine = world.current;
                  if (engine) {
                    engine.clock.navigate(
                      (Number(event.target.value) / 1000) * engine.clock.length,
                    );
                    if (pausedRef.current) togglePause();
                  }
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
