import { COLS, ROWS, PLAYER_COLOR, BOT_COLOR, makeStartRows, type Grid } from "./constants";
import { Board, swapSides, type BoardStats } from "./board";
import { Bot } from "./bot";
import { FlowEffects } from "./effects";
import type { Attack, BoardSnapshot } from "../online/protocol";

/**
 * bot:    you vs the computer, with stages
 * local:  two people on one keyboard
 * online: you vs another signed-in player over the network
 */
export type Mode = "bot" | "local" | "online";
/** p1 / p2: which player won a local two-player game */
export type EndResult = "win" | "lose" | "p1" | "p2";

export interface BotSettings {
  speed: number;
  accuracy: number;
}

export interface StageInfo {
  stage: number;
  speed: number;
  accuracy: number;
}

export interface MatchElements {
  playerBoard: HTMLCanvasElement;
  playerNext: HTMLCanvasElement;
  playerHold: HTMLCanvasElement;
  botBoard: HTMLCanvasElement;
  botNext: HTMLCanvasElement;
  botHold: HTMLCanvasElement;
  fx: HTMLCanvasElement;
}

export interface MatchCallbacks {
  onPlayerStats: (s: BoardStats) => void;
  onBotStats: (s: BoardStats) => void;
  onStage: (info: StageInfo | null) => void;
  onPause: () => void;
  onResume: () => void;
  onEnd: (result: EndResult, stage: number, score: number) => void;
}

/** how an online match talks to the server */
export interface NetLink {
  sendState: (s: BoardSnapshot) => void;
  sendAttack: (a: Attack) => void;
  sendDead: () => void;
}

type Action = "left" | "right" | "rotate" | "rotateBack" | "soft" | "drop" | "hold";

// one player: A/D or arrows, as before
const SINGLE_KEYS: Record<string, Action> = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ArrowDown: "soft", KeyS: "rotate", ArrowUp: "rotate", KeyZ: "rotateBack",
  ControlLeft: "drop", ControlRight: "drop", Space: "drop",
  KeyC: "hold", ShiftLeft: "hold", ShiftRight: "hold",
};
// two players on one keyboard
const P1_KEYS: Record<string, Action> = {
  KeyA: "left", KeyD: "right", KeyW: "rotate", KeyE: "rotateBack", KeyS: "soft", Space: "drop", KeyQ: "hold",
};
const P2_KEYS: Record<string, Action> = {
  ArrowLeft: "left", ArrowRight: "right", ArrowUp: "rotate", Slash: "rotateBack", ArrowDown: "soft",
  Enter: "drop", NumpadEnter: "drop", ShiftRight: "hold", Numpad0: "hold",
};
const NO_REPEAT = new Set<Action>(["rotate", "rotateBack", "drop", "hold"]);
const PREVENT = new Set(["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Space", "ControlLeft", "ControlRight", "Enter", "Slash"]);
const STATE_EVERY = 100; // ms between board updates sent to the online opponent

function act(b: Board, a: Action): void {
  switch (a) {
    case "left": b.move(-1); break;
    case "right": b.move(1); break;
    case "rotate": b.rotate(1); break;
    case "rotateBack": b.rotate(-1); break;
    case "soft": b.softDrop(); break;
    case "drop": b.hardDrop(); break;
    case "hold": b.hold(); break;
  }
}

/** Runs a game: the two boards, the bot or second player, flying rows, stages, input and the frame loop. */
export class Match {
  readonly player: Board;
  /** right-hand board: the bot, player 2, or the online opponent */
  readonly botBoard: Board;
  private readonly bot: Bot;
  private readonly effects: FlowEffects;
  private readonly cb: MatchCallbacks;

  private mode: Mode = "bot";
  private net: NetLink | null = null;
  private running = false;
  private paused = false;
  private stage = 1;
  private base: BotSettings = { speed: 6, accuracy: 90 };
  private lastTime = 0;
  private stateTimer = 0;
  private raf = 0;

  constructor(el: MatchElements, cb: MatchCallbacks) {
    this.cb = cb;
    this.player = new Board({
      canvas: el.playerBoard, nextCanvas: el.playerNext, holdCanvas: el.playerHold,
      color: PLAYER_COLOR, nextCount: 3, miniSize: 22,
    });
    this.botBoard = new Board({
      canvas: el.botBoard, nextCanvas: el.botNext, holdCanvas: el.botHold,
      color: BOT_COLOR, nextCount: 3, miniSize: 22,
    });
    this.bot = new Bot(this.botBoard);
    this.effects = new FlowEffects(el.fx);

    this.player.onStats = cb.onPlayerStats;
    this.botBoard.onStats = cb.onBotStats;
    this.player.onClear = (_n, rows, colors) => {
      if (this.mode === "bot" || this.mode === "local") this.sendRows(this.player, this.botBoard, rows, colors);
      else if (this.mode === "online") this.sendOnline(rows, colors);
    };
    this.botBoard.onClear = (_n, rows, colors) => {
      if (this.mode === "bot" || this.mode === "local") this.sendRows(this.botBoard, this.player, rows, colors);
    };
    this.botBoard.onSpawn = () => { if (this.mode === "bot") this.bot.replan(); };
    this.player.onDie = () => {
      if (this.mode === "online") {
        this.sendState();
        this.net?.sendDead();
        this.finish("lose");
      } else {
        this.finish(this.mode === "local" ? "p2" : "lose");
      }
    };
    this.botBoard.onDie = () => {
      if (this.mode === "bot") this.finish("win");
      else if (this.mode === "local") this.finish("p1");
    };

    window.addEventListener("keydown", this.handleKey);
    window.addEventListener("resize", this.layout);
    this.layout();
  }

  destroy(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.handleKey);
    window.removeEventListener("resize", this.layout);
  }

  /**
   * keepStage = false starts over from stage 1 with the given bot settings.
   * Online games pass the server's starting rows and the network link.
   */
  start(mode: Mode, settings?: BotSettings, keepStage = false, online?: { startRows: boolean[][]; net: NetLink }): void {
    this.mode = mode;
    this.net = online?.net ?? null;
    if (!keepStage) {
      this.stage = 1;
      if (settings) this.base = { ...settings };
    }
    let startLevel = 1;
    if (mode === "bot") {
      // each stage: bot +1 speed, +10% accuracy, and both boards start one level faster
      const speed = Math.min(10, this.base.speed + this.stage - 1);
      const accuracy = Math.min(100, this.base.accuracy + (this.stage - 1) * 10);
      this.bot.configure(speed, accuracy);
      startLevel = this.stage;
      this.cb.onStage({ stage: this.stage, speed, accuracy });
    } else {
      this.cb.onStage(null);
    }

    this.effects.clear();
    // same random starting rows on both boards: 2 at stage 1, +1 every stage
    const startRows = online?.startRows ?? makeStartRows(Math.min(ROWS - 6, this.stage + 1));
    this.player.reset(startLevel, startRows);
    if (mode === "bot" || mode === "local") this.botBoard.reset(startLevel, startRows);
    else if (mode === "online") this.botBoard.clearView();

    this.layout();
    this.running = true;
    this.paused = false;
    this.lastTime = performance.now();
    this.stateTimer = 0;
    if (mode === "online") this.sendState();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.loop);
  }

  nextStage(): void {
    this.stage++;
    this.start("bot", undefined, true);
  }

  retry(): void {
    this.start(this.mode, undefined, true);
  }

  togglePause(): void {
    if (!this.running || this.mode === "online") return; // an online match can't be paused
    this.paused = !this.paused;
    if (this.paused) {
      this.cb.onPause();
    } else {
      this.cb.onResume();
      this.lastTime = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    }
  }

  /** concede the current match; in two-player mode `who` says which player gives up */
  giveUp(who: "p1" | "p2" = "p1"): void {
    if (!this.running) return;
    if (this.paused) { this.paused = false; this.cb.onResume(); }
    if (this.mode === "online") {
      this.sendState();
      this.net?.sendDead(); // the server records it as a loss and tells the opponent they won
      this.finish("lose");
    } else if (this.mode === "local") {
      this.finish(who === "p1" ? "p2" : "p1");
    } else {
      this.finish("lose");
    }
  }

  quit(): void {
    this.running = false;
    this.paused = false;
    this.net = null;
    cancelAnimationFrame(this.raf);
    this.effects.clear();
  }

  /* ---------- online ---------- */

  /** opponent's latest board */
  showOpponent(s: BoardSnapshot): void {
    if (this.mode !== "online" || !this.running) return;
    this.botBoard.showSnapshot(s);
  }

  /** opponent cleared rows: they fly over and land on our board */
  receiveAttack(a: Attack): void {
    if (this.mode !== "online" || !this.running) return;
    const rows = a.rows.map(r => Math.max(0, Math.min(ROWS - 1, Math.floor(Number(r) || 0))));
    const colors: Grid = a.colors.map(row =>
      Array.from({ length: COLS }, (_, c) => (Array.isArray(row) ? swapSides(row[c]) : null)),
    );
    this.effects.send(this.botBoard, this.player, rows, colors, rowColors => {
      if (!this.running) return;
      this.player.addGarbage(rowColors.length, rowColors);
      if (this.running) this.player.skipPiece();
    }, a.gap);
  }

  /** server decided the match (opponent topped out or left) */
  endOnline(result: "win" | "lose"): void {
    if (this.mode === "online") this.finish(result);
  }

  private sendOnline(rows: number[], colors: Grid): void {
    if (rows.length < 2 || !this.net) return;
    const gap = Math.floor(Math.random() * COLS);
    this.net.sendAttack({ rows, colors, gap });
    this.effects.send(this.player, this.botBoard, rows, colors, () => {}, gap); // their board updates from their own state
  }

  private sendState(): void {
    this.net?.sendState(this.player.snapshot());
  }

  /* ---------- shared ---------- */

  private sendRows(from: Board, to: Board, rows: number[], colors: Grid): void {
    if (rows.length < 2) return; // a single cleared row just disappears, nothing is sent
    this.effects.send(from, to, rows, colors, rowColors => {
      if (!this.running) return;
      to.addGarbage(rowColors.length, rowColors);
      if (this.running) to.skipPiece(); // attack hit: their falling piece is replaced by the next one
    });
  }

  private finish(result: EndResult): void {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.effects.clear();
    this.player.draw();
    this.botBoard.draw();
    this.cb.onEnd(result, this.stage, this.player.score);
  }

  private loop = (now: number): void => {
    if (!this.running || this.paused) return;
    const dt = Math.min(now - this.lastTime, 100);
    this.lastTime = now;
    const mode = this.mode;

    this.player.update(dt);
    if (mode === "bot" && this.running) {
      this.botBoard.update(dt);
      this.bot.update(dt);
    } else if (mode === "local" && this.running) {
      this.botBoard.update(dt);
    } else if (mode === "online" && this.running) {
      this.stateTimer += dt;
      if (this.stateTimer >= STATE_EVERY) {
        this.stateTimer = 0;
        this.sendState();
      }
    }
    if (this.running) {
      this.effects.update(dt);
      this.effects.draw();
    }
    this.player.draw();
    this.botBoard.draw();
    if (this.running) this.raf = requestAnimationFrame(this.loop);
  };

  private handleKey = (e: KeyboardEvent): void => {
    if (!this.running) return; // menus use their focused button
    if (PREVENT.has(e.code) || e.ctrlKey) e.preventDefault();
    if (e.code === "KeyP" || e.code === "Escape") {
      this.togglePause();
      return;
    }
    if (this.paused) return;

    if (this.mode === "local") {
      const a1 = P1_KEYS[e.code];
      const a2 = P2_KEYS[e.code];
      const board = a1 ? this.player : a2 ? this.botBoard : null;
      const action = a1 ?? a2;
      if (!board || !action || !board.alive) return;
      if (e.repeat && NO_REPEAT.has(action)) return;
      act(board, action);
      if (this.running) board.draw();
      return;
    }

    const action = SINGLE_KEYS[e.code];
    const p = this.player;
    if (!action || !p.alive) return;
    if (e.repeat && NO_REPEAT.has(action)) return;
    act(p, action);
    if (this.running) p.draw();
  };

  /** same block size for both boards, as big as the window allows */
  private layout = (): void => {
    const SIDE = 140, GAP = 14, WRAP_GAP = 24, PAD = 16, BORDER = 4;
    // player has 2 side panels; the bot has 1; player 2 / online opponent have 2
    const sides = this.mode === "bot" ? 3 : 4;
    const freeW = window.innerWidth - PAD - sides * SIDE - 4 * GAP - WRAP_GAP - 2 * BORDER - 8;
    const freeH = window.innerHeight - PAD - 34 - BORDER; // 34 = board label
    const size = Math.max(12, Math.floor(Math.min(freeW / (2 * COLS), freeH / ROWS)));
    for (const g of [this.player, this.botBoard]) {
      g.size = size;
      g.canvas.width = COLS * size;
      g.canvas.height = ROWS * size;
      g.draw();
    }
    this.effects.resize();
  };
}
