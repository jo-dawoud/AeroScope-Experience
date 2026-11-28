import { clamp, damp, smooth } from "./motion";

export type ScreenRect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type PanelLayout = {
  width: number;
  height: number;
  parts: (ScreenRect & { name: string })[];
};

type Screen = {
  width: number;
  height: number;
  header: number;
  perspective: number;
};
type Placement = { x: number; y: number; scale: number; angle: number };

export function clearance(a: ScreenRect, b: ScreenRect) {
  return Math.max(
    a.left - b.right,
    b.left - a.right,
    a.top - b.bottom,
    b.top - a.bottom,
  );
}

function projectedParts(panel: PanelLayout, screen: Screen, pose: Placement) {
  const angle = (pose.angle * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const cx = screen.width / 2;
  const cy = screen.height / 2;
  return panel.parts.map(({ name, left, top, right, bottom }) => {
    // Match the article's centered scale/rotateY and its parent's CSS perspective.
    const a = (left - panel.width / 2) * pose.scale;
    const b = (right - panel.width / 2) * pose.scale;
    const fa = screen.perspective / (screen.perspective + a * sin);
    const fb = screen.perspective / (screen.perspective + b * sin);
    const x1 = cx + (pose.x + a * cos - cx) * fa;
    const x2 = cx + (pose.x + b * cos - cx) * fb;
    const topY = pose.y + (top - panel.height / 2) * pose.scale - cy;
    const bottomY = pose.y + (bottom - panel.height / 2) * pose.scale - cy;
    return {
      name,
      left: Math.min(x1, x2),
      right: Math.max(x1, x2),
      top: cy + Math.min(topY * fa, topY * fb),
      bottom: cy + Math.max(bottomY * fa, bottomY * fb),
      minFactor: Math.min(fa, fb),
      maxFactor: Math.max(fa, fb),
    };
  });
}

export function composePanel(
  panel: PanelLayout,
  screen: Screen,
  aircraft: ScreenRect | null,
  ideal: Placement,
  previousLift: number,
  dt: number,
) {
  const gap = clamp(screen.width * 0.018, 24, 34);
  const parts = projectedParts(panel, screen, ideal);
  let requested = 0;
  let required = 0;
  let available = Infinity;
  for (const part of parts) {
    available = Math.min(
      available,
      (part.top - screen.header - 12) / part.maxFactor,
    );
    if (!aircraft) continue;
    const horizontal = Math.max(
      aircraft.left - part.right,
      part.left - aircraft.right,
    );
    const rise = part.bottom - aircraft.top + gap;
    const approach = 1 - smooth(gap, gap + 100, horizontal);
    requested = Math.max(requested, ((rise + 12) / part.minFactor) * approach);
    if (horizontal < gap) required = Math.max(required, rise / part.minFactor);
  }
  // A soft approach absorbs bank motion. The hard limit keeps even a delayed
  // frame outside the aircraft padding, including after reversals and resize.
  const lift = Math.min(
    Math.max(0, available),
    Math.max(required, damp(previousLift, requested, 13, dt)),
  );
  const y = ideal.y - lift;
  const bounds = parts.map(
    ({ name, left, right, top, bottom, minFactor, maxFactor }) => ({
      name,
      left,
      right,
      top: top - lift * maxFactor,
      bottom: bottom - lift * minFactor,
    }),
  );
  const distance = aircraft
    ? Math.min(...bounds.map((part) => clearance(part, aircraft)))
    : 0;
  const visibility = smooth(0, gap, distance);
  return { y, lift, bounds, clearance: distance, visibility };
}
