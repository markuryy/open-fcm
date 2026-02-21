import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";

export const PathTool = {
  PATH_OPEN: 0x0001,
  TOOL_CUT: 0x0002,
  TOOL_DRAW: 0x0004,
  SEAM_ALLOWANCE: 0x0008,
  TOOL_RHINESTONE: 0x0010,
  FILL: 0x0020,
  AUTO_ALIGN: 0x0040,
  TOOL_DRAW_ONLY: 0x1000,
  TOOL_EMBOSS: 0x2000,
  TOOL_FOIL: 0x4000,
  TOOL_PERFORATING: 0x8000,
} as const;

export type PathToolFlags = number;

export function readPathTool(reader: BufferReader): PathToolFlags {
  const length = reader.readU32();
  if (length !== 4) {
    throw new Error(`Unexpected PathTool length: ${length}`);
  }
  return reader.readU32();
}

export function writePathTool(flags: PathToolFlags, writer: BufferWriter): void {
  writer.writeU32(4); // length prefix
  writer.writeU32(flags);
}
