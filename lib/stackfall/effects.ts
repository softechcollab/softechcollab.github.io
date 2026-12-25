import { COLS, ROWS, FLOW_TIME, type Cell, type Grid } from "./constants";
import type { Board } from "./board";

interface Point { x: number; y: number }

interface Particle {
  a: Point;
  b: Point;
  c: Point;
  delay: number;
  s0: number;
  s1: number;
  color: string;
}

interface Flow {
  parts: Particle[];
  elapsed: number;
  land: () => void;
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
const bez = (p: Particle, t: number): Point => ({
  x: (1 - t) * (1 - t) * p.a.x + 2 * (1 - t) * t * p.c.x + t * t * p.b.x,
  y: (1 - t) * (1 - t) * p.a.y + 2 * (1 - t) * t * p.c.y + t * t * p.b.y,
});

function cellPos(g: Board, col: number, row: number): Point {
  const r = g.canvas.getBoundingClientRect();
  return {
    x: r.left + g.canvas.clientLeft + col * g.size + g.size / 2,
    y: r.top + g.canvas.clientTop + row * g.size + g.size / 2,
  };
}

/** Full-screen layer that draws sent rows flying from one board to the other. */
export class FlowEffects {
  private flows: Flow[] = [];
  private readonly ctx: CanvasRenderingContext2D;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    this.resize();
  }

  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = window.innerWidth * dpr;
    this.canvas.height = window.innerHeight * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * Sends the cleared rows themselves: same number of rows, same columns, same colours.
   * One shared gap column is emptied so the rows can be cleared again
   * (online play passes the gap in, so both screens show the same rows).
   */
  send(
    from: Board,
    to: Board,
    rows: number[],
    colors: Grid,
    onLand: (rowColors: Grid) => void,
    gap: number = Math.floor(Math.random() * COLS),
  ): void {
    const count = rows.length;
    const parts: Particle[] = [];
    const rowColors: Grid = [];

    for (let k = 0; k < count; k++) {
      const src: Cell[] = colors[k].slice();
      src[gap] = null;
      rowColors.push(src);
      const dstRow = ROWS - count + k;
      for (let col = 0; col < COLS; col++) {
        const color = src[col];
        if (!color) continue; // nothing flies from the gap
        const a = cellPos(from, col, rows[k]);
        const b = cellPos(to, col, dstRow);
        parts.push({
          a,
          b,
          c: { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 160 - Math.random() * 80 },
          delay: Math.random() * 200,
          s0: from.size,
          s1: to.size,
          color,
        });
      }
    }
    this.flows.push({ parts, elapsed: 0, land: () => onLand(rowColors) });
  }

  update(dt: number): void {
    for (const f of this.flows.slice()) {
      f.elapsed += dt;
      if (f.elapsed >= FLOW_TIME) {
        this.flows = this.flows.filter(x => x !== f);
        f.land();
      }
    }
  }

  draw(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    const travel = FLOW_TIME - 200;
    ctx.shadowBlur = 14;
    for (const f of this.flows) {
      for (const p of f.parts) {
        ctx.shadowColor = p.color;
        ctx.fillStyle = p.color;
        const t = ease(Math.max(0, Math.min(1, (f.elapsed - p.delay) / travel)));
        for (let j = 5; j >= 0; j--) {
          const tt = t - j * 0.05;
          if (tt < 0) continue;
          const pos = bez(p, tt);
          const size = (p.s0 + (p.s1 - p.s0) * tt) * (1 - j * 0.12);
          ctx.globalAlpha = (1 - j / 6) * 0.9;
          ctx.fillRect(pos.x - size / 2, pos.y - size / 2, size, size);
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  clear(): void {
    this.flows = [];
    this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
}
