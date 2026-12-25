import { PIECES, type PieceType } from "./constants";

export function drawCell(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  size: number,
  alpha = 1,
): void {
  const edge = Math.max(2, size / 8);
  c.globalAlpha = alpha;
  c.fillStyle = color;
  c.fillRect(x + 1, y + 1, size - 2, size - 2);
  c.fillStyle = "rgba(255,255,255,0.25)";
  c.fillRect(x + 1, y + 1, size - 2, edge);
  c.fillStyle = "rgba(0,0,0,0.2)";
  c.fillRect(x + 1, y + size - 1 - edge, size - 2, edge);
  c.globalAlpha = 1;
}

/** draws a piece centred in a w×h box starting at offsetY, in its shape colour */
export function drawMini(
  c: CanvasRenderingContext2D,
  type: PieceType | null,
  offsetY: number,
  w: number,
  h: number,
  s: number,
): void {
  if (!type) return;
  const { shape, color } = PIECES[type];
  const cells: [number, number][] = [];
  shape.forEach((row, r) => row.forEach((v, col) => { if (v) cells.push([col, r]); }));
  const xs = cells.map(p => p[0]);
  const ys = cells.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const ox = (w - (maxX - minX + 1) * s) / 2;
  const oy = offsetY + (h - (maxY - minY + 1) * s) / 2;
  cells.forEach(([x, y]) => drawCell(c, ox + (x - minX) * s, oy + (y - minY) * s, color, s));
}
