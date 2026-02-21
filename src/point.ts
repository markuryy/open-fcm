import type { BufferReader } from "./buffer-reader.js";
import type { BufferWriter } from "./buffer-writer.js";

export interface Point {
  x: number;
  y: number;
}

export function readPoint(r: BufferReader): Point {
  return { x: r.readI32(), y: r.readI32() };
}

export function writePoint(p: Point, w: BufferWriter): void {
  w.writeI32(p.x);
  w.writeI32(p.y);
}
