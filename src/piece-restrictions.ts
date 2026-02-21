import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";

export const PieceRestrictions = {
  LICENSE_DESIGN: 0x0001,
  SEAM_ALLOWANCE: 0x0002,
  PROHIBITION_OF_SEAM_ALLOWANCE_SETTING: 0x0004,
  NO_ASPECT_RATIO_CHANGE_PROHIBITED: 0x0020,
  JUDGE_BY_USING_PERFECT_MASK_AT_AUTO_LAYOUT: 0x0020,
  TEST_PATTERN: 0x0040,
  PROHIBITION_OF_EDIT: 0x0080,
  PROHIBITION_OF_TOOL: 0x0100,
} as const;

export type PieceRestrictionsFlags = number;

export function readPieceRestrictions(reader: BufferReader): PieceRestrictionsFlags {
  return reader.readU32();
}

export function writePieceRestrictions(flags: PieceRestrictionsFlags, writer: BufferWriter): void {
  writer.writeU32(flags);
}
