import { COLS, ROWS, rotateShape, collidesOn, speedToDelay } from "./constants";
import type { Board } from "./board";

type SimGrid = (string | number | null)[][];

interface Plan {
  rot: number;
  x: number;
}

/**
 * Board score: low, flat, no holes is good; clearing rows is good.
 * score = −0.51·height + 0.76·rows − 0.36·holes − 0.18·bumpiness
 */
export function evaluate(grid: SimGrid, cleared: number): number {
  let agg = 0, holes = 0, bump = 0, prev = -1;
  for (let c = 0; c < COLS; c++) {
    let h = 0, seen = false;
    for (let r = 0; r < ROWS; r++) {
      if (grid[r][c]) {
        if (!seen) { h = ROWS - r; seen = true; }
      } else if (seen) holes++;
    }
    agg += h;
    if (prev >= 0) bump += Math.abs(h - prev);
    prev = h;
  }
  return -0.51 * agg + 0.76 * cleared - 0.36 * holes - 0.18 * bump;
}

/** Computer opponent: picks a landing spot, then presses one "key" per tick to get there. */
export class Bot {
  private plan: Plan | null = null;
  private timer = 0;
  private delay = speedToDelay(6);
  private accuracy = 90;

  constructor(private readonly game: Board) {}

  configure(speed: number, accuracy: number): void {
    this.delay = speedToDelay(speed);
    this.accuracy = accuracy;
  }

  replan(): void {
    this.plan = this.think();
    this.timer = 0;
  }

  private think(): Plan {
    const g = this.game;
    const p = g.current!;
    const options: { rot: number; x: number; score: number }[] = [];
    let shape = p.shape;
    const turns = p.type === "O" ? 1 : 4;

    for (let rot = 0; rot < turns; rot++) {
      for (let x = -3; x < COLS; x++) {
        if (collidesOn(g.grid, shape, x, p.y)) continue;
        let y = p.y;
        while (!collidesOn(g.grid, shape, x, y + 1)) y++;
        let grid: SimGrid = g.grid.map(r => r.slice());
        let above = false;
        shape.forEach((row, r) => row.forEach((v, c) => {
          if (!v) return;
          if (y + r < 0) above = true;
          else grid[y + r][x + c] = 1;
        }));
        if (above) continue;
        const before = grid.length;
        grid = grid.filter(row => !row.every(Boolean));
        const cleared = before - grid.length;
        while (grid.length < ROWS) grid.unshift(Array(COLS).fill(null));
        options.push({ rot, x, score: evaluate(grid, cleared) });
      }
      shape = rotateShape(shape, 1);
    }

    if (!options.length) return { rot: 0, x: p.x };
    options.sort((a, b) => b.score - a.score);

    // a miss: pick a worse spot; lower accuracy means it can be much worse
    if (Math.random() * 100 >= this.accuracy) {
      const pool = Math.min(options.length, 3 + Math.round((100 - this.accuracy) / 8));
      const pick = options[1 + Math.floor(Math.random() * Math.max(1, pool - 1))] ?? options[0];
      return { rot: pick.rot, x: pick.x };
    }
    return { rot: options[0].rot, x: options[0].x };
  }

  update(dt: number): void {
    const g = this.game;
    if (!g.alive || !this.plan || !g.current) return;
    this.timer += dt;
    if (this.timer < this.delay) return;
    this.timer = 0;

    const plan = this.plan;
    if (plan.rot > 0) {
      g.rotate(1);
      plan.rot--;
      return;
    }
    const x = g.current.x;
    if (x < plan.x) {
      if (!g.move(1)) plan.x = g.current.x;
      return;
    }
    if (x > plan.x) {
      if (!g.move(-1)) plan.x = g.current.x;
      return;
    }
    this.plan = null;
    g.hardDrop();
  }
}
