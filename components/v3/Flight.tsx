"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { createWorld } from "./world";
import { createAmbience } from "./audio";
import { clamp, smooth } from "./motion";
import { clearance } from "./composition";
import { selectWall, type WallLayout, type WallRegion } from "./walls";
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
const debug =
  process.env.NODE_ENV !== "production" ||
  process.env.NEXT_PUBLIC_FLIGHT_DIAGNOSTICS === "1";

function navigateStory(engine: World | null, index: number) {
  if (!engine) return;
  engine.clock.seek(index);
  engine.resetCamera();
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
    navigateStory(world.current, index);
    if (pausedRef.current) togglePause();
  }
  function restart() {
    if (fallback) {
      window.scrollTo(0, 0);
      return;
    }
    world.current?.clock.restart();
    world.current?.resetCamera();
    
    audio.current?.restart();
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
      quality = 1.1;
    let slowTime = 0,
      fastTime = 0,
      elapsed = 0,
      audioTicker = 0;
    let storedContextLost = false;
    let presentedIndex: number | undefined;
    const element = main.current!;
    const scenes = Array.from(
      list.current!.querySelectorAll<HTMLElement>(".landmark"),
    );
    const media = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    if (media.matches) {
      const scheduled = requestAnimationFrame(() => {
        setFallback(true);
        setReady(true);
        setLoaded(100);
      });
      return () => cancelAnimationFrame(scheduled);
    }
    function accessibleFallback() {
      setFallback(true);
      setReady(true);
      for (const el of scenes) {
        el.removeAttribute("inert");
        el.style.removeProperty("--weight");
        el.style.removeProperty("transform");
        el.style.removeProperty("opacity");
        el.style.removeProperty("will-change");
        el.style.removeProperty("visibility");
        el.style.removeProperty("z-index");
      }
    }
    const onWheel = (event: WheelEvent) => {
      if (
        !live.current ||
        dialogPause.current ||
        pausedRef.current ||
        event.target instanceof HTMLInputElement || event.ctrlKey ||
        storedContextLost
      )
        return;
      event.preventDefault();
      const delta =
        event.deltaY *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 560 : 1);
      world.current?.clock.wheel(delta, presentedIndex);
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
          navigateStory(world.current, event.key === "End" ? landmarks.length - 1 : 0);
          return;
        }
        world.current.clock.wheel(
          ["ArrowDown", "PageDown"].includes(event.key) ? 170 : -170,
          presentedIndex,
        );
      }
    };
    let touchY: number | null = null;
    const touchStart = (event: TouchEvent) => {
      touchY = event.target instanceof HTMLInputElement || event.touches.length !== 1
        ? null : event.touches[0]?.clientY ?? null;
    };
    const touchMove = (event: TouchEvent) => {
      if (event.touches.length !== 1) { touchY = null; return; }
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
      world.current?.clock.wheel((touchY - y) * 4, presentedIndex);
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
    scenes.forEach((scene) => { scene.inert = true; });
    let layouts: WallLayout[] = [];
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
    let previousChapter = -1, railValue = -1;
    const visible = new Set<number>();
    const screen = { width: 1, height: 1, header: 77 };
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
        layouts = scenes.map(scene => {
          const layout:WallLayout={width:Math.max(scene.scrollWidth,scene.offsetWidth),
            height:Math.max(scene.scrollHeight,scene.offsetHeight)};
          if (!scene.classList.contains("crew-v3") || width<height) return layout;
          const localBox=(node:HTMLElement):WallRegion=>{
            let x=0,y=0,part:HTMLElement|null=node;
            while(part&&part!==scene){
              x+=part.offsetLeft; y+=part.offsetTop;
              part=part.offsetParent as HTMLElement|null;
            }
            return {x,y,width:Math.max(node.offsetWidth,node.scrollWidth),
              height:Math.max(node.offsetHeight,node.scrollHeight)};
          };
          const photo=scene.querySelector<HTMLElement>("[data-portrait]");
          const copy=scene.querySelector<HTMLElement>(".portrait-type");
          const label=scene.querySelector<HTMLElement>(".landmark-index");
          if(photo&&copy&&label){
            const regions=[localBox(photo),localBox(copy)].sort((a,b)=>a.x-b.x);
            const [left,right]=regions;
            const gapWidth=right.x-left.x-left.width;
            if(gapWidth>0){
              layout.gap={x:left.x+left.width+gapWidth/2,
                y:(left.y+left.height/2+right.y+right.height/2)/2,width:gapWidth};
              layout.regions=[...regions,localBox(label)];
            }
          }
          return layout;
        });
        engine.setWalls(layouts, screen.header);
        introWidth = intro.current?.offsetWidth ?? 0;
        introHeight = intro.current?.offsetHeight ?? 0;
      }
      const dt = frozen ? 0 : Math.min(Math.max(delta, 0.001), 0.065);
      elapsed += dt;
      if (delta > 0.027) {
        slowTime += Math.min(delta, 0.15);
        fastTime = 0;
      } else {
        slowTime = Math.max(0, slowTime - dt * 0.6);
        fastTime += dt;
      }
      if (slowTime > 0.55 && quality > 0.56) {
        quality = Math.max(0.55, quality * 0.8);
        engine.quality(quality);
        slowTime = 0;
      }
      if (fastTime > 12 && quality < 1.1) {
        quality = Math.min(1.1, quality * 1.1);
        engine.quality(quality);
        fastTime = 0;
      }
      // The GSAP ticker can lag the flight clock on a slow frame. Hold the
      // cover angle until the actual copy has faded before starting the chase.
      const coverOpacity = intro.current
        ? Number(intro.current.style.opacity || 1)
        : 0;
      const sample = engine.draw(dt, live.current, coverOpacity > 0.01);
      const selected = selectWall(scenes.length, engine.project);
      const index = selected?.index ?? engine.clock.index;
      presentedIndex = index;
      const landmark = landmarks[index];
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
      if (index !== railValue) element.style.setProperty("--travel", String(index / (landmarks.length - 1)));
      if (rail.current && !inputHold.current && index !== railValue) {
        rail.current.value = String(index);
        rail.current.setAttribute("aria-valuetext", landmark.label);
        railValue = index;
      }
      const painted = [];
      const next = new Set<number>();
      // Only one physically visible wall is exposed at a time. The next
      // wall remains at its original world position until this one exits.
      if (selected) {
        const {index:i, wall} = selected;
        const scene = scenes[i];
        if (!visible.has(i)) {
          scene.style.visibility = "visible";
          scene.style.opacity = "1";
        }
        const layer = "transform";
        if (scene.style.willChange !== layer) scene.style.willChange = layer;
        scene.style.transform = wall.transform;
        scene.style.zIndex=String(Math.max(1,Math.round(12000-wall.depth)));
        const inert = !worldVisible;
        if (scene.inert !== inert) scene.inert = inert;
        next.add(i);
        if(debug) painted.push({id:landmarks[i].id,x:wall.x,y:wall.y,scale:wall.scale,depth:wall.depth,opacity:1});
      }
      for (const i of visible) if (!next.has(i)) {
        scenes[i].style.visibility="hidden";
        scenes[i].style.willChange="auto";
        scenes[i].inert=true;
      }
      visible.clear();
      for (const i of next) visible.add(i);
      const compositionTime = debug ? performance.now() - composeStart : 0;
      if (previousChapter !== landmark.chapter) {
        previousChapter = landmark.chapter;
        setActiveChapter(previousChapter);
      }
      const isArrival = landmark.arrival && sample.progress >= 0.9999;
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
          story: {index,id:landmark.id,chapter:landmark.chapter,total:landmarks.length},
          landmarks: painted,
          coverBounds,
          model: "A350",
          audio: audio.current?.state() ?? null,
        });
    }
    void createWorld(canvas.current!, (value) => {
      if (!stop) setLoaded(value);
    }, landmarks)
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
                SCROLL TO FLY <span>↕</span>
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
                  <span className="micro">{String(i+1).padStart(2,"0")}</span>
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
