import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";

export type Generator =
  | { type: "App"; version: number }
  | { type: "Web"; version: number }
  | { type: "Device"; deviceId: number; version: number };

export function readGenerator(reader: BufferReader): Generator {
  const tag = reader.peekUtf8(4);

  if (tag === "1APP") {
    reader.skip(4);
    return { type: "App", version: reader.readU32() };
  }

  if (tag === "1WEB") {
    reader.skip(4);
    return { type: "Web", version: reader.readU32() };
  }

  // Device: two u32s (no tag prefix)
  const deviceId = reader.readU32();
  const version = reader.readU32();
  return { type: "Device", deviceId, version };
}

export function writeGenerator(generator: Generator, writer: BufferWriter): void {
  switch (generator.type) {
    case "App":
      writer.writeUtf8("1APP");
      writer.writeU32(generator.version);
      break;
    case "Web":
      writer.writeUtf8("1WEB");
      writer.writeU32(generator.version);
      break;
    case "Device":
      writer.writeU32(generator.deviceId);
      writer.writeU32(generator.version);
      break;
  }
}
