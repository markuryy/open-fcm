import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";
import { Point, readPoint, writePoint } from "./point.js";
import { Outline, readOutline, writeOutline } from "./outline.js";

export interface PathShape {
  start: Point;
  outlines: Outline[];
}

export function readPathShape(reader: BufferReader, outlineCount: number): PathShape | null {
  if (outlineCount === 0) {
    return null;
  }

  const start = readPoint(reader);
  const outlines: Outline[] = [];
  for (let i = 0; i < outlineCount; i++) {
    outlines.push(readOutline(reader));
  }

  return { start, outlines };
}

export function writePathShape(shape: PathShape, writer: BufferWriter): void {
  writePoint(shape.start, writer);
  for (const outline of shape.outlines) {
    writeOutline(outline, writer);
  }
}
