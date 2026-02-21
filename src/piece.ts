import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";
import { PieceRestrictionsFlags, readPieceRestrictions, writePieceRestrictions } from "./piece-restrictions.js";
import { Path, readPath, writePath } from "./path.js";

export type Transform = [number, number, number, number, number, number];

export interface Piece {
  width: number;
  height: number;
  transform: Transform | null;
  expansion_limit_value: number;
  reduction_limit_value: number;
  restriction_flags: PieceRestrictionsFlags;
  label: string;
  paths: Path[];
}

function readPieceLabel(reader: BufferReader): string {
  const length = reader.readU32();
  const data = reader.readBytes(length);
  if (data[0] === 1) {
    return new TextDecoder().decode(data.subarray(1, 4));
  }
  return "";
}

export function readPiece(reader: BufferReader): Piece {
  reader.skip(8); // reserved

  const width = reader.readU32();
  const height = reader.readU32();

  const hasTransform = reader.readBool32();
  let transform: Transform | null = null;
  if (hasTransform) {
    transform = [
      reader.readF32(),
      reader.readF32(),
      reader.readF32(),
      reader.readF32(),
      reader.readF32(),
      reader.readF32(),
    ];
  }

  const expansion_limit_value = reader.readU32();
  const reduction_limit_value = reader.readU32();
  const restriction_flags = readPieceRestrictions(reader);
  const label = readPieceLabel(reader);

  const pathCount = reader.readU32();
  const paths: Path[] = [];
  for (let i = 0; i < pathCount; i++) {
    const pathLength = reader.readU32();
    const pathReader = reader.slice(pathLength);
    paths.push(readPath(pathReader));
  }

  return {
    width,
    height,
    transform,
    expansion_limit_value,
    reduction_limit_value,
    restriction_flags,
    label,
    paths,
  };
}

export function writePiece(piece: Piece, writer: BufferWriter): void {
  writer.writeU32(0); // reserved
  writer.writeU32(0); // reserved

  writer.writeU32(piece.width);
  writer.writeU32(piece.height);

  if (piece.transform) {
    writer.writeBool32(true);
    for (const val of piece.transform) {
      writer.writeF32(val);
    }
  } else {
    writer.writeBool32(false);
  }

  writer.writeU32(piece.expansion_limit_value);
  writer.writeU32(piece.reduction_limit_value);
  writePieceRestrictions(piece.restriction_flags, writer);

  // Label: always 4 bytes
  writer.writeU32(4);
  if (piece.label === "") {
    writer.writeU32(0);
  } else {
    writer.writeU8(1);
    const labelBytes = new TextEncoder().encode(piece.label.slice(0, 3));
    const padded = new Uint8Array(3);
    padded.set(labelBytes);
    writer.writeBytes(padded);
  }

  // Paths: count, then each length-prefixed
  const pathBuffers: Uint8Array[] = [];
  for (const path of piece.paths) {
    const pathWriter = new BufferWriter();
    writePath(path, pathWriter);
    pathBuffers.push(pathWriter.toBytes());
  }

  writer.writeU32(pathBuffers.length);
  for (const pathData of pathBuffers) {
    writer.writeU32(pathData.length);
    writer.writeBytes(pathData);
  }
}
