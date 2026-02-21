import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";
import { FileHeader, readFileHeader, writeFileHeader } from "./file-header.js";
import { CutData, readCutData, writeCutData } from "./cut-data.js";
import { PieceTable, readPieceTable, writePieceTable } from "./piece-table.js";

export interface FcmFile {
  file_header: FileHeader;
  cut_data: CutData;
  piece_table: PieceTable;
}

export function readFcmFile(data: Uint8Array): FcmFile {
  const reader = new BufferReader(data);
  const file_header = readFileHeader(reader);
  const cut_data = readCutData(reader);
  const piece_table = readPieceTable(reader);
  return { file_header, cut_data, piece_table };
}

export function writeFcmFile(file: FcmFile): Uint8Array {
  const writer = new BufferWriter();
  writeFileHeader(file.file_header, writer);
  writeCutData(file.cut_data, writer);
  writePieceTable(file.piece_table, writer);
  return writer.toBytes();
}
