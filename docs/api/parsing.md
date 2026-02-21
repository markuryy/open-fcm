# Parsing API

Core functions for reading and writing FCM files.

## Reading Files

```typescript
import { readFcmFile } from "open-fcm";

const bytes = new Uint8Array(buffer);
const fcm = readFcmFile(bytes);
```

### `readFcmFile(data: Uint8Array): FcmFile`

Parses raw bytes into an `FcmFile` object. Throws `FcmError` on invalid data.

The library doesn't handle file I/O — you provide the bytes however you get them:

```typescript
// Node.js
import { readFileSync } from "fs";
const fcm = readFcmFile(new Uint8Array(readFileSync("design.fcm")));

// Browser (fetch)
const response = await fetch("design.fcm");
const fcm = readFcmFile(new Uint8Array(await response.arrayBuffer()));

// Browser (file input)
const file = input.files[0];
const fcm = readFcmFile(new Uint8Array(await file.arrayBuffer()));
```

## Writing Files

```typescript
import { writeFcmFile } from "open-fcm";

const bytes = writeFcmFile(fcm);
```

### `writeFcmFile(file: FcmFile): Uint8Array`

Encodes an `FcmFile` object back to bytes. The output is byte-for-byte identical to the input if the data hasn't been modified (round-trip safe).

```typescript
// Node.js
import { writeFileSync } from "fs";
writeFileSync("output.fcm", writeFcmFile(fcm));

// Browser (download)
const blob = new Blob([writeFcmFile(fcm)], { type: "application/octet-stream" });
const url = URL.createObjectURL(blob);
```

## Types

### `FcmFile`

Top-level file structure:

```typescript
interface FcmFile {
  file_header: FileHeader;
  cut_data: CutData;
  piece_table: PieceTable;
}
```

### `FileHeader`

```typescript
interface FileHeader {
  variant: "FCM" | "VCM";
  version: string;              // Usually "0100"
  content_id: number;
  short_name: string;           // Max 8 characters
  long_name: string;
  author_name: string;
  copyright: string;
  thumbnail_block_size_width: number;   // Usually 3
  thumbnail_block_size_height: number;  // Usually 3
  thumbnail: Uint8Array;        // 1118-byte BMP
  generator: Generator;
  print_to_cut: boolean | null;
}

type Generator =
  | { type: "App"; version: number }
  | { type: "Web"; version: number }
  | { type: "Device"; version: number };
```

### `CutData`

```typescript
interface CutData {
  file_type: "Cut" | "PrintAndCut";
  mat_id: number;
  cut_width: number;            // FCM units (hundredths of mm)
  cut_height: number;
  seam_allowance_width: number;
  alignment: AlignmentData | null;
}

interface AlignmentData {
  needed: boolean;
  marks: Point[];               // 4 registration mark positions
}
```

### `PieceTable`

```typescript
interface PieceTable {
  pieces: Array<{ id: number; piece: Piece }>;
}
```

### `Piece`

```typescript
interface Piece {
  width: number;
  height: number;
  transform: Transform | null;
  expansion_limit_value: number;
  reduction_limit_value: number;
  restriction_flags: PieceRestrictionsFlags;
  label: string;                // Max 3 characters
  paths: Path[];
}

type Transform = [number, number, number, number, number, number];
// [a, b, c, d, tx, ty] — 2D affine transform matrix
```

### `Path`

```typescript
interface Path {
  tool: PathToolFlags;
  shape: PathShape | null;
  rhinestone_diameter: number | null;
  rhinestones: Point[];
}

interface PathShape {
  start: Point;
  outlines: Outline[];
}
```

### `Outline`

```typescript
type Outline =
  | { type: "Line"; segments: SegmentLine[] }
  | { type: "Bezier"; segments: SegmentBezier[] };

interface SegmentLine {
  end: Point;
}

interface SegmentBezier {
  control1: Point;
  control2: Point;
  end: Point;
}
```

### `Point`

```typescript
interface Point {
  x: number;  // FCM units (hundredths of mm)
  y: number;
}
```

## Constants

### `PathTool`

Tool operation flags:

```typescript
import { PathTool } from "open-fcm";

PathTool.PATH_OPEN        // 0x0001
PathTool.TOOL_CUT         // 0x0002
PathTool.TOOL_DRAW        // 0x0004
PathTool.SEAM_ALLOWANCE   // 0x0008
PathTool.TOOL_RHINESTONE  // 0x0010
PathTool.FILL             // 0x0020
PathTool.AUTO_ALIGN       // 0x0040
PathTool.TOOL_DRAW_ONLY   // 0x1000
PathTool.TOOL_EMBOSS      // 0x2000
PathTool.TOOL_FOIL        // 0x4000
PathTool.TOOL_PERFORATING // 0x8000
```

Combine with bitwise OR:

```typescript
const tool = PathTool.TOOL_CUT | PathTool.TOOL_DRAW;
```

### `PieceRestrictions`

Flags controlling what transformations are allowed:

```typescript
import { PieceRestrictions } from "open-fcm";

PieceRestrictions.NO_HORIZONTAL_FLIP  // 0x01
PieceRestrictions.NO_VERTICAL_FLIP    // 0x02
PieceRestrictions.NO_ROTATE           // 0x04
PieceRestrictions.UNKNOWN_08          // 0x08
PieceRestrictions.NO_ENLARGE          // 0x10
PieceRestrictions.NO_REDUCE           // 0x20
```

## Error Handling

```typescript
import { FcmError, readFcmFile } from "open-fcm";

try {
  const fcm = readFcmFile(data);
} catch (e) {
  if (e instanceof FcmError) {
    console.error("Invalid FCM file:", e.message);
  }
  throw e;
}
```

## See Also

- [File Format](../format.md) — Understanding FCM structure
- [SVG Paths](./svg-paths.md) — Converting SVG to FCM paths
- [Thumbnails](./thumbnails.md) — Generating valid thumbnails
