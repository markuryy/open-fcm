import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";
import { Point, readPoint, writePoint } from "./point.js";

export interface AlignmentData {
  needed: boolean;
  marks: Point[];
}

export function readAlignmentData(reader: BufferReader): AlignmentData {
  const needed = reader.readBool32();
  const markCount = reader.readU32();
  const marks: Point[] = [];
  for (let i = 0; i < markCount; i++) {
    marks.push(readPoint(reader));
  }
  return { needed, marks };
}

export function writeAlignmentData(data: AlignmentData, writer: BufferWriter): void {
  writer.writeBool32(data.needed);
  writer.writeU32(data.marks.length);
  for (const mark of data.marks) {
    writePoint(mark, writer);
  }
}
