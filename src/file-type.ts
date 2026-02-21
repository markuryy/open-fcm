import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";

export type FileType = "Cut" | "PrintAndCut";

const CUT_VALUE = 0x10;
const PRINT_AND_CUT_VALUE = 0x38;

export function readFileType(reader: BufferReader): FileType {
  const value = reader.readU32();
  if (value === CUT_VALUE) return "Cut";
  if (value === PRINT_AND_CUT_VALUE) return "PrintAndCut";
  throw new Error(`Unknown file type: 0x${value.toString(16)}`);
}

export function writeFileType(fileType: FileType, writer: BufferWriter): void {
  writer.writeU32(fileType === "Cut" ? CUT_VALUE : PRINT_AND_CUT_VALUE);
}
