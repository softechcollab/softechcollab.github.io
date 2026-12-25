export const COLS = 10;
export const ROWS = 20;

export type PieceType = "I" | "O" | "T" | "S" | "Z" | "J" | "L";
export type Shape = number[][];
export type Cell = string | null;
export type Grid = Cell[][];

export const PIECES: Record<PieceType, { color: string; shape: Shape }> = {
  I: { color: "#4dd0e1", shape: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]] },
  O: { color: "#ffcf5c", shape: [[1, 1], [1, 1]] },
  T: { color: "#b388ff", shape: [[0, 1, 0], [1, 1, 1], [0, 0, 0]] },
  S: { color: "#69f0ae", shape: [[0, 1, 1], [1, 1, 0], [0, 0, 0]] },
  Z: { color: "#ff6e7f", shape: [[1, 1, 0], [0, 1, 1], [0, 0, 0]] },
  J: { color: "#5c9dff", shape: [[1, 0, 0], [1, 1, 1], [0, 0, 0]] },
  L: { color: "#ffa94d", shape: [[0, 0, 1], [1, 1, 1], [0, 0, 0]] },
};
export const PIECE_TYPES = Object.keys(PIECES) as PieceType[];

export const LINE_POINTS = [0, 100, 300, 500, 800];
export const JUNK = "#55606d";
export const PLAYER_COLOR = "#1e8449"; // dark green: landed blocks on the player's board
export const BOT_COLOR = "#c2185b"; // dark pink: landed blocks on the bot's board
export const FLOW_TIME = 800; // ms for sent rows to fly across before they land

export type LevelKey = "veryeasy" | "easy" | "normal" | "expert";
export const LEVELS: Record<LevelKey, { speed: number; accuracy: number; label: string }> = {
  veryeasy: { speed: 1, accuracy: 40, label: "Very easy" },
  easy: { speed: 3, accuracy: 65, label: "Easy" },
  normal: { speed: 6, accuracy: 90, label: "Normal" },
  expert: { speed: 10, accuracy: 100, label: "Expert" },
};
export const LEVEL_KEYS = Object.keys(LEVELS) as LevelKey[];

/** ms between bot moves: 800ms at speed 1 down to ~47ms at speed 10 */
export const speedToDelay = (speed: number): number => Math.round(800 * Math.pow(0.73, speed - 1));

export const emptyGrid = (): Grid =>
  Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(null));

export function rotateShape(shape: Shape, dir: 1 | -1): Shape {
  const n = shape.length;
  const out: Shape = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      if (dir > 0) out[c][n - 1 - r] = shape[r][c];
      else out[n - 1 - c][r] = shape[r][c];
  return out;
}

export function collidesOn(grid: (Cell | number)[][], shape: Shape, x: number, y: number): boolean {
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = x + c;
      const ny = y + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && grid[ny][nx]) return true;
    }
  return false;
}

/** random rows, each with 1–3 gaps so none is already full */
export function makeStartRows(n: number): boolean[][] {
  const rows: boolean[][] = [];
  for (let i = 0; i < n; i++) {
    const row = Array<boolean>(COLS).fill(true);
    const gaps = 1 + Math.floor(Math.random() * 3);
    let made = 0;
    while (made < gaps) {
      const c = Math.floor(Math.random() * COLS);
      if (row[c]) {
        row[c] = false;
        made++;
      }
    }
    rows.push(row);
  }
  return rows;
}
