# SVG Path Parsing

Convert SVG path `d` attributes into FCM outlines.

## Basic Usage

```typescript
import { SvgPathParser } from "open-fcm";

const parser = new SvgPathParser({ dpi: 72 });
const shapes = parser.parse("M 0,0 L 100,0 L 100,100 L 0,100 Z");

// shapes is PathShape[] — ready to use in FCM paths
```

## `SvgPathParser`

### Constructor

```typescript
new SvgPathParser(config?: Partial<SvgConfig>)
```

### `SvgConfig`

```typescript
interface SvgConfig {
  dpi: number;        // DPI of the SVG (default: 96)
  scale: number;      // Scale factor (default: 1.0)
  offsetXMm: number;  // X offset in mm (default: 0)
  offsetYMm: number;  // Y offset in mm (default: 0)
}
```

**DPI matters.** SVG coordinates are in "user units" which map to physical dimensions via DPI:
- Web browsers: 96 DPI
- Adobe Illustrator: 72 DPI
- Inkscape: 96 DPI

If your SVG comes from Illustrator, use `dpi: 72`. If cuts are the wrong size, DPI is probably wrong.

### `parse(d: string): PathShape[]`

Parses an SVG path `d` attribute and returns FCM-compatible shapes.

```typescript
const shapes = parser.parse("M 10,10 L 50,10 L 50,50 L 10,50 Z");
```

Returns an array because a single `d` string can contain multiple subpaths (separated by `M` commands).

## Supported Commands

All SVG path commands are supported:

| Command | Name | Description |
|---------|------|-------------|
| `M` / `m` | MoveTo | Start a new subpath |
| `L` / `l` | LineTo | Straight line |
| `H` / `h` | Horizontal | Horizontal line |
| `V` / `v` | Vertical | Vertical line |
| `C` / `c` | Cubic Bezier | Cubic bezier curve |
| `S` / `s` | Smooth Cubic | Smooth cubic bezier |
| `Q` / `q` | Quadratic Bezier | Quadratic bezier (converted to cubic) |
| `T` / `t` | Smooth Quadratic | Smooth quadratic bezier |
| `A` / `a` | Arc | Elliptical arc (approximated with beziers) |
| `Z` / `z` | ClosePath | Close the current subpath |

Lowercase commands use relative coordinates; uppercase use absolute.

## Coordinate Conversion

SVG coordinates are converted to FCM units (hundredths of mm):

```typescript
// SVG: 72 DPI, value of 72 = 1 inch = 25.4mm = 2540 FCM units
const parser = new SvgPathParser({ dpi: 72 });
const point = parser.pointToFcm(72, 72);
// { x: 2540, y: 2540 }
```

With offset:
```typescript
const parser = new SvgPathParser({
  dpi: 72,
  offsetXMm: 10,  // Add 10mm to all X coordinates
  offsetYMm: 20,
});
```

## Building FCM Paths

```typescript
import { SvgPathParser, PathTool, Path } from "open-fcm";

const parser = new SvgPathParser({ dpi: 72 });
const shapes = parser.parse(svgPathD);

const paths: Path[] = shapes.map(shape => ({
  tool: PathTool.TOOL_CUT,
  shape,
  rhinestone_diameter: null,
  rhinestones: [],
}));
```

## Handling Multiple Paths

If your SVG has multiple `<path>` elements, parse each separately:

```typescript
const pathElements = svgDoc.querySelectorAll("path");
const allShapes = [];

for (const el of pathElements) {
  const d = el.getAttribute("d");
  if (d) {
    allShapes.push(...parser.parse(d));
  }
}
```

## Errors

```typescript
import { SvgParseError } from "open-fcm";

try {
  parser.parse("M 0,0 X 100,100");  // Invalid command 'X'
} catch (e) {
  if (e instanceof SvgParseError) {
    console.error(e.message);    // "SVG parse error at 6: Unknown command: X"
    console.error(e.position);   // 6
  }
}
```

## Arc Approximation

SVG arcs (`A` command) are converted to cubic bezier curves since FCM only supports lines and cubic beziers. Large arcs are split into multiple bezier segments for accuracy.

## Example: Full Workflow

```typescript
import {
  SvgPathParser,
  PathTool,
  writeFcmFile,
  generateThumbnail,
} from "open-fcm";

// Parse SVG path
const parser = new SvgPathParser({ dpi: 72, offsetXMm: 50, offsetYMm: 50 });
const shapes = parser.parse("M 0,0 C 50,0 100,50 100,100 L 0,100 Z");

// Build paths
const paths = shapes.map(shape => ({
  tool: PathTool.TOOL_CUT,
  shape,
  rhinestone_diameter: null,
  rhinestones: [],
}));

// Create FCM file
const fcm = {
  file_header: {
    variant: "FCM",
    version: "0100",
    // ... other header fields
    thumbnail: generateThumbnail(paths),
  },
  cut_data: {
    file_type: "Cut",
    // ... other cut data fields
  },
  piece_table: {
    pieces: [{
      id: 0,
      piece: {
        // ... piece fields
        paths,
      },
    }],
  },
};

const bytes = writeFcmFile(fcm);
```

## See Also

- [File Format](../format.md) — Understanding paths and outlines
- [Print-and-Cut Guide](../guides/print-and-cut.md) — Positioning paths with offsets
