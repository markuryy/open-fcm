# Print-and-Cut Guide

This guide walks through creating print-and-cut files: a PDF for printing and an FCM for cutting.

## Overview

Print-and-cut lets you print full-color artwork, then cut around it precisely. The workflow:

1. Create artwork with a cut path (outline)
2. Generate a print file with artwork + registration marks
3. Generate an FCM with the cut path + mark positions
4. Print → Place on mat → Load FCM → Machine scans marks → Cuts

## Example: Sticker from SVG

Let's create a sticker sheet from an SVG file.

### 1. Parse the SVG

Extract the cut path (usually the outermost path):

```typescript
import { readFileSync } from "fs";
import { SvgPathParser } from "open-fcm";

const svg = readFileSync("sticker.svg", "utf-8");

// Extract first path's d attribute
const match = svg.match(/<path[^>]*\bd="([^"]+)"/);
const pathD = match[1];
```

### 2. Calculate Layout

Determine scaling and positioning:

```typescript
const PAGE = { width_mm: 127.0, height_mm: 177.8 }; // 5" × 7"
const MM_TO_PT = 72.0 / 25.4;
const MARGIN_MM = 25.0; // Space for registration marks

// Parse SVG viewBox
const vbMatch = svg.match(/viewBox="([^"]+)"/);
const [, , vbWidth, vbHeight] = vbMatch[1].split(/[\s,]+/).map(Number);

// Scale to fit within printable area
const availableWidth = PAGE.width_mm - MARGIN_MM * 2;
const availableHeight = PAGE.height_mm - MARGIN_MM * 2;
const scale = Math.min(
  (availableWidth * MM_TO_PT) / vbWidth,
  (availableHeight * MM_TO_PT) / vbHeight
);

// Center on page
const artworkWidth = vbWidth * scale;
const artworkHeight = vbHeight * scale;
const offsetXPt = ((PAGE.width_mm * MM_TO_PT) - artworkWidth) / 2;
const offsetYPt = ((PAGE.height_mm * MM_TO_PT) - artworkHeight) / 2;
const offsetXMm = offsetXPt / MM_TO_PT;
const offsetYMm = offsetYPt / MM_TO_PT;
```

### 3. Generate Print File

Combine artwork with registration marks:

```typescript
import { calculateMarkPositions, markToSvgCoords, generateMarkSvg } from "open-fcm";

// Generate marks for our page size
const marks = calculateMarkPositions(PAGE);
const marksSvg = marks.map((pos, i) => {
  const { x, y } = markToSvgCoords(pos, 72);
  return generateMarkSvg(x, y, `R${i + 1}`);
}).join("\n");

// Build composite SVG
const printSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"
     width="${PAGE.width_mm}mm" height="${PAGE.height_mm}mm"
     viewBox="0 0 ${PAGE.width_mm * MM_TO_PT} ${PAGE.height_mm * MM_TO_PT}">

  <g id="artwork" transform="translate(${offsetXPt}, ${offsetYPt}) scale(${scale})">
    <!-- Original SVG content here -->
  </g>

  <g id="registration_marks">
    ${marksSvg}
  </g>
</svg>`;
```

Convert to PDF using `rsvg-convert` or similar:

```bash
rsvg-convert -f pdf -o sticker_print.pdf sticker_print.svg
```

### 4. Generate FCM

Parse the cut path with matching offset:

```typescript
import {
  SvgPathParser,
  PathTool,
  generateThumbnail,
  calculateBounds,
  writeFcmFile,
} from "open-fcm";

// Parse with same scaling/offset as print
const parser = new SvgPathParser({
  dpi: 72 / scale,  // Adjust DPI to account for scaling
  offsetXMm,
  offsetYMm,
});

const shapes = parser.parse(pathD);

// Build path
const paths = shapes.map(shape => ({
  tool: PathTool.TOOL_CUT,
  shape,
  rhinestone_diameter: null,
  rhinestones: [],
}));
```

### 5. Center the Piece

FCM pieces store paths relative to their center, with a transform positioning them on the page:

```typescript
const bounds = calculateBounds(paths);
const centerX = (bounds.minX + bounds.maxX) / 2;
const centerY = (bounds.minY + bounds.maxY) / 2;

// Generate thumbnail before recentering
const thumbnail = generateThumbnail(paths);

// Recenter paths to piece origin
const centeredPaths = paths.map(path => ({
  ...path,
  shape: path.shape ? {
    start: {
      x: path.shape.start.x - centerX,
      y: path.shape.start.y - centerY,
    },
    outlines: path.shape.outlines.map(outline => {
      if (outline.type === "Line") {
        return {
          type: "Line",
          segments: outline.segments.map(s => ({
            end: { x: s.end.x - centerX, y: s.end.y - centerY },
          })),
        };
      } else {
        return {
          type: "Bezier",
          segments: outline.segments.map(s => ({
            control1: { x: s.control1.x - centerX, y: s.control1.y - centerY },
            control2: { x: s.control2.x - centerX, y: s.control2.y - centerY },
            end: { x: s.end.x - centerX, y: s.end.y - centerY },
          })),
        };
      }
    }),
  } : null,
}));
```

### 6. Build FCM File

```typescript
// Page in FCM units
const pageWidth = Math.round(PAGE.width_mm * 100);
const pageHeight = Math.round(PAGE.height_mm * 100);

// Registration marks for this page size
const fcmMarks = [
  { x: 1200, y: 1398 },                                    // Top-left
  { x: pageWidth - 1200, y: 1398 },                        // Top-right
  { x: pageWidth - 1200, y: pageHeight - 1398 },           // Bottom-right
  { x: 1200, y: pageHeight - 1398 },                       // Bottom-left
];

const fcm = {
  file_header: {
    variant: "VCM",           // VCM for print-and-cut
    version: "0100",
    content_id: 400000002,
    short_name: "",
    long_name: " ",
    author_name: " ",
    copyright: "",
    thumbnail_block_size_width: 3,
    thumbnail_block_size_height: 3,
    thumbnail,
    generator: { type: "App", version: 1 },
    print_to_cut: true,
  },
  cut_data: {
    file_type: "PrintAndCut",
    mat_id: 0,
    cut_width: pageWidth,
    cut_height: pageHeight,
    seam_allowance_width: 0,
    alignment: {
      needed: true,
      marks: fcmMarks,
    },
  },
  piece_table: {
    pieces: [{
      id: 0,
      piece: {
        width: bounds.maxX - bounds.minX,
        height: bounds.maxY - bounds.minY,
        transform: [1, 0, 0, 1, centerX, centerY],
        expansion_limit_value: 0,
        reduction_limit_value: 0,
        restriction_flags: 0,
        label: "",
        paths: centeredPaths,
      },
    }],
  },
};

const bytes = writeFcmFile(fcm);
writeFileSync("sticker.fcm", bytes);
```

## Key Points

**Alignment is critical.** The cut path in the FCM must be positioned exactly where the artwork appears in the print file. Both use the same offset calculations.

**Use VCM variant** for print-and-cut files. Set `file_header.variant = "VCM"` and `file_header.print_to_cut = true`.

**Set alignment.needed = true** so the machine knows to scan for marks.

**Piece transform** positions the piece center on the page. Path coordinates are relative to this center.

**Generate thumbnails** before recentering paths, or use `generateThumbnailWithBounds` with the original bounds.

## Loading FCM Files

**Use USB, not Canvas Workspace.** If you import a print-and-cut FCM into Canvas Workspace and send it to the machine over the internet, the alignment data gets stripped. The machine won't scan for registration marks.

For print-and-cut to work, load the FCM directly from USB.

## Common Issues

**Cut is offset from print:** Check that `offsetXMm`/`offsetYMm` match between print and FCM generation.

**Machine doesn't see cut data:** Make sure `PathTool.TOOL_CUT` (0x0002) is set, not `PATH_OPEN` (0x0001).

**Machine can't find marks:** Ensure marks are printed clearly and the page is positioned correctly on the mat.

**Wrong scale:** Check DPI settings. Illustrator uses 72 DPI, browsers use 96 DPI.

## See Also

- [Registration Marks API](../api/registration-marks.md) — Mark generation functions
- [SVG Paths API](../api/svg-paths.md) — Path parsing details
- `scripts/make-sticker-sheet.ts` — Complete working example
