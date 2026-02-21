#!/usr/bin/env npx tsx
/**
 * Generate 5x7" print-and-cut files from an SVG
 *
 * Usage: npx tsx scripts/make-sticker-sheet.ts <input.svg>
 *
 * Outputs:
 *   - <input>_print.svg  (artwork + registration marks for printing)
 *   - <input>.fcm        (cut paths for ScanNCut)
 */

import { readFileSync, writeFileSync, unlinkSync } from "fs";
import { basename, dirname, join } from "path";
import { execSync } from "child_process";
import {
  writeFcmFile,
  SvgPathParser,
  generateThumbnail,
  calculateBounds,
  PageSizes,
  calculateMarkPositions,
  markToSvgCoords,
  generateMarkSvg,
  getFcmAlignmentMarks,
  Path,
  PathTool,
  Outline,
} from "../dist/index.js";

// 5x7 inches in mm
const PAGE = { width_mm: 127.0, height_mm: 177.8 };
const MM_TO_PT = 72.0 / 25.4;

function extractOutermostPath(svg: string): string {
  // Find the first <path d="..."> element - this is typically the cut outline
  const pathMatch = svg.match(/<path[^>]*\bd="([^"]+)"/);
  if (!pathMatch) {
    throw new Error("No <path> element found in SVG");
  }
  return pathMatch[1];
}

function parseSvgDimensions(svg: string): { width: number; height: number; viewBox: [number, number, number, number] } {
  const widthMatch = svg.match(/width="([^"]+)"/);
  const heightMatch = svg.match(/height="([^"]+)"/);
  const vbMatch = svg.match(/viewBox="([^"]+)"/);

  const parseNum = (s: string | undefined) => {
    if (!s) return 100;
    return parseFloat(s.replace(/[^\d.-]/g, "")) || 100;
  };

  const width = widthMatch ? parseNum(widthMatch[1]) : 100;
  const height = heightMatch ? parseNum(heightMatch[1]) : 100;

  let viewBox: [number, number, number, number] = [0, 0, width, height];
  if (vbMatch) {
    const parts = vbMatch[1].split(/[\s,]+/).map(parseFloat);
    if (parts.length >= 4) {
      viewBox = [parts[0], parts[1], parts[2], parts[3]];
    }
  }

  return { width, height, viewBox };
}

function generatePrintSvg(originalSvg: string, page: typeof PAGE): string {
  const pageWidthPt = page.width_mm * MM_TO_PT;
  const pageHeightPt = page.height_mm * MM_TO_PT;

  const { viewBox } = parseSvgDimensions(originalSvg);

  // Calculate scaling to fit artwork within registration mark area
  const marginMm = 25.0;
  const availableWidth = page.width_mm - marginMm * 2;
  const availableHeight = page.height_mm - marginMm * 2;

  const scaleX = (availableWidth * MM_TO_PT) / viewBox[2];
  const scaleY = (availableHeight * MM_TO_PT) / viewBox[3];
  const scale = Math.min(scaleX, scaleY);

  const artworkWidth = viewBox[2] * scale;
  const artworkHeight = viewBox[3] * scale;
  const offsetX = (pageWidthPt - artworkWidth) / 2;
  const offsetY = (pageHeightPt - artworkHeight) / 2;

  // Extract inner content from original SVG
  const svgTagEnd = originalSvg.indexOf(">", originalSvg.indexOf("<svg")) + 1;
  const svgCloseStart = originalSvg.lastIndexOf("</svg>");
  const innerContent = originalSvg.slice(svgTagEnd, svgCloseStart);

  // Generate registration marks
  const marks = calculateMarkPositions(PageSizes.LETTER); // Using LETTER positions scaled
  const marksSvg = marks.map((pos, i) => {
    const { x, y } = markToSvgCoords(pos, 72.0);
    // Scale mark positions to our 5x7 page
    const scaledX = x * (page.width_mm / PageSizes.LETTER.width_mm);
    const scaledY = y * (page.height_mm / PageSizes.LETTER.height_mm);
    return generateMarkSvg(scaledX, scaledY, `R${i + 1}`);
  }).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"
     width="${page.width_mm}mm" height="${page.height_mm}mm"
     viewBox="0 0 ${pageWidthPt.toFixed(0)} ${pageHeightPt.toFixed(0)}">
  <title>Sticker Sheet - 5x7 inch with Registration Marks</title>

  <!-- Original artwork, scaled and centered -->
  <g id="artwork" transform="translate(${offsetX.toFixed(2)}, ${offsetY.toFixed(2)}) scale(${scale.toFixed(6)})">
${innerContent}
  </g>

  <!-- Registration marks for print-and-cut -->
  <g id="registration_marks">
${marksSvg}
  </g>
</svg>`;
}

function generateFcm(outermostPath: string, page: typeof PAGE, viewBox: [number, number, number, number]): Uint8Array {
  const marginMm = 25.0;
  const availableWidth = page.width_mm - marginMm * 2;
  const availableHeight = page.height_mm - marginMm * 2;

  const scaleX = (availableWidth * MM_TO_PT) / viewBox[2];
  const scaleY = (availableHeight * MM_TO_PT) / viewBox[3];
  const scale = Math.min(scaleX, scaleY);

  const artworkWidthPt = viewBox[2] * scale;
  const artworkHeightPt = viewBox[3] * scale;
  const offsetXPt = ((page.width_mm * MM_TO_PT) - artworkWidthPt) / 2;
  const offsetYPt = ((page.height_mm * MM_TO_PT) - artworkHeightPt) / 2;

  const offsetXMm = offsetXPt / MM_TO_PT;
  const offsetYMm = offsetYPt / MM_TO_PT;

  // Parse the outermost SVG path with proper scaling
  const parser = new SvgPathParser({
    dpi: 72.0 / scale,
    scale: 1.0,
    offsetXMm,
    offsetYMm,
  });

  const shapes = parser.parse(outermostPath);

  if (shapes.length === 0) {
    throw new Error("No valid paths found in SVG");
  }

  // Build Path objects
  const paths: Path[] = shapes.map(shape => ({
    tool: PathTool.TOOL_CUT,
    shape,
    rhinestone_diameter: null,
    rhinestones: [],
  }));

  // Calculate bounds
  const bounds = calculateBounds(paths);
  if (!bounds) throw new Error("No bounds");

  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;

  // Generate thumbnail before recentering
  const thumbnail = generateThumbnail(paths);

  // Recenter paths relative to piece center
  const centeredPaths: Path[] = paths.map(path => {
    if (!path.shape) return path;

    const newShape = {
      start: { x: path.shape.start.x - centerX, y: path.shape.start.y - centerY },
      outlines: path.shape.outlines.map((outline): Outline => {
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
    };

    return { ...path, shape: newShape };
  });

  // Page dimensions in FCM units (hundredths of mm)
  const pageWidth = Math.round(page.width_mm * 100);
  const pageHeight = Math.round(page.height_mm * 100);

  // Get registration mark positions for 5x7
  const marks = [
    { x: Math.round(12.0 * 100), y: Math.round(13.98 * 100) },
    { x: Math.round((page.width_mm - 12.0) * 100), y: Math.round(13.98 * 100) },
    { x: Math.round((page.width_mm - 12.0) * 100), y: Math.round((page.height_mm - 13.98) * 100) },
    { x: Math.round(12.0 * 100), y: Math.round((page.height_mm - 13.98) * 100) },
  ];

  const fcmFile = {
    file_header: {
      variant: "VCM" as const,
      version: "0100",
      content_id: 400000002,
      short_name: "",
      long_name: " ",
      author_name: " ",
      copyright: "",
      thumbnail_block_size_width: 3,
      thumbnail_block_size_height: 3,
      thumbnail,
      generator: { type: "App" as const, version: 1 },
      print_to_cut: true,
    },
    cut_data: {
      file_type: "PrintAndCut" as const,
      mat_id: 0,
      cut_width: pageWidth,
      cut_height: pageHeight,
      seam_allowance_width: 0,
      alignment: {
        needed: true,
        marks,
      },
    },
    piece_table: {
      pieces: [{
        id: 0,
        piece: {
          width,
          height,
          transform: [1.0, 0.0, 0.0, 1.0, centerX, centerY] as [number, number, number, number, number, number],
          expansion_limit_value: 0,
          reduction_limit_value: 0,
          restriction_flags: 0,
          label: "",
          paths: centeredPaths,
        },
      }],
    },
  };

  return writeFcmFile(fcmFile);
}

// Main
const args = process.argv.slice(2);
if (args.length < 1) {
  console.error("Usage: npx tsx scripts/make-sticker-sheet.ts <input.svg>");
  process.exit(1);
}

const inputPath = args[0];
const inputDir = dirname(inputPath);
const inputName = basename(inputPath, ".svg");

console.log(`Processing: ${inputPath}`);
console.log(`Page size: 5" x 7" (${PAGE.width_mm}mm x ${PAGE.height_mm}mm)`);

const svgContent = readFileSync(inputPath, "utf-8");
const { viewBox } = parseSvgDimensions(svgContent);
const outermostPath = extractOutermostPath(svgContent);

console.log(`Found outermost path with ${outermostPath.length} characters`);
console.log(`ViewBox: ${viewBox.join(", ")}`);

// Generate print PDF via SVG -> rsvg-convert
const printSvg = generatePrintSvg(svgContent, PAGE);
const tempSvgPath = join(inputDir, `${inputName}_print_temp.svg`);
const printPath = join(inputDir, `${inputName}_print.pdf`);
writeFileSync(tempSvgPath, printSvg);
try {
  execSync(`rsvg-convert -f pdf -o "${printPath}" "${tempSvgPath}"`, { stdio: "inherit" });
  unlinkSync(tempSvgPath);
  console.log(`Created: ${printPath}`);
} catch (e) {
  console.error("Failed to convert SVG to PDF. Is rsvg-convert installed?");
  console.log(`SVG saved as: ${tempSvgPath}`);
}

// Generate FCM (cut outline only)
const fcmData = generateFcm(outermostPath, PAGE, viewBox);
const fcmPath = join(inputDir, `${inputName}.fcm`);
writeFileSync(fcmPath, fcmData);
console.log(`Created: ${fcmPath}`);

console.log(`\nDone! Print ${basename(printPath)} then load ${basename(fcmPath)} on your ScanNCut.`);
