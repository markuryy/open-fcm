import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";
import { PathToolFlags, readPathTool, writePathTool } from "./path-tool.js";
import { PathShape, readPathShape, writePathShape } from "./path-shape.js";
import { Point, readPoint, writePoint } from "./point.js";

const NO_RHINESTONE_DIAMETER = 0x3f000000;

export interface Path {
  tool: PathToolFlags;
  shape: PathShape | null;
  rhinestone_diameter: number | null;
  rhinestones: Point[];
}

export function readPath(reader: BufferReader): Path {
  const tool = readPathTool(reader);
  const outlineCount = reader.readU32();
  const rhinestoneCount = reader.readU32();
  const diameterRaw = reader.readU32();
  const rhinestone_diameter = diameterRaw === NO_RHINESTONE_DIAMETER ? null : diameterRaw;

  const shape = readPathShape(reader, outlineCount);

  const rhinestones: Point[] = [];
  for (let i = 0; i < rhinestoneCount; i++) {
    rhinestones.push(readPoint(reader));
  }

  return { tool, shape, rhinestone_diameter, rhinestones };
}

export function writePath(path: Path, writer: BufferWriter): void {
  writePathTool(path.tool, writer);
  writer.writeU32(path.shape?.outlines.length ?? 0);
  writer.writeU32(path.rhinestones.length);
  writer.writeU32(path.rhinestone_diameter ?? NO_RHINESTONE_DIAMETER);

  if (path.shape) {
    writePathShape(path.shape, writer);
  }

  for (const rhinestone of path.rhinestones) {
    writePoint(rhinestone, writer);
  }
}
