import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";
import { Point, readPoint, writePoint } from "./point.js";

export interface SegmentLine {
  end: Point;
}

export function readSegmentLine(reader: BufferReader): SegmentLine {
  return { end: readPoint(reader) };
}

export function writeSegmentLine(segment: SegmentLine, writer: BufferWriter): void {
  writePoint(segment.end, writer);
}
