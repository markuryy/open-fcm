import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";
import { FileType, readFileType, writeFileType } from "./file-type.js";
import { AlignmentData, readAlignmentData, writeAlignmentData } from "./alignment-data.js";

export interface CutData {
  file_type: FileType;
  mat_id: number;
  cut_width: number;
  cut_height: number;
  seam_allowance_width: number;
  alignment: AlignmentData | null;
}

export function readCutData(reader: BufferReader): CutData {
  const file_type = readFileType(reader);
  const mat_id = reader.readU32();
  const cut_width = reader.readU32();
  const cut_height = reader.readU32();
  const seam_allowance_width = reader.readU32();

  const alignment = file_type === "PrintAndCut" ? readAlignmentData(reader) : null;

  return { file_type, mat_id, cut_width, cut_height, seam_allowance_width, alignment };
}

export function writeCutData(data: CutData, writer: BufferWriter): void {
  writeFileType(data.file_type, writer);
  writer.writeU32(data.mat_id);
  writer.writeU32(data.cut_width);
  writer.writeU32(data.cut_height);
  writer.writeU32(data.seam_allowance_width);

  if (data.alignment) {
    writeAlignmentData(data.alignment, writer);
  }
}
