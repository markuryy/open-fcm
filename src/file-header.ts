import { BufferReader } from "./buffer-reader.js";
import { BufferWriter } from "./buffer-writer.js";
import { FileVariant, readFileVariant, writeFileVariant } from "./file-variant.js";
import { Generator, readGenerator, writeGenerator } from "./generator.js";

export interface FileHeader {
  variant: FileVariant;
  version: string;
  content_id: number;
  short_name: string;
  long_name: string;
  author_name: string;
  copyright: string;
  thumbnail_block_size_width: number;
  thumbnail_block_size_height: number;
  thumbnail: Uint8Array;
  generator: Generator;
  print_to_cut: boolean | null;
}

export function readFileHeader(reader: BufferReader): FileHeader {
  // Static header
  const variant = readFileVariant(reader);
  const version = reader.readUtf8(4);
  const content_id = reader.readU32();

  // Dynamic header (length-prefixed)
  const dynamicLength = reader.readU32();
  const dynamicReader = reader.slice(dynamicLength);

  const short_name = dynamicReader.readUtf8Fixed(8);
  const long_name = dynamicReader.readUtf16LengthPrefixed();
  const author_name = dynamicReader.readUtf16LengthPrefixed();
  const copyright = dynamicReader.readUtf16LengthPrefixed();

  const thumbnail_block_size_width = dynamicReader.readU8();
  const thumbnail_block_size_height = dynamicReader.readU8();
  const thumbnailLength = dynamicReader.readU32();
  const thumbnail = dynamicReader.readBytes(thumbnailLength);

  const generator = readGenerator(dynamicReader);

  // Optional print_to_cut flag (only present if there's remaining data)
  const print_to_cut = dynamicReader.remaining >= 4 ? dynamicReader.readBool32() : null;

  return {
    variant,
    version,
    content_id,
    short_name,
    long_name,
    author_name,
    copyright,
    thumbnail_block_size_width,
    thumbnail_block_size_height,
    thumbnail,
    generator,
    print_to_cut,
  };
}

export function writeFileHeader(header: FileHeader, writer: BufferWriter): void {
  // Static header
  writeFileVariant(header.variant, writer);
  writer.writeUtf8Fixed(header.version, 4);
  writer.writeU32(header.content_id);

  // Build dynamic header
  const dynamicWriter = new BufferWriter();

  dynamicWriter.writeUtf8Fixed(header.short_name, 8);
  dynamicWriter.writeUtf16LengthPrefixed(header.long_name);
  dynamicWriter.writeUtf16LengthPrefixed(header.author_name);
  dynamicWriter.writeUtf16LengthPrefixed(header.copyright);

  dynamicWriter.writeU8(header.thumbnail_block_size_width);
  dynamicWriter.writeU8(header.thumbnail_block_size_height);
  dynamicWriter.writeU32(header.thumbnail.length);
  dynamicWriter.writeBytes(header.thumbnail);

  writeGenerator(header.generator, dynamicWriter);

  if (header.print_to_cut !== null) {
    dynamicWriter.writeBool32(header.print_to_cut);
  }

  // Write dynamic header with length prefix
  const dynamicData = dynamicWriter.toBytes();
  writer.writeU32(dynamicData.length);
  writer.writeBytes(dynamicData);
}
