import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";

export type OutlineTag = "Line" | "Bezier";

export function readOutlineTag(reader: BufferReader): OutlineTag {
  const value = reader.readU32();
  if (value === 0) return "Line";
  if (value === 1) return "Bezier";
  throw new Error(`Unknown outline tag: ${value}`);
}

export function writeOutlineTag(tag: OutlineTag, writer: BufferWriter): void {
  writer.writeU32(tag === "Line" ? 0 : 1);
}
