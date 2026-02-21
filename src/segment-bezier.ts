import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";
import { Point, readPoint, writePoint } from "./point.js";

export interface SegmentBezier {
  control1: Point;
  control2: Point;
  end: Point;
}

export function readSegmentBezier(reader: BufferReader): SegmentBezier {
  return {
    control1: readPoint(reader),
    control2: readPoint(reader),
    end: readPoint(reader),
  };
}

export function writeSegmentBezier(segment: SegmentBezier, writer: BufferWriter): void {
  writePoint(segment.control1, writer);
  writePoint(segment.control2, writer);
  writePoint(segment.end, writer);
}
