/**
 * Thumbnail Generation for FCM Files
 *
 * Brother ScanNCut FCM files contain an embedded thumbnail displayed
 * in the machine's UI. Invalid thumbnails can cause boot loops when
 * the FCM file is on external media.
 *
 * Thumbnail format:
 * - 88×88 pixels, 1-bit monochrome BMP
 * - 62-byte BMP header + 1056 bytes pixel data = 1118 bytes total
 * - Row stride: 12 bytes (88 bits padded to 4-byte boundary)
 * - BMP is bottom-up (y-flipped)
 * - White = 1 (background), Black = 0 (paths)
 */

import { Path } from "./path.js";
import { Point } from "./point.js";

/** Thumbnail dimensions */
export const THUMBNAIL_SIZE = 88;
export const THUMBNAIL_ROW_BYTES = 12; // 88 bits = 11 bytes, padded to 12
export const THUMBNAIL_PIXEL_BYTES = THUMBNAIL_SIZE * THUMBNAIL_ROW_BYTES; // 1056
export const THUMBNAIL_TOTAL_BYTES = 62 + THUMBNAIL_PIXEL_BYTES; // 1118

/**
 * BMP header for 88×88 monochrome image (62 bytes)
 *
 * Format: BITMAPINFOHEADER with 2-color palette
 */
const BMP_HEADER = new Uint8Array([
  // BMP file header (14 bytes)
  0x42, 0x4d,             // "BM" signature
  0x5e, 0x04, 0x00, 0x00, // File size: 1118 bytes (0x045e)
  0x00, 0x00, 0x00, 0x00, // Reserved
  0x3e, 0x00, 0x00, 0x00, // Pixel data offset: 62 bytes (0x3e)

  // DIB header - BITMAPINFOHEADER (40 bytes)
  0x28, 0x00, 0x00, 0x00, // DIB header size: 40 bytes
  0x58, 0x00, 0x00, 0x00, // Width: 88 pixels (0x58)
  0x58, 0x00, 0x00, 0x00, // Height: 88 pixels (positive = bottom-up)
  0x01, 0x00,             // Color planes: 1
  0x01, 0x00,             // Bits per pixel: 1
  0x00, 0x00, 0x00, 0x00, // Compression: BI_RGB (none)
  0x00, 0x00, 0x00, 0x00, // Image size (0 = valid for uncompressed)
  0xc4, 0x0e, 0x00, 0x00, // Horizontal resolution: 3780 pixels/meter (~96 DPI)
  0xc4, 0x0e, 0x00, 0x00, // Vertical resolution: 3780 pixels/meter
  0x02, 0x00, 0x00, 0x00, // Colors in palette: 2
  0x02, 0x00, 0x00, 0x00, // Important colors: 2

  // Color palette (8 bytes)
  0x00, 0x00, 0x00, 0xff, // Palette entry 0: black (BGR + 0xff)
  0xff, 0xff, 0xff, 0xff, // Palette entry 1: white (BGR + 0xff)
]);

/** Bounding box for paths */
export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * Calculate bounding box from paths
 */
export function calculateBounds(paths: Path[]): Bounds | null {
  let minX = Number.MAX_SAFE_INTEGER;
  let minY = Number.MAX_SAFE_INTEGER;
  let maxX = Number.MIN_SAFE_INTEGER;
  let maxY = Number.MIN_SAFE_INTEGER;

  let hasPoints = false;

  for (const path of paths) {
    if (!path.shape) continue;

    const updateBounds = (p: Point) => {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
      hasPoints = true;
    };

    updateBounds(path.shape.start);

    for (const outline of path.shape.outlines) {
      if (outline.type === "Line") {
        for (const seg of outline.segments) {
          updateBounds(seg.end);
        }
      } else {
        for (const seg of outline.segments) {
          updateBounds(seg.control1);
          updateBounds(seg.control2);
          updateBounds(seg.end);
        }
      }
    }
  }

  if (!hasPoints) return null;

  return { minX, minY, maxX, maxY };
}

/**
 * Generate a blank white thumbnail
 */
export function generateBlankThumbnail(): Uint8Array {
  const bmp = new Uint8Array(THUMBNAIL_TOTAL_BYTES);
  bmp.set(BMP_HEADER, 0);
  // Fill pixel data with 0xff (all white)
  bmp.fill(0xff, BMP_HEADER.length);
  return bmp;
}

/**
 * Generate thumbnail BMP from paths
 *
 * Renders path outlines as black lines on white background.
 * Paths are scaled to fit within an 80×80 region (4px margin).
 */
export function generateThumbnail(paths: Path[]): Uint8Array {
  const bounds = calculateBounds(paths);

  if (!bounds) {
    return generateBlankThumbnail();
  }

  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;

  if (width <= 0 || height <= 0) {
    return generateBlankThumbnail();
  }

  // Start with white pixel data
  const pixels = new Uint8Array(THUMBNAIL_PIXEL_BYTES);
  pixels.fill(0xff);

  // Scale to fit in 80×80 (leaving 4px margin)
  const scale = 80 / Math.max(width, height);
  const offsetX = (THUMBNAIL_SIZE - width * scale) / 2;
  const offsetY = (THUMBNAIL_SIZE - height * scale) / 2;

  // Transform FCM coords to thumbnail coords
  const transform = (px: number, py: number): [number, number] => {
    const x = Math.round((px - bounds.minX) * scale + offsetX);
    const y = Math.round((py - bounds.minY) * scale + offsetY);
    return [x, y];
  };

  // Set a pixel to black
  const setPixel = (x: number, y: number) => {
    if (x < 0 || x >= THUMBNAIL_SIZE || y < 0 || y >= THUMBNAIL_SIZE) return;
    // BMP is bottom-up, so flip y
    const row = THUMBNAIL_SIZE - 1 - y;
    const byteIdx = row * THUMBNAIL_ROW_BYTES + Math.floor(x / 8);
    const bitIdx = 7 - (x % 8);
    pixels[byteIdx] &= ~(1 << bitIdx); // Clear bit = black
  };

  // Draw line using Bresenham's algorithm
  const drawLine = (x0: number, y0: number, x1: number, y1: number) => {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;

    while (true) {
      setPixel(x, y);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  };

  // Draw all paths
  for (const path of paths) {
    if (!path.shape) continue;

    let [curX, curY] = transform(path.shape.start.x, path.shape.start.y);

    for (const outline of path.shape.outlines) {
      if (outline.type === "Line") {
        for (const seg of outline.segments) {
          const [nx, ny] = transform(seg.end.x, seg.end.y);
          drawLine(curX, curY, nx, ny);
          curX = nx;
          curY = ny;
        }
      } else {
        // Approximate bezier curves with line segments
        for (const seg of outline.segments) {
          const [nx, ny] = transform(seg.end.x, seg.end.y);
          // Simple approximation: draw line to endpoint
          // For better quality, could add intermediate points
          drawLine(curX, curY, nx, ny);
          curX = nx;
          curY = ny;
        }
      }
    }
  }

  // Combine header and pixels
  const bmp = new Uint8Array(THUMBNAIL_TOTAL_BYTES);
  bmp.set(BMP_HEADER, 0);
  bmp.set(pixels, BMP_HEADER.length);
  return bmp;
}

/**
 * Generate thumbnail from explicit bounds and paths
 *
 * Use this when you already know the bounds (e.g., after centering paths)
 */
export function generateThumbnailWithBounds(
  bounds: Bounds,
  paths: Path[]
): Uint8Array {
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;

  if (width <= 0 || height <= 0) {
    return generateBlankThumbnail();
  }

  const pixels = new Uint8Array(THUMBNAIL_PIXEL_BYTES);
  pixels.fill(0xff);

  const scale = 80 / Math.max(width, height);
  const offsetX = (THUMBNAIL_SIZE - width * scale) / 2;
  const offsetY = (THUMBNAIL_SIZE - height * scale) / 2;

  const transform = (px: number, py: number): [number, number] => {
    const x = Math.round((px - bounds.minX) * scale + offsetX);
    const y = Math.round((py - bounds.minY) * scale + offsetY);
    return [x, y];
  };

  const setPixel = (x: number, y: number) => {
    if (x < 0 || x >= THUMBNAIL_SIZE || y < 0 || y >= THUMBNAIL_SIZE) return;
    const row = THUMBNAIL_SIZE - 1 - y;
    const byteIdx = row * THUMBNAIL_ROW_BYTES + Math.floor(x / 8);
    const bitIdx = 7 - (x % 8);
    pixels[byteIdx] &= ~(1 << bitIdx);
  };

  const drawLine = (x0: number, y0: number, x1: number, y1: number) => {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;

    while (true) {
      setPixel(x, y);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  };

  for (const path of paths) {
    if (!path.shape) continue;

    let [curX, curY] = transform(path.shape.start.x, path.shape.start.y);

    for (const outline of path.shape.outlines) {
      if (outline.type === "Line") {
        for (const seg of outline.segments) {
          const [nx, ny] = transform(seg.end.x, seg.end.y);
          drawLine(curX, curY, nx, ny);
          curX = nx;
          curY = ny;
        }
      } else {
        for (const seg of outline.segments) {
          const [nx, ny] = transform(seg.end.x, seg.end.y);
          drawLine(curX, curY, nx, ny);
          curX = nx;
          curY = ny;
        }
      }
    }
  }

  const bmp = new Uint8Array(THUMBNAIL_TOTAL_BYTES);
  bmp.set(BMP_HEADER, 0);
  bmp.set(pixels, BMP_HEADER.length);
  return bmp;
}
