import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";
import { Piece, readPiece, writePiece } from "./piece.js";

export interface PieceTable {
  pieces: Array<{ id: number; piece: Piece }>;
}

export function readPieceTable(reader: BufferReader): PieceTable {
  // Read offsets
  const offsetCount = reader.readU32();
  const offsets: number[] = [];
  for (let i = 0; i < offsetCount; i++) {
    offsets.push(reader.readU32());
  }

  const totalLength = reader.readU32();

  // Read IDs
  const idCount = reader.readU32();
  const ids: number[] = [];
  for (let i = 0; i < idCount; i++) {
    ids.push(reader.readU16());
  }

  // Read pieces from offsets
  const pieceReaders = reader.sliceFromOffsets(offsets, totalLength);
  const pieces: Array<{ id: number; piece: Piece }> = [];
  for (let i = 0; i < pieceReaders.length; i++) {
    pieces.push({
      id: ids[i],
      piece: readPiece(pieceReaders[i]),
    });
  }

  return { pieces };
}

export function writePieceTable(table: PieceTable, writer: BufferWriter): void {
  // Encode all pieces first to get their sizes
  const pieceData: Array<{ id: number; data: Uint8Array }> = [];
  for (const { id, piece } of table.pieces) {
    const pieceWriter = new BufferWriter();
    writePiece(piece, pieceWriter);
    pieceData.push({ id, data: pieceWriter.toBytes() });
  }

  // Write offset count and offsets
  writer.writeU32(pieceData.length);
  let offset = 0;
  for (const { data } of pieceData) {
    writer.writeU32(offset);
    offset += data.length;
  }

  // Write total length
  writer.writeU32(offset);

  // Write ID count and IDs
  writer.writeU32(pieceData.length);
  for (const { id } of pieceData) {
    writer.writeU16(id);
  }

  // Write piece data
  for (const { data } of pieceData) {
    writer.writeBytes(data);
  }
}
