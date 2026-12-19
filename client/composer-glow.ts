/// <reference lib="dom" />
import { PASS_SECONDS, REST_SECONDS, type Effect } from "../shared/appearance";
import type { CompanionStatus, TemporaryPose } from "../shared/state-machine";

export const colors = {
  idle: "#dae7fb",
  typing: "#93dbfa",
  running: "#b6a2ff",
  background: "#5ae6e1",
  permission: "#ffc571",
  complete: "#81ebad",
  error: "#ff8994",
  offline: "#9298a2",
};
type State = keyof typeof colors;
export function resolveGlowState(
  status: CompanionStatus,
  pose: TemporaryPose | null,
  agent?: string,
): State {
  if (status === "permission" || status === "offline") return status;
  if (status === "error" || agent === "error") return "error";
  if (agent === "running" || agent === "initializing") return "running";
  if (pose?.kind === "completion") return "complete";
  return status === "busy" ? "background" : "idle";
}

// Only inspect the footer's own pane. Never fall back to a document-wide editor.
export function composer(anchor: HTMLElement) {
  let pane = anchor.closest('[data-testid="agent-chat-scroll"]')?.parentElement;
  for (let i = 0; pane && i < 12; i++, pane = pane.parentElement) {
    const roots = pane.querySelectorAll<HTMLElement>(
      '[data-testid="message-input-root"]',
    );
    if (!roots.length) continue;
    if (
      roots.length !== 1 ||
      pane.querySelectorAll('[data-testid="agent-chat-scroll"]').length !== 1
    )
      return;
    const root = roots[0];
    const field = root.querySelector<HTMLElement>(
      'textarea,[contenteditable="true"]',
    );
    if (!field) return;
    for (
      let el = field.parentElement;
      el && el !== root;
      el = el.parentElement
    ) {
      const css = getComputedStyle(el);
      if (
        (parseFloat(css.borderTopWidth) > 0 ||
          parseFloat(css.borderTopLeftRadius) >= 8) &&
        css.position !== "static"
      )
        return { box: el, root, field };
    }
    return;
  }
}

export type GlowSignal = { state: State; refresh?: () => void };
export function mountGlow(
  anchor: unknown,
  signal: GlowSignal,
  still: boolean,
  style: Effect = "waves",
) {
  if (
    typeof HTMLElement === "undefined" ||
    !(anchor instanceof HTMLElement) ||
    typeof ResizeObserver === "undefined" ||
    typeof IntersectionObserver === "undefined"
  )
    return;
  let attached: HTMLElement | undefined, detach: (() => void) | undefined;
  function sync() {
    if (attached?.isConnected) return;
    detach?.();
    detach = undefined;
    attached = undefined;
    const target = composer(anchor as HTMLElement);
    if (!target || target.box.querySelector("[data-companion-wave]")) return;
    attached = target.box;
    detach = attach(target.box, target.root, signal, still, style);
  }
  sync();
  // The composer can mount later or be replaced when switching fullscreen modes.
  const retry = setInterval(sync, 1200);
  return () => {
    clearInterval(retry);
    detach?.();
  };
}

export function mountPreview(
  box: unknown,
  signal: GlowSignal,
  still: boolean,
  style: Effect,
) {
  if (
    typeof HTMLElement === "undefined" ||
    !(box instanceof HTMLElement) ||
    typeof ResizeObserver === "undefined" ||
    typeof IntersectionObserver === "undefined"
  )
    return;
  return attach(box, box, signal, still, style);
}

function attach(
  box: HTMLElement,
  root: HTMLElement,
  signal: GlowSignal,
  still: boolean,
  style: Effect,
) {
  const paper = document.createElement("canvas");
  const ctx = paper.getContext("2d");
  if (!ctx) return;
  paper.dataset.companionEffect = style;
  paper.setAttribute("aria-hidden", "true");
  paper.dataset.companionWave = signal.state;
  const motion = waveMotion(signal.state);
  paper.style.cssText =
    "position:absolute;pointer-events:none;left:0;top:0;width:0;height:0;z-index:1";
  box.appendChild(paper);
  let visible = false,
    w = 0,
    h = 0,
    shape: ReturnType<typeof geometry> | undefined,
    signature = "",
    t = 0,
    prev = 0,
    frame = 0,
    typing = false;
  let quiet: ReturnType<typeof setTimeout> | undefined;
  function tick(now: number) {
    if (!visible || document.hidden) return;
    if (now - prev >= (signal.state === "idle" && !typing ? 65 : 40)) {
      const dt = Math.min(0.08, (now - prev) / 1000);
      t += dt;
      prev = now;
      paint(dt);
    }
    frame = requestAnimationFrame(tick);
  }
  function paint(dt = 0) {
    if (!ctx || !w || !h || !shape) return;
    const state = signal.state;
    const effect = typing && state === "idle" ? "typing" : state;
    paper.dataset.companionWave = effect;
    draw(ctx, w, h, shape, effect, t, style, motion(effect, dt, still));
  }
  function resume() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden) return;
    paint();
    if (!still) frame = requestAnimationFrame(tick);
  }
  function input() {
    if (signal.state !== "idle") return;
    typing = true;
    paint();
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      typing = false;
      paint();
    }, 1500);
  }
  const context = ctx;
  function measure() {
    const css = getComputedStyle(box);
    const styles = ["top-left", "top-right", "bottom-right", "bottom-left"].map(
      (corner) =>
        css.getPropertyValue("border-" + corner + "-radius") +
        "|" +
        css.getPropertyValue("corner-" + corner + "-shape"),
    );
    const d = Math.min(window.devicePixelRatio || 1, 2);
    const left = parseFloat(css.borderLeftWidth) || 0,
      right = parseFloat(css.borderRightWidth) || 0,
      top = parseFloat(css.borderTopWidth) || 0;
    const key = [
      box.offsetWidth,
      box.offsetHeight,
      left,
      right,
      top,
      d,
      ...styles,
    ].join(";");
    if (key === signature) return;
    signature = key;
    w = box.offsetWidth;
    h = box.offsetHeight + base;
    paper.style.left = -left + "px";
    paper.style.top = -base - top + "px";
    paper.style.width = w + "px";
    paper.style.height = h + "px";
    shape = geometry(w, h - base, styles);
    paper.width = Math.round(w * d);
    paper.height = Math.round(h * d);
    context.setTransform(d, 0, 0, d, 0, 0);
    resume();
  }
  const resize = new ResizeObserver(measure);
  const theme = new MutationObserver(measure);
  theme.observe(box, { attributes: true });
  // Ancestor themes and media queries can change curvature without resizing.
  const styleCheck = setInterval(() => {
    if (visible && !document.hidden) measure();
  }, 800);
  box.addEventListener("transitionend", measure);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    resume();
  });
  signal.refresh = () => {
    typing = false;
    paint();
  };
  resize.observe(box);
  observer.observe(box);
  root.addEventListener("input", input);
  document.addEventListener("visibilitychange", resume);
  return () => {
    delete signal.refresh;
    visible = false;
    cancelAnimationFrame(frame);
    clearTimeout(quiet);
    resize.disconnect();
    theme.disconnect();
    observer.disconnect();
    root.removeEventListener("input", input);
    document.removeEventListener("visibilitychange", resume);
    paper.remove();
    clearInterval(styleCheck);
    box.removeEventListener("transitionend", measure);
  };
}

const sin = Math.sin,
  exp = Math.exp;
let seed = 87;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const dust = Array.from({ length: 155 }, () => [
  rnd() ** 1.7,
  rnd() ** 1.8,
  rnd() * 6.28,
  rnd(),
]);
const base = 18;
type Point = { x: number; y: number };
export function cornerCurve(rx: number, ry: number, shape: string): Point[] {
  const value = Number(
    shape.match(/^superellipse\(([-.\d]+)\)$/)?.[1] ??
      (
        {
          squircle: 2,
          bevel: 0,
          round: 1,
          scoop: -1,
          square: 12,
          notch: -12,
        } as Record<string, number>
      )[shape] ??
      1,
  );
  const n = 2 ** Math.min(12, Math.abs(value));
  const steps = Math.max(1, Math.ceil(Math.max(rx, ry) * 2));
  const points: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps,
      v = 1 - u;
    // Scale the ray to intersect x^n+y^n=1 without underflow.
    const m = Math.max(u, v),
      scale = m * ((u / m) ** n + (v / m) ** n) ** (1 / n);
    points.push({
      x: rx * (value < 0 ? u / scale : 1 - v / scale),
      y: ry * (value < 0 ? v / scale : 1 - u / scale),
    });
  }
  return points;
}
function geometry(w: number, h: number, styles: string[]) {
  const corners = styles.map((item) => {
    const [radius, shape] = item.split("|");
    const [x, y = x] = radius.split(/\s+/);
    const px = (v: string, size: number) =>
      (parseFloat(v) || 0) * (v.endsWith("%") ? size / 100 : 1);
    return { x: px(x, w), y: px(y, h), shape };
  });
  const [a, b, c, d] = corners;
  const f = Math.min(
    1,
    w / (a.x + b.x),
    w / (c.x + d.x),
    h / (a.y + d.y),
    h / (b.y + c.y),
  );
  const [tl, tr, br, bl] = corners.map(({ x, y, shape }) =>
    cornerCurve(x * f, y * f, shape),
  );
  const top = tl.map((p) => ({ x: p.x, y: base + p.y }));
  for (let x = a.x * f + 1; x < w - b.x * f; x++) top.push({ x, y: base });
  for (const p of tr.reverse()) top.push({ x: w - p.x, y: base + p.y });
  const clip = new Path2D();
  for (const p of top) clip.lineTo(p.x, p.y);
  for (const p of br) clip.lineTo(w - p.x, base + h - p.y);
  for (const p of bl.reverse()) clip.lineTo(p.x, base + h - p.y);
  clip.closePath();
  const edge = top.map(({ x, y }, i) => {
    const prev = top[Math.max(0, i - 1)],
      next = top[Math.min(top.length - 1, i + 1)];
    const dx = next.x - prev.x,
      dy = next.y - prev.y;
    const fade = Math.min(1, x / (a.x * f + 9), (w - x) / (b.x * f + 9));
    const weight = (fade * fade * (3 - 2 * fade)) / (Math.hypot(dx, dy) || 1);
    return { x, y, nx: dy * weight, ny: -dx * weight };
  });
  return { clip, edge, tl, tr };
}

// Smooth the visible parameters, not the clock: rapid changes start from
// the current frame and do not restart the drift or move the particles.
const profiles: Record<State, [number, number, number]> = {
  idle: [2.5, 0.65, 0.14],
  typing: [3.1, 1, 0.32],
  running: [4.2, 1.35, 1],
  background: [4.5, 1.55, 0.75],
  permission: [3, 0.8, 0.35],
  complete: [2.7, 0.85, 0.45],
  error: [2.7, 0.85, 0.3],
  offline: [1.7, 0.45, 0.05],
};

export function waveMotion(initial: State) {
  const profile = (s: State) => [
    ...colors[s]
      .slice(1)
      .match(/../g)!
      .map((hex) => parseInt(hex, 16)),
    ...profiles[s],
    s === "running" ? 0.7 : 1,
  ];
  let target = profile(initial),
    current = target.slice(),
    last = initial,
    passTime = 0,
    phase = 0,
    age = 0;
  return (state: State, dt: number, still: boolean) => {
    if (last !== state) {
      last = state;
      target = profile(state);
      age = 0;
    }
    const amount = still ? 1 : 1 - Math.exp(-dt / 0.22);
    for (let i = 0; i < current.length; i++)
      current[i] += (target[i] - current[i]) * amount;
    const [r, g, b, height, speed, energy, gain] = current;
    if (!still) {
      // Keep the wash and flecks breathing while only the moving pulse rests.
      const running = state === "running";
      const cycle = PASS_SECONDS + (running ? REST_SECONDS : 0);
      if (!running && passTime >= PASS_SECONDS) passTime = 0;
      passTime =
        (passTime + dt * (running ? 1 : speed / profiles.running[1])) % cycle;
      phase += dt * speed;
      age += dt;
    }
    const color =
      "#" +
      [r, g, b]
        .map((x) => Math.round(x).toString(16).padStart(2, "0"))
        .join("");
    const focus =
      passTime < PASS_SECONDS ? (passTime / PASS_SECONDS) * 1.4 - 0.2 : null;
    return { color, height, phase, energy, age, gain, focus };
  };
}

function drawWaves(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  shape: ReturnType<typeof geometry>,
  state: State,
  t: number,
  m: ReturnType<ReturnType<typeof waveMotion>>,
) {
  const { color, height, phase, energy, age, gain } = m;
  // Breathe independently of the pulse, keeping the middle of the editor clear.
  c.save();
  c.clip(shape.clip);
  for (let corner = 0; corner < 2; corner++) {
    const left = corner === 0;
    const breath =
      0.5 + 0.5 * sin(t * ((2 * Math.PI) / 4.8) + (left ? 0 : 0.85));
    const reach = Math.min(w * 0.45, left ? 210 : 248);
    const radius = reach * (0.72 + 0.28 * breath);
    c.save();
    c.translate(left ? 0 : w, left ? h : base);
    c.scale(
      left ? 1 : -1,
      (left ? -1 : 1) * Math.min(0.78, ((h - base) * 1.15) / reach),
    );
    const light = c.createRadialGradient(0, 0, 0, 0, 0, radius);
    light.addColorStop(0, color);
    light.addColorStop(0.3, color + "b3");
    light.addColorStop(0.65, color + "36");
    light.addColorStop(1, color + "00");
    c.fillStyle = light;
    c.globalAlpha = 0.047 + (0.094 + 0.038 * energy) * breath;
    c.fillRect(0, 0, radius, radius);
    c.restore();

    // Sparse, unconnected motes drifting along the outer edges.
    const count = w < 510 ? 6 : 10;
    for (let i = 0; i < count; i++) {
      const [a, b, seed, lightness] = dust[corner * 12 + i];
      const spread = (i + 0.5) / count;
      const dx = 6 + spread * reach * 0.65 + 3 * sin(t * 0.62 + seed);
      const dy =
        8 +
        (1 - spread) * Math.min(62, (h - base) * 0.6) * (0.15 + a) +
        4 * sin(t * 0.85 + seed);
      c.globalAlpha =
        (0.16 + 0.24 * breath) * (0.72 + 0.28 * sin(t * 1.6 + seed));
      c.fillStyle = b < 0.28 ? color : "#ffffff";
      c.beginPath();
      c.arc(
        left ? dx : w - dx,
        left ? h - dy : base + dy,
        0.52 + 0.54 * lightness,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
  }
  c.restore();

  const { focus } = m;
  const pulse = state === "complete" ? age * exp(-age * 3) * 16 : 0;
  function peakAt(x: number) {
    return focus === null ? 0 : exp(-((x / w - focus) ** 2) * 150);
  }
  function crest(x: number, j: number) {
    const q = phase + j * 1.8;
    const texture =
      0.48 +
      0.24 * sin(x * 0.032 + q) +
      0.21 * sin(x * 0.078 - q) +
      0.08 * sin(x * 0.21 + q) +
      0.06 * sin(x * 0.39 - q) +
      0.22 * sin(x * 0.011 + q);
    return (
      Math.max(0.15, height * texture) + gain * energy * 4.5 * peakAt(x) + pulse
    );
  }
  c.save();
  for (let j = 2; j >= 0; j--) {
    c.beginPath();
    for (const { x, y, nx, ny } of shape.edge) {
      const d = crest(x, j);
      c.lineTo(x + nx * d, y + ny * d);
    }
    for (let i = shape.tr.length - 1; i >= 0; i--) {
      const p = shape.tr[i];
      c.lineTo(w - p.x, base + p.y);
    }
    for (let i = shape.tl.length - 1; i >= 0; i--) {
      const p = shape.tl[i];
      c.lineTo(p.x, base + p.y);
    }
    c.closePath();
    c.fillStyle = color;
    c.globalAlpha = [0.68, 0.24, 0.14][j];
    if (j === 0) {
      c.shadowColor = color + "80";
      c.shadowBlur = 4;
    }
    c.fill();
  }
  c.shadowBlur = 0;
  // Reuse the contour normals so flecks follow the crest even on curved edges.
  const count = Math.min(dust.length, Math.ceil(w / 6));
  for (let i = 0; i < count; i++) {
    const [lift, offset, seed, brightness] = dust[i];
    // Each particle stays in its own slot and rises when the beat reaches it.
    const u = (i + offset) / count;
    const index = u * (shape.edge.length - 1);
    const i0 = Math.floor(index);
    const a = shape.edge[i0],
      b = shape.edge[i0 + 1],
      f = index - i0;
    const x = a.x + (b.x - a.x) * f,
      y = a.y + (b.y - a.y) * f;
    const nx = a.nx + (b.nx - a.nx) * f,
      ny = a.ny + (b.ny - a.ny) * f;
    const strength = Math.max(0, -ny);
    if (strength < 0.15) continue;
    const peak = peakAt(x);
    const shimmer = 0.5 + 0.5 * sin(phase * 1.85 + seed * 3);
    const d =
      crest(x, 0) +
      0.95 +
      lift * (2 + energy * (1.6 + 5 * gain * peak)) * (0.6 + 0.4 * shimmer);
    c.globalAlpha =
      strength *
      (0.4 + 0.6 * shimmer) *
      (0.45 + 0.3 * energy + 0.25 * energy * peak);
    c.fillStyle = i % 4 && peak * brightness < 0.42 ? color : "#ffffff";
    c.beginPath();
    c.arc(
      x + d * nx,
      y + d * ny,
      0.48 + 0.66 * brightness + 0.36 * energy * peak,
      0,
      Math.PI * 2,
    );
    c.fill();
  }
  c.restore();
}

function draw(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  shape: ReturnType<typeof geometry>,
  state: State,
  t: number,
  style: Effect,
  motion: ReturnType<ReturnType<typeof waveMotion>>,
) {
  const color = motion.color;
  c.clearRect(0, 0, w, h);
  if (style === "waves") return drawWaves(c, w, h, shape, state, t, motion);
  if (style !== "snow") return;
  c.save();
  // A soft snow cap follows the actual top contour, including theme changes.
  c.strokeStyle = "#e2edfa";
  c.lineCap = "round";
  c.globalAlpha = 0.85;
  for (const { x, y, ny } of shape.edge) {
    const depth =
      -ny *
      (2.6 +
        1.2 * sin(x * 0.063) +
        0.65 * sin(x * 0.16) +
        0.38 * sin(x * 0.48));
    if (depth < 0.5) continue;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x, y - depth);
    c.stroke();
  }
  c.globalAlpha = 1;
  c.clip(shape.clip);
  // Keep falling flakes near the rim and sides, away from the text.
  const count = Math.min(dust.length, Math.ceil(w / 6));
  for (let i = 0; i < count; i++) {
    const [, , phase, a] = dust[i];
    const x = ((i + 0.5) / count) * w + 5 * sin(t + phase);
    const fall = (phase / (2 * Math.PI) + t * (0.14 + a * 0.1)) % 1;
    const depth = 14 + 68 * Math.pow(Math.abs((2 * x) / w - 1), 9);
    c.globalAlpha = (0.28 + a * 0.55) * sin(fall * Math.PI);
    c.fillStyle = i % 3 ? color : "#ffffff";
    c.beginPath();
    c.arc(x, base + fall * depth, 0.55 + a * 1.1, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}
