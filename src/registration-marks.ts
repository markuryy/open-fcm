/**
 * Registration Mark Generation for Brother ScanNCut Print-and-Cut
 *
 * This module provides utilities for generating registration marks
 * both as SVG (for printing) and as FCM alignment data (for cutting).
 *
 * Registration Mark Design:
 * Brother ScanNCut uses a bullseye pattern with a horizontal bar:
 * - White background (16mm × 18mm)
 * - Outer ring (r=5mm, stroke=1mm)
 * - Inner ring (r=3mm, stroke=1mm)
 * - Center dot (r=1mm)
 * - Horizontal bar (10mm × 1mm)
 *
 * Layout Rules:
 * - 4 marks positioned at corners of the printable area
 * - X inset: 12.0mm from left/right edges
 * - Y inset: ~14.0mm from top/bottom edges (13.98mm exactly)
 */

import { Point } from "./point.js";

/** Registration mark dimensions (all values in mm) */
export const dimensions = {
  /** White background rectangle width */
  BG_WIDTH_MM: 16.0,
  /** White background rectangle height */
  BG_HEIGHT_MM: 18.0,
  /** Center dot radius */
  CENTER_DOT_RADIUS_MM: 0.99,
  /** Inner ring outer radius */
  INNER_RING_OUTER_MM: 3.0,
  /** Inner ring inner radius */
  INNER_RING_INNER_MM: 2.0,
  /** Outer ring outer radius */
  OUTER_RING_OUTER_MM: 5.0,
  /** Outer ring inner radius */
  OUTER_RING_INNER_MM: 4.0,
  /** Horizontal bar width */
  BAR_WIDTH_MM: 10.0,
  /** Horizontal bar height */
  BAR_HEIGHT_MM: 1.0,
  /** Standard X inset from page edge to mark center */
  X_INSET_MM: 12.0,
  /** Standard Y inset from page edge to mark center */
  Y_INSET_MM: 13.98,
} as const;

/** Page size definition */
export interface PageSize {
  width_mm: number;
  height_mm: number;
}

/** Common page sizes */
export const PageSizes = {
  /** US Letter: 8.5" × 11" */
  LETTER: { width_mm: 215.9, height_mm: 279.4 } as PageSize,
  /** ISO A4: 210mm × 297mm */
  A4: { width_mm: 210.0, height_mm: 297.0 } as PageSize,
  /** 12" × 12" craft mat */
  SQUARE_12: { width_mm: 304.8, height_mm: 304.8 } as PageSize,
  /** 12" × 24" craft mat */
  LONG_12X24: { width_mm: 304.8, height_mm: 609.6 } as PageSize,
} as const;

/** Convert page size to FCM units (hundredths of mm) */
export function pageToFcmUnits(page: PageSize): { width: number; height: number } {
  return {
    width: Math.round(page.width_mm * 100),
    height: Math.round(page.height_mm * 100),
  };
}

/** Position of a single registration mark */
export interface MarkPosition {
  /** X coordinate of mark center in mm */
  x_mm: number;
  /** Y coordinate of mark center in mm */
  y_mm: number;
}

/** Convert mark position to FCM Point (hundredths of mm) */
export function markToFcmPoint(pos: MarkPosition): Point {
  return {
    x: Math.round(pos.x_mm * 100),
    y: Math.round(pos.y_mm * 100),
  };
}

/** Convert mark position to SVG coordinates at given DPI */
export function markToSvgCoords(pos: MarkPosition, dpi: number): { x: number; y: number } {
  const mm_to_px = dpi / 25.4;
  return {
    x: pos.x_mm * mm_to_px,
    y: pos.y_mm * mm_to_px,
  };
}

/** Calculate the 4 registration mark positions for a given page size */
export function calculateMarkPositions(page: PageSize): [MarkPosition, MarkPosition, MarkPosition, MarkPosition] {
  const { X_INSET_MM, Y_INSET_MM } = dimensions;

  return [
    // Top-left
    { x_mm: X_INSET_MM, y_mm: Y_INSET_MM },
    // Top-right
    { x_mm: page.width_mm - X_INSET_MM, y_mm: Y_INSET_MM },
    // Bottom-right
    { x_mm: page.width_mm - X_INSET_MM, y_mm: page.height_mm - Y_INSET_MM },
    // Bottom-left
    { x_mm: X_INSET_MM, y_mm: page.height_mm - Y_INSET_MM },
  ];
}

/** Get FCM AlignmentData marks for a page size */
export function getFcmAlignmentMarks(page: PageSize): Point[] {
  return calculateMarkPositions(page).map(markToFcmPoint);
}

/** Exact registration mark SVG from Adobe Illustrator ScanNCut plugin */
const MARK_TEMPLATE = `<rect x="11.33858" y="11.33858" width="45.4" height="51" fill="#fff"/>
      <circle cx="34.03858" cy="39.63858" r="2.8" fill="#070404"/>
      <path d="M34.03858,48.13858c-4.7,0-8.5-3.8-8.5-8.5s3.8-8.5,8.5-8.5,8.5,3.8,8.5,8.5-3.8,8.5-8.5,8.5ZM34.03858,34.03858c-3.1,0-5.7,2.5-5.7,5.7,0,3.1,2.5,5.7,5.7,5.7s5.7-2.5,5.7-5.7c-.1-3.2-2.6-5.7-5.7-5.7Z" fill="#070404"/>
      <path d="M34.03858,53.83858c-7.8,0-14.2-6.4-14.2-14.2s6.4-14.2,14.2-14.2,14.2,6.4,14.2,14.2c0,7.9-6.4,14.2-14.2,14.2ZM34.03858,28.33858c-6.3,0-11.3,5.1-11.3,11.3s5.1,11.3,11.3,11.3,11.3-5,11.3-11.3-5.1-11.3-11.3-11.3Z" fill="#070404"/>
      <rect x="19.83858" y="19.83858" width="28.3" height="2.8" fill="#070404"/>`;

/** The center point of the template mark */
const TEMPLATE_CENTER_X = 34.03858;
const TEMPLATE_CENTER_Y = 39.63858;

/** Generate a single registration mark as SVG at the given center position */
export function generateMarkSvg(cx: number, cy: number, id: string): string {
  const tx = cx - TEMPLATE_CENTER_X;
  const ty = cy - TEMPLATE_CENTER_Y;

  return `  <g id="${id}" transform="translate(${tx.toFixed(5)}, ${ty.toFixed(5)})">
      ${MARK_TEMPLATE}
  </g>`;
}

/** Generate complete SVG with all 4 registration marks for a page */
export function generateRegistrationMarksSvg(page: PageSize): string {
  const mm_to_pt = 72.0 / 25.4;
  const width_pt = page.width_mm * mm_to_pt;
  const height_pt = page.height_mm * mm_to_pt;

  const positions = calculateMarkPositions(page);

  const marks = positions.map((pos, i) => {
    const { x, y } = markToSvgCoords(pos, 72.0);
    return generateMarkSvg(x, y, `R${i + 1}`);
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"
     width="${page.width_mm}mm" height="${page.height_mm}mm"
     viewBox="0 0 ${width_pt.toFixed(0)} ${height_pt.toFixed(0)}">
  <title>Brother ScanNCut Registration Marks - ${page.width_mm}mm × ${page.height_mm}mm</title>
  <g id="registration_marks">
${marks.join("\n")}
  </g>
</svg>`;
}

/** Generate a single registration mark as standalone SVG (for embedding) */
export function generateSingleMarkSvg(): string {
  const mm_to_pt = 72.0 / 25.4;
  const size = dimensions.BG_HEIGHT_MM * mm_to_pt;
  const center = size / 2.0;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.toFixed(0)}" height="${size.toFixed(0)}" viewBox="0 0 ${size.toFixed(0)} ${size.toFixed(0)}">
${generateMarkSvg(center, center, "mark")}
</svg>`;
}
