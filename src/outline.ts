import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";
import { readOutlineTag, writeOutlineTag } from "./outline-tag.js";
import { SegmentLine, readSegmentLine, writeSegmentLine } from "./segment-line.js";
import { SegmentBezier, readSegmentBezier, writeSegmentBezier } from "./segment-bezier.js";

export type Outline =
  | { type: "Line"; segments: SegmentLine[] }
  | { type: "Bezier"; segments: SegmentBezier[] };

export function readOutline(reader: BufferReader): Outline {
  const tag = readOutlineTag(reader);
  const count = reader.readU32();

  if (tag === "Line") {
    const segments: SegmentLine[] = [];
    for (let i = 0; i < count; i++) {
      segments.push(readSegmentLine(reader));
    }
    return { type: "Line", segments };
  } else {
    const segments: SegmentBezier[] = [];
    for (let i = 0; i < count; i++) {
      segments.push(readSegmentBezier(reader));
    }
    return { type: "Bezier", segments };
  }
}

export function writeOutline(outline: Outline, writer: BufferWriter): void {
  writeOutlineTag(outline.type, writer);
  writer.writeU32(outline.segments.length);

  if (outline.type === "Line") {
    for (const segment of outline.segments) {
      writeSegmentLine(segment, writer);
    }
  } else {
    for (const segment of outline.segments) {
      writeSegmentBezier(segment, writer);
    }
  }
}
