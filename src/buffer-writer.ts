export class BufferWriter {
  private chunks: Uint8Array[] = [];
  private length: number = 0;

  get size(): number {
    return this.length;
  }

  writeU8(value: number): void {
    const buf = new Uint8Array(1);
    buf[0] = value & 0xff;
    this.chunks.push(buf);
    this.length += 1;
  }

  writeU16(value: number): void {
    const buf = new Uint8Array(2);
    new DataView(buf.buffer).setUint16(0, value, true);
    this.chunks.push(buf);
    this.length += 2;
  }

  writeU32(value: number): void {
    const buf = new Uint8Array(4);
    new DataView(buf.buffer).setUint32(0, value, true);
    this.chunks.push(buf);
    this.length += 4;
  }

  writeI32(value: number): void {
    const buf = new Uint8Array(4);
    new DataView(buf.buffer).setInt32(0, value, true);
    this.chunks.push(buf);
    this.length += 4;
  }

  writeF32(value: number): void {
    const buf = new Uint8Array(4);
    new DataView(buf.buffer).setFloat32(0, value, true);
    this.chunks.push(buf);
    this.length += 4;
  }

  writeBytes(data: Uint8Array): void {
    this.chunks.push(data);
    this.length += data.length;
  }

  writeBool32(value: boolean): void {
    this.writeU32(value ? 1 : 0);
  }

  writeUtf8(str: string): void {
    const encoded = new TextEncoder().encode(str);
    this.chunks.push(encoded);
    this.length += encoded.length;
  }

  writeUtf8Fixed(str: string, length: number): void {
    const encoded = new TextEncoder().encode(str);
    const buf = new Uint8Array(length);
    buf.set(encoded.subarray(0, length));
    this.chunks.push(buf);
    this.length += length;
  }

  writeUtf16LengthPrefixed(str: string): void {
    const truncated = str.slice(0, 255);
    this.writeU8(truncated.length);
    for (let i = 0; i < truncated.length; i++) {
      this.writeU16(truncated.charCodeAt(i));
    }
  }

  toBytes(): Uint8Array {
    const result = new Uint8Array(this.length);
    let offset = 0;
    for (const chunk of this.chunks) {
      result.set(chunk, offset);
      offset += chunk.length;
    }
    return result;
  }
}
