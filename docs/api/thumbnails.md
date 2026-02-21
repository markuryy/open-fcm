# Thumbnail Generation

FCM files contain an 88×88 pixel monochrome BMP thumbnail. The machine displays this when browsing files.

**Important:** Invalid thumbnails can cause the machine to reboot when browsing external media (USB). On the SDX125 at least, accessing the USB menu with a malformed thumbnail FCM triggers a reboot. The machine recovers if you avoid that menu, but it's disruptive. Always use valid thumbnail data.

## Basic Usage

```typescript
import { generateThumbnail, generateBlankThumbnail } from "open-fcm";

// Generate thumbnail from paths
const thumbnail = generateThumbnail(paths);

// Or just a blank white thumbnail
const blank = generateBlankThumbnail();
```

## `generateThumbnail(paths: Path[]): Uint8Array`

Renders the paths as black lines on a white background. Paths are automatically scaled to fit within the thumbnail with a small margin.

```typescript
const paths = [
  {
    tool: PathTool.TOOL_CUT,
    shape: {
      start: { x: 0, y: 0 },
      outlines: [{
        type: "Line",
        segments: [
          { end: { x: 1000, y: 0 } },
          { end: { x: 1000, y: 1000 } },
          { end: { x: 0, y: 1000 } },
          { end: { x: 0, y: 0 } },
        ],
      }],
    },
    rhinestone_diameter: null,
    rhinestones: [],
  },
];

const thumbnail = generateThumbnail(paths);
// Returns 1118-byte Uint8Array containing valid BMP
```

## `generateBlankThumbnail(): Uint8Array`

Returns a valid 88×88 white BMP. Use this when you don't need a preview or when paths aren't available yet.

```typescript
const thumbnail = generateBlankThumbnail();
```

## `generateThumbnailWithBounds(bounds: Bounds, paths: Path[]): Uint8Array`

Use when you already know the bounding box (e.g., after centering paths):

```typescript
import { generateThumbnailWithBounds, Bounds } from "open-fcm";

const bounds: Bounds = {
  minX: 0,
  minY: 0,
  maxX: 5000,
  maxY: 5000,
};

const thumbnail = generateThumbnailWithBounds(bounds, paths);
```

## `calculateBounds(paths: Path[]): Bounds | null`

Helper to compute the bounding box of paths:

```typescript
import { calculateBounds } from "open-fcm";

const bounds = calculateBounds(paths);
if (bounds) {
  console.log(`Size: ${bounds.maxX - bounds.minX} x ${bounds.maxY - bounds.minY}`);
}
```

## Technical Details

The thumbnail format is:
- 88×88 pixels
- 1-bit monochrome (black and white)
- BMP format with BITMAPINFOHEADER
- Bottom-up row order (standard BMP)
- 12 bytes per row (88 bits padded to 4-byte boundary)
- Total size: 62 bytes header + 1056 bytes pixel data = **1118 bytes**

```typescript
import {
  THUMBNAIL_SIZE,        // 88
  THUMBNAIL_ROW_BYTES,   // 12
  THUMBNAIL_PIXEL_BYTES, // 1056
  THUMBNAIL_TOTAL_BYTES, // 1118
} from "open-fcm";
```

## Rendering Notes

- Paths are scaled to fit within an 80×80 area (4px margin)
- Line segments are rendered using Bresenham's algorithm
- Bezier curves are approximated by drawing lines to endpoints (not full curve rendering)
- Empty paths result in a blank white thumbnail

## See Also

- [Parsing API](./parsing.md) — FileHeader includes thumbnail field
- [File Format](../format.md) — Where thumbnails fit in the file structure
