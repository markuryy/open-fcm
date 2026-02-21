# Registration Marks

Registration marks enable print-and-cut workflows. You print artwork with marks, then the machine scans the marks to align cuts precisely with the printed design.

## How It Works

1. Generate a print file (PDF/SVG) with artwork + registration marks
2. Print on your printer
3. Place printed sheet on the cutting mat
4. Load the FCM file — machine scans for marks
5. Machine cuts aligned to the printed artwork

## Mark Design

Brother ScanNCut uses a bullseye pattern:
- White background rectangle (16mm × 18mm)
- Outer ring (5mm radius, 1mm stroke)
- Inner ring (3mm radius, 1mm stroke)
- Center dot (1mm radius)
- Horizontal bar across the top

Four marks are placed at the corners of the printable area.

## Generating Marks for Printing

```typescript
import { generateRegistrationMarksSvg, PageSizes } from "open-fcm";

// Generate SVG with all 4 marks for US Letter
const svg = generateRegistrationMarksSvg(PageSizes.LETTER);
// Returns complete SVG document as string
```

### Page Sizes

```typescript
import { PageSizes } from "open-fcm";

PageSizes.LETTER     // 215.9mm × 279.4mm (8.5" × 11")
PageSizes.A4         // 210mm × 297mm
PageSizes.SQUARE_12  // 304.8mm × 304.8mm (12" × 12")
PageSizes.LONG_12X24 // 304.8mm × 609.6mm (12" × 24")
```

Or define your own:

```typescript
const customPage = { width_mm: 127.0, height_mm: 177.8 };  // 5" × 7"
```

## Mark Positions

```typescript
import { calculateMarkPositions, PageSizes } from "open-fcm";

const positions = calculateMarkPositions(PageSizes.LETTER);
// Returns [topLeft, topRight, bottomRight, bottomLeft]
// Each: { x_mm: number, y_mm: number }
```

Standard insets from page edges:
- X inset: 12.0mm from left/right
- Y inset: 13.98mm from top/bottom

## FCM Alignment Data

For the FCM file, convert mark positions to FCM units:

```typescript
import { getFcmAlignmentMarks, PageSizes } from "open-fcm";

const marks = getFcmAlignmentMarks(PageSizes.LETTER);
// Returns Point[] — 4 marks in FCM units (hundredths of mm)
```

Use in `CutData.alignment`:

```typescript
const cutData = {
  file_type: "PrintAndCut",
  mat_id: 0,
  cut_width: 21590,   // Letter width in FCM units
  cut_height: 27940,
  seam_allowance_width: 0,
  alignment: {
    needed: true,     // Machine will scan for marks
    marks: getFcmAlignmentMarks(PageSizes.LETTER),
  },
};
```

## Individual Mark SVG

For custom layouts, generate marks individually:

```typescript
import { generateMarkSvg, markToSvgCoords, calculateMarkPositions } from "open-fcm";

const positions = calculateMarkPositions(myPage);
const dpi = 72;

for (let i = 0; i < positions.length; i++) {
  const { x, y } = markToSvgCoords(positions[i], dpi);
  const markSvg = generateMarkSvg(x, y, `mark-${i}`);
  // Insert into your SVG document
}
```

## Standalone Mark

```typescript
import { generateSingleMarkSvg } from "open-fcm";

const markSvg = generateSingleMarkSvg();
// Complete SVG document with one centered mark
```

## Coordinate Conversions

```typescript
import { markToFcmPoint, markToSvgCoords, pageToFcmUnits } from "open-fcm";

// Mark position (mm) → FCM Point (hundredths of mm)
const fcmPoint = markToFcmPoint({ x_mm: 12.0, y_mm: 13.98 });
// { x: 1200, y: 1398 }

// Mark position (mm) → SVG coordinates (at given DPI)
const svgCoords = markToSvgCoords({ x_mm: 12.0, y_mm: 13.98 }, 72);
// { x: 34.01, y: 39.59 }

// Page size (mm) → FCM units
const fcmSize = pageToFcmUnits(PageSizes.LETTER);
// { width: 21590, height: 27940 }
```

## Dimensions Reference

```typescript
import { dimensions } from "open-fcm";

dimensions.BG_WIDTH_MM          // 16.0 — White background width
dimensions.BG_HEIGHT_MM         // 18.0 — White background height
dimensions.CENTER_DOT_RADIUS_MM // 0.99 — Center dot
dimensions.INNER_RING_OUTER_MM  // 3.0
dimensions.INNER_RING_INNER_MM  // 2.0
dimensions.OUTER_RING_OUTER_MM  // 5.0
dimensions.OUTER_RING_INNER_MM  // 4.0
dimensions.BAR_WIDTH_MM         // 10.0 — Horizontal bar
dimensions.BAR_HEIGHT_MM        // 1.0
dimensions.X_INSET_MM           // 12.0 — Distance from page edge
dimensions.Y_INSET_MM           // 13.98
```

## See Also

- [Print-and-Cut Guide](../guides/print-and-cut.md) — End-to-end workflow
- [File Format](../format.md) — AlignmentData structure
