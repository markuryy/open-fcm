import { FcmError } from "./error.js";

export class BufferReader {
  private view: DataView;
  private offset: number = 0;

  constructor(data: Uint8Array) {
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  }

  get position(): number {
    return this.offset;
  }

  get remaining(): number {
    return this.view.byteLength - this.offset;
  }

  skip(n: number): void {
    this.offset += n;
  }

  readU8(): number {
    const value = this.view.getUint8(this.offset);
    this.offset += 1;
    return value;
  }

  readU16(): number {
    const value = this.view.getUint16(this.offset, true);
    this.offset += 2;
    return value;
  }

  readU32(): number {
    const value = this.view.getUint32(this.offset, true);
    this.offset += 4;
    return value;
  }

  readI32(): number {
    const value = this.view.getInt32(this.offset, true);
    this.offset += 4;
    return value;
  }

  readF32(): number {
    const value = this.view.getFloat32(this.offset, true);
    this.offset += 4;
    return value;
  }

  readBytes(n: number): Uint8Array {
    const bytes = new Uint8Array(this.view.buffer, this.view.byteOffset + this.offset, n);
    this.offset += n;
    return bytes;
  }

  readBool32(): boolean {
    return this.readU32() !== 0;
  }

  readUtf8Fixed(length: number): string {
    const bytes = this.readBytes(length);
    const nullIndex = bytes.indexOf(0);
    const slice = nullIndex >= 0 ? bytes.subarray(0, nullIndex) : bytes;
    return new TextDecoder().decode(slice);
  }

  readUtf16LengthPrefixed(): string {
    const length = this.readU8();
    const codeUnits: number[] = [];
    for (let i = 0; i < length; i++) {
      codeUnits.push(this.readU16());
    }
    return String.fromCharCode(...codeUnits);
  }

  readUtf8(length: number): string {
    const bytes = this.readBytes(length);
    return new TextDecoder().decode(bytes);
  }

  peekUtf8(length: number): string {
    const bytes = new Uint8Array(this.view.buffer, this.view.byteOffset + this.offset, length);
    return new TextDecoder().decode(bytes);
  }

  slice(length: number): BufferReader {
    const bytes = this.readBytes(length);
    return new BufferReader(bytes);
  }

  sliceFromOffsets(offsets: number[], totalLength: number): BufferReader[] {
    const data = this.readBytes(totalLength);
    return offsets.map((offset) => {
      const slice = data.subarray(offset, totalLength);
      return new BufferReader(slice);
    });
  }
}
