import {
  COLS, ROWS, PIECES, PIECE_TYPES, LINE_POINTS, JUNK, PLAYER_COLOR, BOT_COLOR,
  emptyGrid, rotateShape, collidesOn,
  type Cell, type Grid, type PieceType, type Shape,
} from "./constants";
import { drawCell, drawMini } from "./draw";
import type { BoardSnapshot } from "../online/protocol";

const isPiece = (t: unknown): t is PieceType => typeof t === "string" && t in PIECES;

/** online: each side sees its own blocks in green and the opponent's in pink */
export const swapSides = (c: unknown): Cell =>
  typeof c !== "string" ? null : c === PLAYER_COLOR ? BOT_COLOR : c === BOT_COLOR ? PLAYER_COLOR : c;

export interface Piece {
  type: PieceType;
  shape: Shape;
  color: string;
  x: number;
  y: number;
}

export interface BoardStats {
  score: number;
  lines: number;
  level: number;
}

export interface BoardOptions {
  canvas: HTMLCanvasElement;
  nextCanvas: HTMLCanvasElement;
  holdCanvas?: HTMLCanvasElement | null;
  /** colour that landed blocks turn into */
  color: string;
  nextCount: number;
  miniSize: number;
}

/** One player's board: grid, falling piece, queue, hold, scoring and drawing. */
export class Board {
  readonly canvas: HTMLCanvasElement;
  readonly color: string;
  size = 30;

  grid: Grid = emptyGrid();
  current: Piece | null = null;
  queue: PieceType[] = [];
  holdType: PieceType | null = null;
  canHold = true;
  score = 0;
  lines = 0;
  level = 1;
  alive = false;

  onSpawn?: () => void;
  onClear?: (cleared: number, rows: number[], colors: Grid) => void;
  onDie?: () => void;
  onStats?: (stats: BoardStats) => void;

  private readonly ctx: CanvasRenderingContext2D;
  private readonly nextCanvas: HTMLCanvasElement;
  private readonly nctx: CanvasRenderingContext2D;
  private readonly holdCanvas: HTMLCanvasElement | null;
  private readonly hctx: CanvasRenderingContext2D | null;
  private readonly nextCount: number;
  private readonly miniSize: number;
  private bag: PieceType[] = [];
  private startLevel = 1;
  private dropTimer = 0;

  constructor(o: BoardOptions) {
    this.canvas = o.canvas;
    this.color = o.color;
    this.nextCanvas = o.nextCanvas;
    this.holdCanvas = o.holdCanvas ?? null;
    this.nextCount = o.nextCount;
    this.miniSize = o.miniSize;
    this.ctx = o.canvas.getContext("2d")!;
    this.nctx = o.nextCanvas.getContext("2d")!;
    this.hctx = this.holdCanvas ? this.holdCanvas.getContext("2d") : null;
  }

  /** startRows: patterns for blocks pre-filled at the bottom */
  reset(startLevel = 1, startRows: boolean[][] = []): void {
    this.startLevel = startLevel;
    this.grid = emptyGrid();
    startRows.forEach((pattern, i) => {
      this.grid[ROWS - startRows.length + i] = pattern.map(v => (v ? this.color : null));
    });
    this.bag = [];
    this.queue = [];
    for (let i = 0; i < this.nextCount; i++) this.queue.push(this.nextType());
    this.holdType = null;
    this.canHold = true;
    this.score = 0;
    this.lines = 0;
    this.level = startLevel;
    this.dropTimer = 0;
    this.alive = true;
    this.emitStats();
    this.spawn();
  }

  private nextType(): PieceType {
    if (!this.bag.length) {
      this.bag = [...PIECE_TYPES];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop()!;
  }

  private spawn(type?: PieceType): void {
    if (!type) {
      type = this.queue.shift()!;
      this.queue.push(this.nextType());
    }
    const shape = PIECES[type].shape.map(r => r.slice());
    this.current = {
      type,
      shape,
      color: PIECES[type].color, // falling piece keeps its shape colour
      x: Math.floor((COLS - shape[0].length) / 2),
      y: type === "I" ? -1 : 0,
    };
    if (this.collides(shape, this.current.x, this.current.y)) {
      this.die();
      return;
    }
    this.onSpawn?.();
  }

  collides(shape: Shape, x: number, y: number): boolean {
    return collidesOn(this.grid, shape, x, y);
  }

  private interval(): number {
    return Math.max(80, 1000 - (this.level - 1) * 85);
  }

  private lock(): void {
    const p = this.current!;
    let toppedOut = false;
    p.shape.forEach((row, r) => row.forEach((v, c) => {
      if (!v) return;
      const y = p.y + r;
      if (y < 0) toppedOut = true;
      else this.grid[y][p.x + c] = this.color; // landed blocks take the side's colour
    }));
    if (toppedOut) {
      this.die();
      return;
    }

    const full: number[] = [];
    this.grid.forEach((row, r) => { if (row.every(Boolean)) full.push(r); });
    const cleared = full.length;
    if (cleared) {
      const clearedColors = full.map(r => this.grid[r].slice());
      this.grid = this.grid.filter((_, r) => !full.includes(r));
      while (this.grid.length < ROWS) this.grid.unshift(Array<Cell>(COLS).fill(null));
      this.score += LINE_POINTS[cleared] * this.level;
      this.lines += cleared;
      this.level = this.startLevel + Math.floor(this.lines / 10);
      this.emitStats();
      this.onClear?.(cleared, full, clearedColors);
    }
    if (!this.alive) return;
    this.canHold = true;
    this.dropTimer = 0;
    this.spawn();
  }

  /**
   * rowColors[i][col]: exact cells of each incoming row (colour, or null for the gap),
   * so every block keeps its column and colour.
   */
  addGarbage(n: number, rowColors: Grid = []): void {
    if (!n || !this.alive) return;
    const gap = Math.floor(Math.random() * COLS);
    let overflow = false;
    for (let i = 0; i < n; i++) {
      if (this.grid.shift()!.some(Boolean)) overflow = true;
      let row: Cell[];
      if (rowColors[i]) row = rowColors[i].slice();
      else {
        row = Array<Cell>(COLS).fill(JUNK);
        row[gap] = null;
      }
      if (row.every(Boolean)) row[gap] = null; // never add a full row
      this.grid.push(row);
    }
    if (overflow) {
      this.die();
      return;
    }
    const p = this.current;
    if (p) {
      let tries = 0;
      while (this.collides(p.shape, p.x, p.y) && tries++ < 5) p.y--;
      if (this.collides(p.shape, p.x, p.y)) this.die();
    }
  }

  /** attack hit: throw away the falling piece and bring in the next one */
  skipPiece(): void {
    if (!this.alive) return;
    this.dropTimer = 0;
    this.spawn();
  }

  private die(): void {
    if (!this.alive) return;
    this.alive = false;
    this.onDie?.();
  }

  move(dx: number): boolean {
    const p = this.current!;
    if (this.collides(p.shape, p.x + dx, p.y)) return false;
    p.x += dx;
    return true;
  }

  softDrop(): void {
    const p = this.current!;
    if (!this.collides(p.shape, p.x, p.y + 1)) {
      p.y++;
      this.score += 1;
      this.emitStats();
    } else {
      this.lock();
    }
    this.dropTimer = 0;
  }

  hardDrop(): void {
    const p = this.current!;
    let dist = 0;
    while (!this.collides(p.shape, p.x, p.y + 1)) {
      p.y++;
      dist++;
    }
    this.score += dist * 2;
    this.emitStats();
    this.lock();
  }

  rotate(dir: 1 | -1): void {
    const p = this.current!;
    if (p.type === "O") return;
    const rotated = rotateShape(p.shape, dir);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!this.collides(rotated, p.x + kick, p.y)) {
        p.shape = rotated;
        p.x += kick;
        return;
      }
    }
    if (!this.collides(rotated, p.x, p.y - 1)) {
      p.shape = rotated;
      p.y--;
    }
  }

  hold(): void {
    if (!this.canHold || !this.current) return;
    const type = this.current.type;
    if (this.holdType) this.spawn(this.holdType);
    else this.spawn();
    this.holdType = type;
    this.canHold = false;
  }

  update(dt: number): void {
    if (!this.alive || !this.current) return;
    this.dropTimer += dt;
    if (this.dropTimer >= this.interval()) {
      this.dropTimer = 0;
      const p = this.current;
      if (!this.collides(p.shape, p.x, p.y + 1)) p.y++;
      else this.lock();
    }
  }

  /** current state, sent to the online opponent */
  snapshot(): BoardSnapshot {
    const p = this.current;
    return {
      grid: this.grid,
      current: p && this.alive ? { type: p.type, shape: p.shape, color: p.color, x: p.x, y: p.y } : null,
      queue: this.queue.slice(),
      hold: this.holdType,
      score: this.score,
      lines: this.lines,
      level: this.level,
    };
  }

  /** online opponent's board: show what they sent instead of simulating it */
  showSnapshot(s: BoardSnapshot): void {
    this.grid = s.grid.map(row => row.map(swapSides));
    const c = s.current;
    this.current = c && isPiece(c.type) && Array.isArray(c.shape)
      ? { type: c.type, shape: c.shape, color: PIECES[c.type].color, x: Number(c.x) || 0, y: Number(c.y) || 0 }
      : null;
    this.queue = (Array.isArray(s.queue) ? s.queue : []).filter(isPiece).slice(0, this.nextCount);
    this.holdType = isPiece(s.hold) ? s.hold : null;
    this.canHold = true;
    this.score = Number(s.score) || 0;
    this.lines = Number(s.lines) || 0;
    this.level = Number(s.level) || 1;
    this.alive = true;
    this.emitStats();
  }

  /** empty board used as the online opponent's view before their first update */
  clearView(): void {
    this.grid = emptyGrid();
    this.current = null;
    this.queue = [];
    this.holdType = null;
    this.canHold = true;
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.alive = true;
    this.emitStats();
  }

  private emitStats(): void {
    this.onStats?.({ score: this.score, lines: this.lines, level: this.level });
  }

  draw(): void {
    const ctx = this.ctx;
    const S = this.size;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath(); ctx.moveTo(x * S, 0); ctx.lineTo(x * S, ROWS * S); ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath(); ctx.moveTo(0, y * S); ctx.lineTo(COLS * S, y * S); ctx.stroke();
    }

    this.grid.forEach((row, r) => row.forEach((color, c) => {
      if (color) drawCell(ctx, c * S, r * S, color, S);
    }));

    const p = this.current;
    if (p && this.alive) {
      let gy = p.y;
      while (!this.collides(p.shape, p.x, gy + 1)) gy++;
      p.shape.forEach((row, r) => row.forEach((v, c) => {
        if (v && gy + r >= 0) drawCell(ctx, (p.x + c) * S, (gy + r) * S, p.color, S, 0.2);
      }));
      p.shape.forEach((row, r) => row.forEach((v, c) => {
        if (v && p.y + r >= 0) drawCell(ctx, (p.x + c) * S, (p.y + r) * S, p.color, S);
      }));
    }

    const nw = this.nextCanvas.width;
    const nh = this.nextCanvas.height / this.nextCount;
    this.nctx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
    this.queue.forEach((t, i) => drawMini(this.nctx, t, i * nh, nw, nh, this.miniSize));

    if (this.hctx && this.holdCanvas) {
      const { width, height } = this.holdCanvas;
      this.hctx.clearRect(0, 0, width, height);
      drawMini(this.hctx, this.holdType, 0, width, height, this.miniSize);
      if (this.holdType && !this.canHold) {
        this.hctx.fillStyle = "rgba(14,22,31,0.6)";
        this.hctx.fillRect(0, 0, width, height);
      }
    }
  }
}
