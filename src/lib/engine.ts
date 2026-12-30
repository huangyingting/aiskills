import { getSourceInfo } from "./icons";
import type { SkillTreeStore } from "./store";
import type { Discipline, HitTarget, OrbitalTool } from "./types";

interface ConnectionPulse {
  a: number;
  b: number;
  idA: string;
  idB: string;
  dir: number;
  speed: number;
  phase: number;
  color: string;
}

interface BranchPulse {
  di: number;
  si: number;
  id: string;
  color: string;
  speed: number;
  phase: number;
}

interface WheelCache {
  key: string;
  angle: number;
  hits: HitTarget[];
  rotated: HitTarget[];
  sides: boolean[];
}

function rgba(hex: string | undefined, alpha: number): string {
  const clean = (hex || "#181818").replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : clean;
  const num = parseInt(full, 16);
  return `rgba(${(num >> 16) & 255},${(num >> 8) & 255},${num & 255},${alpha})`;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function stepSpring(
  val: number,
  vel: number,
  target: number,
  stiffness: number,
  damping: number,
  dt: number
): [number, number] {
  const clamped = Math.min(dt, 0.032);
  const force = (target - val) * stiffness;
  const nextVel = (vel + force * clamped) * Math.exp(-damping * clamped);
  const nextVal = val + nextVel * clamped;
  if (Math.abs(target - nextVal) < 4e-4 && Math.abs(nextVel) < 4e-4) {
    return [target, 0];
  }
  return [nextVal, nextVel];
}

const FONT_SANS = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
const FONT_DISPLAY = '"Space Grotesk", "Plus Jakarta Sans", sans-serif';
const FONT_MONO = '"IBM Plex Mono", ui-monospace, monospace';

function makeCircularBitmap(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.beginPath();
    ctx.arc(48, 48, 48, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(0, 0, 96, 96);
    ctx.drawImage(img, 10, 10, 76, 76);
  }
  return c;
}

export class SkillTreeEngine {
  private readonly store: SkillTreeStore;
  private readonly stage: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly overlay: HTMLCanvasElement;
  private readonly overlayCtx: CanvasRenderingContext2D;
  private readonly wheelCanvas: HTMLCanvasElement;
  private readonly wheelCtx: CanvasRenderingContext2D;

  private readonly connectionPulses: ConnectionPulse[] = [];
  private readonly branchPulses: BranchPulse[] = [];
  private readonly arcPathCache = new Map<number, Path2D>();
  private readonly iconImages: Record<string, HTMLImageElement> = {};
  private readonly iconBitmaps: Record<string, HTMLCanvasElement> = {};

  private width = 1280;
  private height = 800;
  private dpr = 1;
  private dirty = true;
  private lastMainKey = "";
  private staticHitCount = 0;
  private lastOverlayTime = -Infinity;
  private lastOverlayKey = "";
  private cachedOverlayHits: HitTarget[] = [];
  private wheelCache: WheelCache | null = null;
  private hits: HitTarget[] = [];

  private unsubscribeStore: () => void;
  private resizeObserver: ResizeObserver | null = null;
  private onResizeBound: () => void;
  private onFontsLoadedBound: () => void;

  constructor(
    store: SkillTreeStore,
    stage: HTMLCanvasElement,
    wheelCanvas: HTMLCanvasElement,
    overlayCanvas: HTMLCanvasElement
  ) {
    this.store = store;
    this.stage = stage;
    this.wheelCanvas = wheelCanvas;
    this.overlay = overlayCanvas;

    const ctx = stage.getContext("2d");
    const wheelCtx = wheelCanvas.getContext("2d");
    const overlayCtx = overlayCanvas.getContext("2d");
    if (!ctx || !wheelCtx || !overlayCtx) {
      throw new Error("Could not initialize 2D canvas contexts");
    }
    this.ctx = ctx;
    this.wheelCtx = wheelCtx;
    this.overlayCtx = overlayCtx;

    this.initPulses();

    this.onResizeBound = () => this.resize();
    this.onFontsLoadedBound = () => this.invalidate();

    this.unsubscribeStore = this.store.subscribe(() => this.invalidate());
    if (typeof document !== "undefined" && document.fonts) {
      document.fonts.addEventListener("loadingdone", this.onFontsLoadedBound);
    }
    window.addEventListener("resize", this.onResizeBound);
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(this.onResizeBound);
      this.resizeObserver.observe(this.stage);
    }

    this.resize();
  }

  public destroy(): void {
    this.unsubscribeStore();
    window.removeEventListener("resize", this.onResizeBound);
    if (typeof document !== "undefined" && document.fonts) {
      document.fonts.removeEventListener("loadingdone", this.onFontsLoadedBound);
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }

  public invalidate(): void {
    this.dirty = true;
    this.wheelCache = null;
    this.lastOverlayTime = -Infinity;
  }

  public resize(): void {
    this.width = this.stage.clientWidth || window.innerWidth;
    this.height = this.stage.clientHeight || window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.stage.width = Math.round(this.width * this.dpr);
    this.stage.height = Math.round(this.height * this.dpr);
    this.overlay.width = this.stage.width;
    this.overlay.height = this.stage.height;
    this.overlayCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.invalidate();
  }

  private initPulses(): void {
    const disciplines = this.store.data.disciplines;
    const indexById = new Map(disciplines.map((d, i) => [d.id, i]));
    const seen = new Set<string>();

    disciplines.forEach((disc, i) => {
      (disc.connections || []).forEach((connId) => {
        const j = indexById.get(connId);
        if (j === undefined || j === i) return;
        const a = i < j ? i : j;
        const b = i < j ? j : i;
        const key = `${a}:${b}`;
        if (seen.has(key)) return;
        seen.add(key);

        const idx = this.connectionPulses.length;
        const dir = idx % 2 === 0 ? 1 : -1;
        const speed = 0.62 + ((idx * 37) % 11) * 0.055;
        const phase = ((idx * 0.6180339887) % 1) * 3.2;
        const color =
          (dir === 1 ? disciplines[a].accent : disciplines[b].accent) || "#a51c30";
        this.connectionPulses.push({
          a,
          b,
          idA: disciplines[a].id,
          idB: disciplines[b].id,
          dir,
          speed,
          phase,
          color,
        });
      });

      if (disc.skills.length) {
        const si = (i * 3) % disc.skills.length;
        this.branchPulses.push({
          di: i,
          si,
          id: disc.id,
          color: disc.accent || "#a51c30",
          speed: 0.78 + ((i * 19) % 7) * 0.075,
          phase: ((i * 0.381966) % 1) * 3.6,
        });
      }
    });
  }

  public halfMap(): boolean {
    return (
      this.width <= 900 &&
      this.height > 540 &&
      this.height > this.width &&
      this.store.state.lens === "skills"
    );
  }

  private centerX(): number {
    return this.halfMap() ? this.width - 4 : this.width / 2;
  }

  private centerY(): number {
    return this.halfMap()
      ? this.height / 2 - (this.height > 740 ? 24 : 0)
      : this.height / 2 + 4;
  }

  private scale(): number {
    if (this.halfMap()) {
      return (
        Math.min(
          this.width - 170,
          (this.height - (this.height > 740 ? 320 : 244)) / 2
        ) / 346
      );
    }
    return Math.min(this.width / 1540, this.height / 880, 1.12);
  }

  public swipeRadius(): number {
    return (346 * this.scale() * 2) / Math.PI;
  }

  private ensureToolIcon(tool: OrbitalTool): void {
    if (!tool.domain || tool.sponsor || this.iconImages[tool.id]) return;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (img.naturalWidth >= 32) {
        try {
          this.iconBitmaps[tool.id] = makeCircularBitmap(img);
          if (this.store.state.lens === "tools") this.invalidate();
        } catch {
          // cross-origin canvas taint fallback — draw raw image instead
        }
      }
    };
    img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(
      tool.domain
    )}&sz=128`;
    this.iconImages[tool.id] = img;
  }

  public stepAnimation(dt: number): void {
    const state = this.store.state;
    const cam = state.cam;
    [cam.rot, cam.rotVel] = stepSpring(cam.rot, cam.rotVel || 0, cam.targetRot, 56, 10.6, dt);
    [cam.level2Blend, cam.l2Vel] = stepSpring(
      cam.level2Blend,
      cam.l2Vel || 0,
      state.level === 2 ? 1 : 0,
      52,
      10.4,
      dt
    );
    [cam.level3Blend, cam.l3Vel] = stepSpring(
      cam.level3Blend,
      cam.l3Vel || 0,
      state.level === 3 ? 1 : 0,
      52,
      10.4,
      dt
    );
    [cam.focusSmooth, cam.focusVel] = stepSpring(
      cam.focusSmooth || 0,
      cam.focusVel || 0,
      state.focusedSkillIdx || 0,
      72,
      12.2,
      dt
    );
    [cam.starRot, cam.starVel] = stepSpring(
      cam.starRot || 0,
      cam.starVel || 0,
      cam.targetStarRot || 0,
      48,
      10,
      dt
    );
    [cam.toolsRot, cam.toolsVel] = stepSpring(
      cam.toolsRot || 0,
      cam.toolsVel || 0,
      cam.targetToolsRot || 0,
      46,
      9.6,
      dt
    );

    const panelTarget =
      state.lens === "tools" && state.toolCategory !== "All" ? 1 : 0;
    [cam.toolsPanelBlend, cam.toolsPanelVel] = stepSpring(
      cam.toolsPanelBlend || 0,
      cam.toolsPanelVel || 0,
      panelTarget,
      54,
      10.6,
      dt
    );

    const targetOrbitSpeed = state.hoveredOrbitId ? 0 : state.level === 1 ? 1 : 0.35;
    cam.orbitSpeed = lerp(cam.orbitSpeed, targetOrbitSpeed, Math.min(1, dt * 6));
    cam.orbitAngle += dt * 0.055 * cam.orbitSpeed;
  }

  public render(now: number): void {
    const state = this.store.state;
    const cam = state.cam;
    const mainKey = [
      state.lens,
      state.level,
      state.hoveredDiscId,
      state.hoveredSkillId,
      cam.rot,
      cam.level2Blend,
      cam.level3Blend,
      state.focusedSkillIdx,
      ...(state.lens === "tools"
        ? [cam.toolsRot, cam.toolsPanelBlend, state.hoveredOrbitId]
        : []),
    ].join("|");

    const shouldRenderMain =
      this.dirty || mainKey !== this.lastMainKey || cam.level3Blend > 0.02;

    if (shouldRenderMain) {
      this.dirty = false;
      this.lastMainKey = mainKey;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.ctx.clearRect(0, 0, this.width, this.height);
      this.hits = [];

      const useWheelCache =
        this.width > 900 &&
        state.lens === "skills" &&
        state.level === 1 &&
        !cam.level2Blend &&
        !cam.level3Blend;

      if (this.wheelCanvas.hidden === useWheelCache) {
        this.wheelCanvas.hidden = !useWheelCache;
      }

      if (state.lens === "skills") {
        if (cam.level3Blend < 0.98) {
          this.renderSkillsWheel(1 - cam.level3Blend, useWheelCache);
        }
        if (cam.level3Blend > 0.02) {
          this.renderStarburst(cam.level3Blend, now);
        }
      } else {
        this.renderToolsAtlas();
      }
      this.staticHitCount = this.hits.length;
    }

    this.hits.length = this.staticHitCount;

    const showOverlay =
      state.lens === "skills" &&
      state.level === 1 &&
      cam.level2Blend < 0.35 &&
      cam.level3Blend < 0.2;

    if (this.overlay.hidden === showOverlay) {
      this.overlay.hidden = !showOverlay;
    }

    if (showOverlay) {
      const overlayKey = [
        state.hoveredDiscId,
        state.hoveredOrbitId,
        cam.level2Blend,
        cam.rot,
      ].join("|");
      if (overlayKey === this.lastOverlayKey && now - this.lastOverlayTime < 16) {
        this.hits.push(...this.cachedOverlayHits);
        return;
      }
      this.lastOverlayTime = now;
      this.lastOverlayKey = overlayKey;
      this.overlayCtx.clearRect(0, 0, this.width, this.height);
      const alpha = 1 - cam.level2Blend * 2.5;
      this.renderPulses(alpha, now);
      if (!this.halfMap()) {
        this.renderOrbit(alpha);
      }
      this.cachedOverlayHits = this.hits.slice(this.staticHitCount);
    }
  }

  private renderSkillsWheel(alpha: number, useWheelCache: boolean): void {
    const state = this.store.state;
    const cam = state.cam;
    const s = this.scale();
    const disciplines = this.store.data.disciplines;
    const count = disciplines.length;
    const rNode = 148;
    const rBranchStart = 208;
    const rBranchEnd = 308;
    const rRing = 326;
    const rLabel = 364;

    const availW = Math.max(520, this.width - 424);
    const leftPad = Math.min(280, availW * 0.34);
    const rightPad = 104;
    const l2Scale = Math.min(
      1.42 * s,
      Math.max(0.85, (availW - leftPad - rightPad) / (rBranchEnd + 14 - rNode))
    );
    const l2CenterX = availW - rightPad + rNode * l2Scale;
    const cx = lerp(this.centerX(), l2CenterX, cam.level2Blend);
    const cy = this.centerY();
    const curScale = lerp(s, l2Scale, cam.level2Blend);

    const nodes = disciplines.map((d, i) => {
      const angle = -Math.PI / 2 + (i + 0.5) * ((Math.PI * 2) / count) + cam.rot;
      const learnedCount = d.skills.filter((sk) => state.learned.has(sk.id)).length;
      return {
        d,
        a: angle,
        learnedCount,
        x: cx + Math.cos(angle) * rNode * curScale,
        y: cy + Math.sin(angle) * rNode * curScale,
      };
    });

    const drawWheelBody = (c: CanvasRenderingContext2D) => {
      c.save();
      c.globalAlpha = Math.max(0, Math.min(1, alpha));

      if (cam.level2Blend > 0.05) {
        const focusX = cx - rNode * curScale;
        c.strokeStyle = `rgba(148,163,184,${0.12 * cam.level2Blend})`;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(0, cy);
        c.lineTo(this.width - 424, cy);
        c.stroke();
        c.beginPath();
        c.moveTo(focusX, 0);
        c.lineTo(focusX, this.height);
        c.stroke();
      }

      [72, rNode, rRing].forEach((radius, idx) => {
        c.beginPath();
        c.arc(cx, cy, radius * curScale, 0, Math.PI * 2);
        c.strokeStyle =
          idx === 2 ? "rgba(56,189,248,0.22)" : "rgba(148,163,184,0.12)";
        c.lineWidth = idx === 2 ? 0.9 : 0.75;
        c.stroke();
      });

      const activeId =
        state.level === 2 ? state.selectedDiscId : state.hoveredDiscId;
      const nodeMap: Record<string, (typeof nodes)[number]> = {};
      for (let i = 0; i < nodes.length; i++) {
        nodeMap[nodes[i].d.id] = nodes[i];
      }

      const drawnEdges = new Set<string>();
      nodes.forEach((n) => {
        n.d.connections.forEach((connId) => {
          const edgeKey = n.d.id < connId ? `${n.d.id}:${connId}` : `${connId}:${n.d.id}`;
          if (drawnEdges.has(edgeKey)) return;
          drawnEdges.add(edgeKey);
          const other = nodeMap[connId];
          if (!other) return;

          const isHighlighted =
            !!activeId && (n.d.id === activeId || other.d.id === activeId);
          const bothStrong = n.learnedCount >= 3 && other.learnedCount >= 3;
          const dimmed = !!activeId && !isHighlighted;

          c.beginPath();
          c.moveTo(n.x, n.y);
          const ctrlX = cx + (n.x + other.x - 2 * cx) * 0.16;
          const ctrlY = cy + (n.y + other.y - 2 * cy) * 0.16;
          c.quadraticCurveTo(ctrlX, ctrlY, other.x, other.y);
          c.strokeStyle = isHighlighted
            ? "rgba(226,232,240,0.62)"
            : dimmed
              ? "rgba(148,163,184,0.045)"
              : bothStrong
                ? "rgba(148,163,184,0.4)"
                : "rgba(148,163,184,0.17)";
          c.lineWidth = isHighlighted ? 1.25 : bothStrong ? 0.95 : 0.72;
          c.stroke();
        });
      });

      if (cam.level2Blend < 0.7) {
        const crossAlpha = 0.45 * Math.max(0, 1 - cam.level2Blend * 1.5);
        const arm = 5 * s;
        c.strokeStyle = `rgba(56,189,248,${crossAlpha})`;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(cx - arm, cy);
        c.lineTo(cx + arm, cy);
        c.moveTo(cx, cy - arm);
        c.lineTo(cx, cy + arm);
        c.stroke();
      }

      const slice = (Math.PI * 2) / count;
      nodes.forEach((n) => {
        const isSelected = state.level === 2 && state.selectedDiscId === n.d.id;
        const isHovered = state.hoveredDiscId === n.d.id;
        const isDimmed =
          (state.level === 2 && !isSelected) ||
          (state.level === 1 &&
            !!state.hoveredDiscId &&
            !isHovered &&
            !n.d.connections.includes(state.hoveredDiscId));
        const span = slice * (count > 14 ? 0.74 : 0.68);
        const skillLen = n.d.skills.length;

        n.d.skills.forEach((sk, skillIdx) => {
          const skAngle = n.a - span / 2 + (skillIdx + 0.5) * (span / skillLen);
          const isLearned = state.learned.has(sk.id);
          const isSkillHovered = state.hoveredSkillId === sk.id;

          const x0 = n.x + Math.cos(n.a) * 11 * curScale;
          const y0 = n.y + Math.sin(n.a) * 11 * curScale;
          const x3 = cx + Math.cos(skAngle) * (rBranchStart - 4) * curScale;
          const y3 = cy + Math.sin(skAngle) * (rBranchStart - 4) * curScale;
          const x1 = cx + Math.cos(n.a) * (rNode + 34) * curScale;
          const y1 = cy + Math.sin(n.a) * (rNode + 34) * curScale;
          const x2 = cx + Math.cos(skAngle) * (rBranchStart - 24) * curScale;
          const y2 = cy + Math.sin(skAngle) * (rBranchStart - 24) * curScale;

          c.beginPath();
          c.moveTo(x0, y0);
          c.bezierCurveTo(x1, y1, x2, y2, x3, y3);
          const lineAlpha = isDimmed
            ? 0.05
            : isSkillHovered
              ? 0.88
              : isLearned
                ? 0.56
                : 0.18;
          c.strokeStyle = isSkillHovered || isLearned
            ? rgba(n.d.accent, lineAlpha)
            : `rgba(148,163,184,${lineAlpha})`;
          c.lineWidth = isSkillHovered ? 1.3 : isLearned ? 0.9 : 0.6;
          c.stroke();

          if (isSelected && cam.level2Blend > 0.35) {
            const rows = skillLen > 5 ? 4 : 5;
            const dotSize = 2.1 * curScale;
            const lowAlpha = Math.min(1, (isLearned ? 0.4 : 0.18) + (isSkillHovered ? 0.25 : 0));
            const highAlpha = Math.min(1, (isLearned ? 0.92 : 0.42) + (isSkillHovered ? 0.28 : 0));

            c.save();
            c.translate(cx, cy);
            c.rotate(skAngle);

            c.fillStyle = isLearned
              ? rgba(n.d.accent, lowAlpha)
              : `rgba(203,213,225,${lowAlpha})`;
            for (let col = 0; col < 30; col++) {
              const rx = (rBranchStart + 4 + col * 3.35) * curScale;
              for (let row = 0; row < rows; row++) {
                if ((col * 29 + row * 17 + skillIdx * 7) % 11 <= 6) {
                  const ry = (row - (rows - 1) / 2) * 3.1 * curScale;
                  c.fillRect(rx, ry - dotSize / 2, dotSize, dotSize);
                }
              }
            }

            c.fillStyle = isLearned
              ? rgba(n.d.accent, highAlpha)
              : `rgba(226,232,240,${highAlpha})`;
            for (let col = 0; col < 30; col++) {
              const rx = (rBranchStart + 4 + col * 3.35) * curScale;
              for (let row = 0; row < rows; row++) {
                if ((col * 29 + row * 17 + skillIdx * 7) % 11 > 6) {
                  const ry = (row - (rows - 1) / 2) * 3.1 * curScale;
                  c.fillRect(rx, ry - dotSize / 2, dotSize, dotSize);
                }
              }
            }
            c.restore();

            const outerR = (rBranchEnd + 16) * curScale;
            const innerR = (rBranchStart - 8) * curScale;
            const outerX = cx + Math.cos(skAngle) * outerR;
            const outerY = cy + Math.sin(skAngle) * outerR;
            const innerX = cx + Math.cos(skAngle) * innerR;
            const innerY = cy + Math.sin(skAngle) * innerR;

            if (
              (isSkillHovered || (!state.hoveredSkillId && skillIdx === state.focusedSkillIdx)) &&
              cam.level2Blend > 0.6
            ) {
              const halfH = ((rows - 1) * 3.1 * 0.5 + 3.2) * curScale;
              const tick = 5.5 * curScale;
              c.save();
              c.translate(cx, cy);
              c.rotate(skAngle);
              c.strokeStyle = n.d.accent || "#38bdf8";
              c.lineWidth = 1.8;
              c.beginPath();
              c.moveTo(outerR - tick, -halfH);
              c.lineTo(outerR, -halfH);
              c.lineTo(outerR, halfH);
              c.lineTo(outerR - tick, halfH);
              c.stroke();
              c.restore();

              c.save();
              const maxTextW = Math.max(150, outerX - 30);
              c.textAlign = "right";
              c.textBaseline = "middle";
              c.font = `500 11.5px ${FONT_SANS}`;
              c.fillStyle = "#94a3b8";
              const resCount = sk.resourceCount ?? sk.resources?.length ?? 0;
              const metaText = `${resCount.toLocaleString("en-US")} ${
                resCount === 1 ? "material" : "materials"
              }${isLearned ? " · Learned" : ""}`;
              c.fillText(metaText, outerX - 14, outerY - 9, maxTextW);
              c.font = `600 14.5px ${FONT_DISPLAY}`;
              c.fillStyle = "#f8fafc";
              c.fillText(sk.title, outerX - 14, outerY + 9, maxTextW);
              c.restore();
            }

            this.hits.push({
              shape: "rect",
              type: "skill",
              id: sk.id,
              discId: n.d.id,
              skillIdx,
              x1: Math.max(12, outerX - 260),
              x2: Math.max(outerX, innerX) + 12,
              y1: Math.min(outerY, innerY) - 22 * curScale,
              y2: Math.max(outerY, innerY) + 22 * curScale,
            });
          } else {
            const resCount = sk.resourceCount ?? sk.resources?.length ?? 0;
            const segCount = Math.min(
              39,
              Math.max(16, Math.round(10 + Math.log2(resCount + 2) * 3.1))
            );
            const halfArc = count > 14 ? 0.015 : 0.021;
            let barAlpha = isLearned ? 0.92 : 0.52;
            if (isDimmed) barAlpha *= 0.25;
            if (isSkillHovered) barAlpha = Math.min(1, barAlpha + 0.32);

            let path = this.arcPathCache.get(segCount);
            if (!path) {
              path = new Path2D();
              for (let seg = 0; seg < segCount; seg++) {
                const rad = rBranchStart + seg * 2.55;
                path.moveTo(Math.cos(halfArc) * rad, -Math.sin(halfArc) * rad);
                path.arc(0, 0, rad, -halfArc, halfArc);
              }
              this.arcPathCache.set(segCount, path);
            }

            c.save();
            c.translate(cx, cy);
            c.rotate(skAngle);
            c.scale(curScale, curScale);
            c.strokeStyle = rgba(
              n.d.accent,
              isHovered ? Math.min(1, barAlpha * 1.45) : barAlpha
            );
            c.lineWidth = ((isLearned ? 1.7 : 1.35) * Math.min(curScale, 1.3)) / curScale;
            c.stroke(path);
            c.restore();

            if (state.level === 1) {
              const midR = ((rBranchStart + rBranchEnd) / 2) * curScale;
              this.hits.push({
                type: "skill",
                id: sk.id,
                discId: n.d.id,
                x: cx + Math.cos(skAngle) * midR,
                y: cy + Math.sin(skAngle) * midR,
                r: 22 * s,
              });
            }
          }
        });

        const nodeR = isSelected ? 18 * s : 10.5 * curScale;
        if (isSelected && cam.level2Blend > 0.5) {
          c.beginPath();
          c.arc(n.x, n.y, nodeR + 8, 0, Math.PI * 2);
          c.fillStyle = rgba(n.d.accent, 0.14);
          c.fill();
          c.strokeStyle = rgba(n.d.accent, 0.45);
          c.lineWidth = 1.2;
          c.stroke();

          c.beginPath();
          c.arc(n.x, n.y, nodeR, 0, Math.PI * 2);
          c.fillStyle = n.d.accent;
          c.fill();
          c.strokeStyle = "#070b14";
          c.lineWidth = 2.2;
          c.stroke();

          c.font = `600 14px ${FONT_DISPLAY}`;
          c.fillStyle = "#f8fafc";
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText(n.d.name, n.x, n.y + nodeR + 22);
        } else {
          if (!isDimmed) {
            c.beginPath();
            c.arc(n.x, n.y, nodeR + 4.5, 0, Math.PI * 2);
            c.fillStyle = rgba(n.d.accent, isHovered ? 0.24 : 0.11);
            c.fill();
          }
          c.beginPath();
          c.arc(n.x, n.y, nodeR, 0, Math.PI * 2);
          c.fillStyle = isDimmed ? "rgba(148,163,184,0.16)" : n.d.accent || "#38bdf8";
          c.fill();
          c.strokeStyle = "#070b14";
          c.lineWidth = isHovered ? 2.2 : 1.5;
          c.stroke();

          if ((isHovered || n.learnedCount > 0) && !isDimmed) {
            c.beginPath();
            c.arc(n.x, n.y, nodeR + 5, 0, Math.PI * 2);
            c.strokeStyle = rgba(n.d.accent, 0.55);
            c.lineWidth = 1.2;
            c.stroke();
          }
        }

        this.hits.push({
          type: "discipline",
          id: n.d.id,
          x: n.x,
          y: n.y,
          r: Math.max(18, nodeR + 6),
        });
      });

      c.restore();
    };

    if (useWheelCache) {
      const cacheKey = [state.hoveredDiscId, state.hoveredSkillId].join("|");
      if (!this.wheelCache || this.wheelCache.key !== cacheKey) {
        const halfPx = Math.ceil(346 * s * this.dpr);
        if (this.wheelCanvas.width !== halfPx * 2) {
          this.wheelCanvas.width = halfPx * 2;
          this.wheelCanvas.height = halfPx * 2;
          const cssPx = `${(halfPx * 2) / this.dpr}px`;
          this.wheelCanvas.style.width = cssPx;
          this.wheelCanvas.style.height = cssPx;
        }
        this.wheelCtx.resetTransform();
        this.wheelCtx.clearRect(0, 0, this.wheelCanvas.width, this.wheelCanvas.height);
        this.wheelCtx.setTransform(
          this.dpr,
          0,
          0,
          this.dpr,
          halfPx - cx * this.dpr,
          halfPx - cy * this.dpr
        );
        drawWheelBody(this.wheelCtx);
        this.wheelCache = {
          key: cacheKey,
          angle: cam.rot,
          hits: this.hits,
          rotated: this.hits.map((item) => ({ ...item })),
          sides: [],
        };
        this.hits = [];
      }

      const deltaAngle = cam.rot - this.wheelCache.angle;
      this.wheelCanvas.style.transform = `rotate(${deltaAngle}rad)`;
      const cosA = Math.cos(deltaAngle);
      const sinA = Math.sin(deltaAngle);

      for (let i = 0; i < this.wheelCache.hits.length; i++) {
        const src = this.wheelCache.hits[i];
        const dst = this.wheelCache.rotated[i];
        if (src.shape !== "rect" && dst.shape !== "rect") {
          const dx = src.x - cx;
          const dy = src.y - cy;
          dst.x = cx + dx * cosA - dy * sinA;
          dst.y = cy + dx * sinA + dy * cosA;
        }
        this.hits.push(dst);
      }
    } else {
      drawWheelBody(this.ctx);
    }

    // Outer discipline labels
    this.ctx.save();
    this.ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    nodes.forEach((n) => {
      const isHovered = state.hoveredDiscId === n.d.id;
      const isDimmed =
        state.level === 2
          ? state.selectedDiscId !== n.d.id
          : state.level === 1 &&
            !!state.hoveredDiscId &&
            !isHovered &&
            !n.d.connections.includes(state.hoveredDiscId);

      if (this.halfMap() && state.level === 1) {
        const rel = Math.atan2(-Math.sin(n.a), -Math.cos(n.a));
        if (Math.abs(rel) >= Math.PI / 2) return;
        const arcR = 346 * curScale;
        const ly = cy - (rel * arcR * 2) / Math.PI;
        const dyClamped = Math.max(0, Math.abs(ly - cy) - 16);
        const lx = cx - Math.sqrt(Math.max(0, arcR * arcR - dyClamped * dyClamped)) - 10;
        const hitH = (arcR * 4) / count;

        this.ctx.save();
        this.ctx.globalAlpha *= Math.min(1, (Math.PI / 2 - Math.abs(rel)) * 6);
        this.ctx.strokeStyle = n.d.accent;
        this.ctx.beginPath();
        this.ctx.moveTo(lx + 4, ly);
        this.ctx.lineTo(
          cx - (arcR - 6) * Math.cos(rel),
          cy - (arcR - 6) * Math.sin(rel)
        );
        this.ctx.stroke();

        this.ctx.textAlign = "right";
        this.ctx.textBaseline = "middle";
        this.ctx.font = `600 13px ${FONT_SANS}`;
        this.ctx.fillStyle = "#f1f5f9";
        this.ctx.fillText(n.d.name, lx, ly - 7, Math.max(40, lx - 10));
        this.ctx.font = `400 11px ${FONT_SANS}`;
        this.ctx.fillStyle = "#94a3b8";
        this.ctx.fillText(`${n.d.materialsLabel || "0"} materials`, lx, ly + 8);
        this.ctx.restore();

        this.hits.push({
          shape: "rect",
          type: "discipline",
          id: n.d.id,
          x1: lx - 165,
          x2: lx + 8,
          y1: ly - hitH / 2,
          y2: ly + hitH / 2,
        });
        return;
      }

      if (cam.level2Blend < 0.65) {
        const labelAlpha = (1 - cam.level2Blend * 1.55) * (isDimmed ? 0.28 : 1);
        const lx = cx + Math.cos(n.a) * rLabel * curScale;
        const ly = cy + Math.sin(n.a) * rLabel * curScale;
        this.ctx.save();
        this.ctx.globalAlpha *= Math.max(0, labelAlpha);
        this.ctx.textAlign =
          Math.abs(Math.cos(n.a)) < 0.22
            ? "center"
            : Math.cos(n.a) >= 0
              ? "left"
              : "right";
        this.ctx.textBaseline = "middle";
        this.ctx.font = `${isHovered || n.learnedCount >= 3 ? "600" : "500"} ${
          (count > 14 ? 12.2 : 13.5) * s
        }px ${FONT_SANS}`;
        this.ctx.fillStyle =
          isHovered || n.learnedCount >= 3 ? "#f8fafc" : "#cbd5e1";
        this.ctx.fillText(n.d.name, lx, ly - 6.5 * s);

        const sub = `${n.learnedCount}/${n.d.skills.length} · ${
          n.d.materialsLabel || "0"
        } materials`;
        this.ctx.font = `400 ${(count > 14 ? 10.2 : 11) * s}px ${FONT_SANS}`;
        this.ctx.fillStyle = "#7c8ea6";
        this.ctx.fillText(sub, lx, ly + 7.5 * s);
        this.ctx.restore();

        if (state.level === 1) {
          this.hits.push({
            type: "discipline",
            id: n.d.id,
            x: lx + (Math.cos(n.a) >= 0 ? 45 * s : -45 * s),
            y: ly,
            r: 36 * s,
          });
        }
      }
    });

    // Perimeter monospace ring text
    if (!this.halfMap() && cam.level2Blend < 0.5) {
      const targetCtx = useWheelCache ? this.wheelCtx : this.ctx;
      targetCtx.save();
      targetCtx.globalAlpha *= 1 - cam.level2Blend * 2;
      targetCtx.font = `400 ${8.5 * s}px ${FONT_MONO}`;
      targetCtx.fillStyle = "#64748b";
      targetCtx.textAlign = "center";
      targetCtx.textBaseline = "middle";
      const textR = (rRing + 9) * curScale;

      nodes.forEach((n, idx) => {
        const flipBottom = Math.sin(n.a) > 0.1;
        if (useWheelCache && this.wheelCache && this.wheelCache.sides[idx] === flipBottom) {
          return;
        }
        const rawText = n.d.perimeter || n.d.name.toUpperCase();
        const text = count > 14 ? rawText.slice(0, 22) : rawText;
        const step = count > 14 ? 0.0135 : 0.0175;
        const baseA =
          n.a - (useWheelCache && this.wheelCache ? cam.rot - this.wheelCache.angle : 0);

        if (useWheelCache && this.wheelCache) {
          if (this.wheelCache.sides[idx] !== undefined) {
            targetCtx.save();
            targetCtx.globalCompositeOperation = "destination-out";
            targetCtx.strokeStyle = "#000";
            targetCtx.lineWidth = 15 * curScale;
            targetCtx.beginPath();
            targetCtx.arc(cx, cy, textR, baseA - Math.PI / count, baseA + Math.PI / count);
            targetCtx.stroke();
            targetCtx.restore();
          }
          this.wheelCache.sides[idx] = flipBottom;
        }

        for (let ci = 0; ci < text.length; ci++) {
          const chAngle = baseA + (ci - (text.length - 1) / 2) * step;
          targetCtx.save();
          targetCtx.translate(
            cx + Math.cos(chAngle) * textR,
            cy + Math.sin(chAngle) * textR
          );
          targetCtx.rotate(chAngle + (flipBottom ? -Math.PI / 2 : Math.PI / 2));
          targetCtx.fillText(flipBottom ? text[text.length - 1 - ci] : text[ci], 0, 0);
          targetCtx.restore();
        }
      });

      targetCtx.restore();
    }

    this.ctx.restore();
  }

  private drawFallbackGlyph(
    logo: string,
    x: number,
    y: number,
    r: number,
    color: string,
    c: CanvasRenderingContext2D
  ): void {
    c.save();
    c.translate(x, y);
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = 1.6;
    c.lineCap = "round";
    c.lineJoin = "round";
    const u = r * 0.44;
    if (logo === "sponsor") {
      c.beginPath();
      c.moveTo(-u * 0.72, 0);
      c.lineTo(u * 0.72, 0);
      c.moveTo(0, -u * 0.72);
      c.lineTo(0, u * 0.72);
      c.stroke();
    } else if (logo === "vercel") {
      c.beginPath();
      c.moveTo(0, -u * 0.75);
      c.lineTo(u * 0.82, u * 0.65);
      c.lineTo(-u * 0.82, u * 0.65);
      c.closePath();
      c.fill();
    } else {
      c.font = `600 ${Math.max(9, r * 0.52)}px ${FONT_DISPLAY}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText((logo || "?").slice(0, 2).toUpperCase(), 0, 0.5);
    }
    c.restore();
  }

  private drawToolBubble(
    tool: OrbitalTool,
    x: number,
    y: number,
    r: number,
    hovered: boolean,
    c: CanvasRenderingContext2D
  ): void {
    this.ensureToolIcon(tool);

    const bitmap = this.iconBitmaps[tool.id];
    if (bitmap) {
      c.save();
      if (hovered) {
        c.beginPath();
        c.arc(x, y, r + 3.5, 0, Math.PI * 2);
        c.strokeStyle = "rgba(56,189,248,0.75)";
        c.lineWidth = 1.6;
        c.stroke();
      }
      c.drawImage(bitmap, x - r, y - r, r * 2, r * 2);
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.strokeStyle = hovered ? "#38bdf8" : "rgba(148,163,184,0.35)";
      c.lineWidth = hovered ? 1.5 : 1;
      c.stroke();
      c.restore();
      return;
    }

    const img = this.iconImages[tool.id];
    const ready = !!(img && img.complete && img.naturalWidth >= 32);
    c.save();
    if (hovered) {
      c.beginPath();
      c.arc(x, y, r + 3.5, 0, Math.PI * 2);
      c.strokeStyle = "rgba(56,189,248,0.75)";
      c.lineWidth = 1.6;
      c.stroke();
    }
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = ready ? "#f1f5f9" : tool.color || "#1e293b";
    c.fill();
    c.clip();
    if (ready) {
      const pad = r * 0.2;
      c.drawImage(img, x - r + pad, y - r + pad, (r - pad) * 2, (r - pad) * 2);
    } else {
      this.drawFallbackGlyph(tool.logo || tool.name, x, y, r, "#f8fafc", c);
    }
    c.restore();

    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.strokeStyle = hovered ? "#38bdf8" : "rgba(148,163,184,0.35)";
    c.lineWidth = hovered ? 1.5 : 1;
    c.stroke();
  }

  private renderPulses(alpha: number, now: number): void {
    const c = this.overlayCtx;
    if (alpha <= 0.02) return;

    const s = this.scale();
    const state = this.store.state;
    const cam = state.cam;
    const disciplines = this.store.data.disciplines;
    const count = disciplines.length;
    const rNode = 148;
    const rBranchStart = 208;
    const rBranchEnd = 308;

    const availW = Math.max(520, this.width - 424);
    const leftPad = Math.min(280, availW * 0.34);
    const rightPad = 104;
    const l2Scale = Math.min(
      1.42 * s,
      Math.max(0.85, (availW - leftPad - rightPad) / (rBranchEnd + 14 - rNode))
    );
    const l2CenterX = availW - rightPad + rNode * l2Scale;
    const cx = lerp(this.centerX(), l2CenterX, cam.level2Blend);
    const cy = this.centerY();
    const curScale = lerp(s, l2Scale, cam.level2Blend);
    const sec = now * 0.001;
    const hovered = state.hoveredDiscId;
    const slice = (Math.PI * 2) / count;

    const nx = new Array<number>(count);
    const ny = new Array<number>(count);
    const na = new Array<number>(count);
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (i + 0.5) * slice + cam.rot;
      na[i] = a;
      nx[i] = cx + Math.cos(a) * rNode * curScale;
      ny[i] = cy + Math.sin(a) * rNode * curScale;
    }

    c.save();
    c.lineCap = "round";

    const ctrlBias = 0.16;
    const tailLen = 0.22;
    const steps = 6;

    for (let i = 0; i < this.connectionPulses.length; i++) {
      const p = this.connectionPulses[i];
      const active = !!hovered && (p.idA === hovered || p.idB === hovered);
      const dimmed = !!hovered && !active;
      const t = (sec * p.speed + p.phase) % 3.2;
      if (t > 1 + tailLen) continue;
      const head = Math.min(1, t);
      const tail = Math.max(0, t - tailLen);
      if (head - tail <= 0.005) continue;

      const t1 = p.dir === 1 ? head : 1 - head;
      const t0 = p.dir === 1 ? tail : 1 - tail;
      const env = Math.min(1, Math.sin(Math.min(1, (head + tail) * 0.5) * Math.PI) * 2.2);
      if (env <= 0.02) continue;

      const x0 = nx[p.a];
      const y0 = ny[p.a];
      const x2 = nx[p.b];
      const y2 = ny[p.b];
      const qx = cx + (x0 + x2 - 2 * cx) * ctrlBias;
      const qy = cy + (y0 + y2 - 2 * cy) * ctrlBias;

      const evalX = (u: number) => (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * qx + u * u * x2;
      const evalY = (u: number) => (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * qy + u * u * y2;

      const sx = evalX(t0);
      const sy = evalY(t0);
      const ex = evalX(t1);
      const ey = evalY(t1);
      const op = alpha * env * (dimmed ? 0.14 : active ? 1 : 0.9);
      const grad = c.createLinearGradient(sx, sy, ex, ey);
      grad.addColorStop(0, rgba(p.color, 0));
      grad.addColorStop(0.65, rgba(p.color, op * 0.72));
      grad.addColorStop(1, rgba(p.color, op));

      c.beginPath();
      c.moveTo(sx, sy);
      for (let st = 1; st <= steps; st++) {
        const u = t0 + (t1 - t0) * (st / steps);
        c.lineTo(evalX(u), evalY(u));
      }
      c.strokeStyle = grad;
      c.lineWidth = (active ? 2.1 : 1.55) * s;
      c.stroke();
    }

    const span = slice * (count > 14 ? 0.74 : 0.68);
    const branchTail = 0.28;
    for (let i = 0; i < this.branchPulses.length; i++) {
      const p = this.branchPulses[i];
      const t = (sec * p.speed + p.phase) % 3.6;
      if (t > 1 + branchTail) continue;
      const head = Math.min(1, t);
      const tail = Math.max(0, t - branchTail);
      if (head - tail <= 0.005) continue;
      const env = Math.min(1, Math.sin(Math.min(1, (head + tail) * 0.5) * Math.PI) * 2.2);
      if (env <= 0.02) continue;

      const disc = disciplines[p.di];
      const active = hovered === p.id;
      const dimmed = !!hovered && !active && !disc.connections.includes(hovered);
      const da = na[p.di];
      const skLen = disc.skills.length;
      const skA = da - span / 2 + (p.si + 0.5) * (span / skLen);

      const x0 = nx[p.di] + Math.cos(da) * 11 * curScale;
      const y0 = ny[p.di] + Math.sin(da) * 11 * curScale;
      const x3 = cx + Math.cos(skA) * (rBranchStart - 4) * curScale;
      const y3 = cy + Math.sin(skA) * (rBranchStart - 4) * curScale;
      const x1 = cx + Math.cos(da) * (rNode + 34) * curScale;
      const y1 = cy + Math.sin(da) * (rNode + 34) * curScale;
      const x2 = cx + Math.cos(skA) * (rBranchStart - 24) * curScale;
      const y2 = cy + Math.sin(skA) * (rBranchStart - 24) * curScale;

      const evalX = (u: number) => {
        const m = 1 - u;
        return m * m * m * x0 + 3 * m * m * u * x1 + 3 * m * u * u * x2 + u * u * u * x3;
      };
      const evalY = (u: number) => {
        const m = 1 - u;
        return m * m * m * y0 + 3 * m * m * u * y1 + 3 * m * u * u * y2 + u * u * u * y3;
      };

      const sx = evalX(tail);
      const sy = evalY(tail);
      const ex = evalX(head);
      const ey = evalY(head);
      const op = alpha * env * (dimmed ? 0.12 : 0.88);
      const grad = c.createLinearGradient(sx, sy, ex, ey);
      grad.addColorStop(0, rgba(p.color, 0));
      grad.addColorStop(0.65, rgba(p.color, op * 0.7));
      grad.addColorStop(1, rgba(p.color, op));

      c.beginPath();
      c.moveTo(sx, sy);
      for (let st = 1; st <= steps; st++) {
        const u = tail + (head - tail) * (st / steps);
        c.lineTo(evalX(u), evalY(u));
      }
      c.strokeStyle = grad;
      c.lineWidth = 1.45 * s;
      c.stroke();
    }

    c.restore();
  }

  private renderOrbit(alpha: number): void {
    const c = this.overlayCtx;
    if (alpha <= 0.02) return;

    const s = this.scale();
    const cx = this.width / 2;
    const cy = this.height / 2 - 14;
    const orbitR = Math.min(520 * s, this.width * 0.415);

    c.save();
    c.globalAlpha = alpha;
    c.setLineDash([2, 6]);
    c.strokeStyle = "rgba(148,163,184,0.22)";
    c.lineWidth = 0.9;
    c.beginPath();
    c.arc(cx, cy, orbitR, -0.66, 0.66);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, orbitR, Math.PI - 0.66, Math.PI + 0.66);
    c.stroke();
    c.setLineDash([]);

    const tools = this.store.data.orbitalTools;
    const leftTools = tools.filter((t) => t.orbit !== false && t.side === -1);
    const rightTools = tools.filter((t) => t.orbit !== false && t.side === 1);
    const state = this.store.state;
    const focusDisc = state.hoveredDiscId || state.selectedDiscId;

    const drawSide = (list: OrbitalTool[], side: number) => {
      list.forEach((tool, idx) => {
        let phase =
          (idx / list.length + state.cam.orbitAngle * (side === 1 ? 0.25 : -0.25)) % 1;
        if (phase < 0) phase += 1;
        const arc = (phase - 0.5) * 1.26;
        const angle = (side === 1 ? 0 : Math.PI) + arc;
        const edgeFade = 1 - Math.abs(phase - 0.5) * 2;
        const vis = Math.min(1, edgeFade * 3.8);
        if (vis <= 0.03) return;

        const tx = cx + Math.cos(angle) * orbitR;
        const ty = cy + Math.sin(angle) * orbitR;
        const isHovered = state.hoveredOrbitId === tool.id;
        const isMatched = !!(focusDisc && tool.disciplines.includes(focusDisc));
        const isDimmed = !!(focusDisc && !isMatched);

        c.save();
        c.globalAlpha = alpha * vis * (isDimmed ? 0.22 : 1);
        const rad = (isHovered || isMatched ? 20 : 17.5) * s;
        this.drawToolBubble(tool, tx, ty, rad, isHovered, c);
        c.font = `${isHovered || isMatched ? "600" : "500"} ${11 * s}px ${FONT_SANS}`;
        c.fillStyle = isHovered || isMatched ? "#f8fafc" : "#94a3b8";
        c.textAlign = side === 1 ? "left" : "right";
        c.textBaseline = "middle";
        c.fillText(tool.name, tx + side * (rad + 10), ty);
        c.restore();

        this.hits.push({
          type: "orbit",
          id: tool.id,
          tool,
          x: tx,
          y: ty,
          r: rad + 10,
        });
      });
    };

    drawSide(leftTools, -1);
    drawSide(rightTools, 1);
    c.restore();
  }

  private renderStarburst(alpha: number, now: number): void {
    const state = this.store.state;
    const skill = state.selectedSkillId
      ? this.store.skillById[state.selectedSkillId]
      : undefined;
    if (!skill?.resources) return;

    const disc: Discipline | undefined = this.store.discById[skill.disciplineId];
    const s = this.scale();
    const cx = (this.width - 424) / 2;
    const cy = this.height / 2 + 28;
    const ease = 1 - Math.pow(1 - alpha, 3);
    const c = this.ctx;

    c.save();
    c.globalAlpha = alpha;
    c.beginPath();
    c.arc(cx, cy + 540 * s, 430 * s, Math.PI * 1.16, Math.PI * 1.84);
    c.strokeStyle = "rgba(148,163,184,0.14)";
    c.lineWidth = 1;
    c.stroke();

    c.beginPath();
    c.moveTo(cx, cy + 10);
    c.lineTo(cx, cy + (this.height - cy) * ease);
    c.strokeStyle = disc ? rgba(disc.accent, 0.55) : "rgba(56,189,248,0.55)";
    c.lineWidth = 1.4;
    c.stroke();

    const rayCount = 128;
    const starRot = state.cam.starRot || 0;
    for (let i = 0; i < rayCount; i++) {
      const a = (i / rayCount) * Math.PI * 2 + starRot + Math.sin(i * 1.7 + now * 2e-4) * 0.03;
      const len = (30 + ((i % 5) / 5) * 126 + ((i * 29) % 34)) * s * ease;
      const rx = cx + Math.cos(a) * len;
      const ry = cy + Math.sin(a) * len;

      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(rx, ry);
      c.strokeStyle = "rgba(148,163,184,0.12)";
      c.lineWidth = 0.65;
      c.stroke();

      const isAccent = i % 9 === 0;
      const box = (isAccent ? 5.2 : i % 3 === 0 ? 3.8 : 2.6) * s;
      c.fillStyle = isAccent
        ? disc
          ? disc.accent
          : "#38bdf8"
        : i % 2 === 0
          ? "#64748b"
          : "#334155";
      c.fillRect(rx - box / 2, ry - box / 2, box, box);
    }

    c.beginPath();
    c.arc(cx, cy, 15, 0, Math.PI * 2);
    c.fillStyle = rgba(disc ? disc.accent : "#38bdf8", 0.18);
    c.fill();

    c.beginPath();
    c.arc(cx, cy, 9, 0, Math.PI * 2);
    c.fillStyle = disc ? disc.accent : "#38bdf8";
    c.fill();
    c.strokeStyle = "#070b14";
    c.lineWidth = 2.2;
    c.stroke();

    c.textAlign = "center";
    c.font = `500 ${11.5 * s}px ${FONT_MONO}`;
    c.fillStyle = disc ? disc.accent : "#38bdf8";
    c.fillText(skill.disciplineName.toUpperCase(), cx, cy - 224 * s);
    c.font = `600 ${19 * s}px ${FONT_DISPLAY}`;
    c.fillStyle = "#f8fafc";
    c.fillText(skill.title, cx, cy - 199 * s);
    c.font = `400 ${12 * s}px ${FONT_SANS}`;
    c.fillStyle = "#94a3b8";
    const unit = skill.resources.length === 1 ? "free material" : "free materials";
    c.fillText(`${skill.resources.length.toLocaleString("en-US")} ${unit}`, cx, cy - 178 * s);

    skill.resources.slice(0, 6).forEach((res, idx) => {
      const info = getSourceInfo(res.url);
      const kicker = `${info.label} · ${res.type || "Docs"}`;
      const isRight = idx % 2 === 1;
      const row = Math.floor(idx / 2);
      const ly = cy - 90 * s + row * 68 * s;
      const lx = isRight ? cx + 215 * s : cx - 215 * s;

      c.textAlign = isRight ? "left" : "right";
      c.font = `500 ${10.5 * s}px ${FONT_MONO}`;
      c.fillStyle = "#7c8ea6";
      c.fillText(kicker, lx, ly);
      c.font = `500 ${12.5 * s}px ${FONT_SANS}`;
      c.fillStyle = "#f1f5f9";
      const label = res.title.length > 34 ? `${res.title.slice(0, 33)}…` : res.title;
      c.fillText(label, lx, ly + 16 * s);

      c.beginPath();
      c.moveTo(isRight ? lx - 10 : lx + 10, ly + 8 * s);
      c.lineTo(isRight ? cx + 160 * s : cx - 160 * s, ly + 8 * s);
      c.strokeStyle = "rgba(148,163,184,0.2)";
      c.lineWidth = 0.85;
      c.stroke();

      this.hits.push({
        type: "resource",
        url: res.url,
        title: res.title,
        x: lx + (isRight ? 80 * s : -80 * s),
        y: ly + 8 * s,
        r: 36 * s,
      });
    });

    c.restore();
  }

  private renderToolsAtlas(): void {
    const state = this.store.state;
    const cam = state.cam;
    const s = this.scale();
    const blend = cam.toolsPanelBlend || 0;
    const cx = lerp(this.width / 2, Math.max(360, (this.width - 424) / 2), blend);
    const cy = this.height / 2 - 22;
    const u = lerp(s, s * 0.88, blend);
    const cat = state.toolCategory || "All";
    const rot = cam.toolsRot || 0;
    const allTools = this.store.data.orbitalTools;

    const ring1 = allTools.filter((t) => t.tier === 1);
    const ring2 = allTools.filter((t) => t.tier === 2);
    const ring3 = allTools.filter((t) => t.tier !== 1 && t.tier !== 2);
    const rings = [
      { list: ring1, r: 162 * u, baseRad: 18 * u, speed: 1 },
      { list: ring2, r: 262 * u, baseRad: 14.5 * u, speed: -0.58 },
      { list: ring3, r: 352 * u, baseRad: 12 * u, speed: 0.34 },
    ];

    const c = this.ctx;
    c.strokeStyle = "rgba(148,163,184,0.13)";
    c.lineWidth = 0.8;
    c.beginPath();
    [102 * u, 162 * u, 262 * u, 352 * u].forEach((rad) => {
      c.moveTo(cx + rad, cy);
      c.arc(cx, cy, rad, 0, Math.PI * 2);
    });
    c.stroke();

    const outerTickR = 382 * u;
    c.strokeStyle = "rgba(56,189,248,0.25)";
    c.lineWidth = 0.9;
    c.beginPath();
    c.arc(cx, cy, outerTickR, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = "rgba(148,163,184,0.22)";
    c.lineWidth = 0.8;
    c.beginPath();
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2 + rot * 0.15;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const r0 = 376 * u;
      const r1 = (i % 6 === 0 ? 386 : 381) * u;
      c.moveTo(cx + cosA * r0, cy + sinA * r0);
      c.lineTo(cx + cosA * r1, cy + sinA * r1);
    }
    c.stroke();

    const hoveredTool = state.hoveredOrbitId
      ? allTools.find((t) => t.id === state.hoveredOrbitId) || null
      : null;
    const totalTools = allTools.length;
    const catCount =
      cat === "All"
        ? totalTools
        : cat === "My Stack"
          ? state.savedTools.size
          : allTools.filter((t) => t.category === cat).length;

    c.textAlign = "center";
    c.textBaseline = "middle";
    if (hoveredTool) {
      c.font = `600 ${19 * u}px ${FONT_DISPLAY}`;
      c.fillStyle = "#f8fafc";
      c.fillText(hoveredTool.name, cx, cy - 10 * u, 180 * u);
      c.font = `500 ${11 * u}px ${FONT_SANS}`;
      c.fillStyle = "#94a3b8";
      const sub = `${hoveredTool.cat || hoveredTool.category}${
        hoveredTool.badge ? ` · ${hoveredTool.badge}` : ""
      }`;
      c.fillText(sub, cx, cy + 12 * u, 180 * u);
    } else {
      c.font = `500 ${24 * u}px ${FONT_DISPLAY}`;
      c.fillStyle = "#f8fafc";
      c.fillText(cat === "All" ? "AI STACK" : cat.toUpperCase(), cx, cy - 10 * u, 180 * u);
      c.font = `400 ${11 * u}px ${FONT_SANS}`;
      c.fillStyle = "#94a3b8";
      c.fillText(
        cat === "All"
          ? `${totalTools} curated tools · scroll to spin`
          : `${catCount} ${catCount === 1 ? "tool" : "tools"} · scroll to spin`,
        cx,
        cy + 13 * u,
        180 * u
      );
    }

    let hoverLabel: { name: string; tx: number; ty: number; rad: number } | null = null;
    for (let ri = rings.length - 1; ri >= 0; ri--) {
      const ring = rings[ri];
      if (!ring.list.length) continue;
      for (let i = 0; i < ring.list.length; i++) {
        const tool = ring.list[i];
        const a = -Math.PI / 2 + (i / ring.list.length) * Math.PI * 2 + rot * ring.speed;
        const tx = cx + Math.cos(a) * ring.r;
        const ty = cy + Math.sin(a) * ring.r;
        const isHovered = state.hoveredOrbitId === tool.id;
        const isSaved = state.savedTools.has(tool.id);

        let matches = true;
        if (cat === "My Stack") matches = isSaved;
        else if (cat !== "All") matches = tool.category === cat;

        const dimmed = !matches && !isHovered;
        const rad =
          ring.baseRad * (isHovered ? 1.32 : matches && cat !== "All" ? 1.15 : 1);

        if (dimmed) c.globalAlpha = 0.16;
        this.drawToolBubble(tool, tx, ty, rad, isHovered, c);
        if (dimmed) c.globalAlpha = 1;

        if (isHovered) {
          hoverLabel = { name: tool.name, tx, ty, rad };
        }

        this.hits.push({
          type: "orbit",
          id: tool.id,
          tool,
          x: tx,
          y: ty,
          r: Math.max(rad + 6, 15),
        });
      }
    }

    if (hoverLabel) {
      const { name, tx, ty, rad } = hoverLabel;
      c.font = `600 ${12 * u}px ${FONT_SANS}`;
      const pillW = c.measureText(name).width + 18;
      const pillH = 26;
      const px = tx - pillW / 2;
      const py = ty - rad - pillH - 9;
      c.fillStyle = "rgba(15, 23, 42, 0.94)";
      c.beginPath();
      c.roundRect(px, py, pillW, pillH, 7);
      c.fill();
      c.strokeStyle = "rgba(56, 189, 248, 0.5)";
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = "#f8fafc";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(name, tx, py + pillH / 2);
    }
  }

  public hitTest(clientX: number, clientY: number): HitTarget | null {
    for (let i = 0; i < this.hits.length; i++) {
      const h = this.hits[i];
      if (
        h.shape === "rect" &&
        clientX >= h.x1 &&
        clientX <= h.x2 &&
        clientY >= h.y1 &&
        clientY <= h.y2
      ) {
        return h;
      }
    }

    let best: HitTarget | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.hits.length; i++) {
      const h = this.hits[i];
      if (h.shape === "rect") continue;
      const dist = Math.hypot(clientX - h.x, clientY - h.y);
      if (dist <= h.r && dist < bestDist) {
        best = h;
        bestDist = dist;
      }
    }
    return best;
  }
}
