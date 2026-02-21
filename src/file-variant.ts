import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";

export type FileVariant = "FCM" | "VCM";

export function readFileVariant(reader: BufferReader): FileVariant {
  const tag = reader.readUtf8(4);
  if (tag === "#FCM") return "FCM";
  if (tag === "#VCM") return "VCM";
  throw new Error(`Unknown file variant: ${tag}`);
}

export function writeFileVariant(variant: FileVariant, writer: BufferWriter): void {
  writer.writeUtf8(`#${variant}`);
}
