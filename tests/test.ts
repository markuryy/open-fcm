import { readFileSync, readdirSync, existsSync } from "fs";
import { join } from "path";
import { readFcmFile, writeFcmFile, PageSizes, getFcmAlignmentMarks, SvgPathParser, generateBlankThumbnail, generateThumbnail, THUMBNAIL_TOTAL_BYTES } from "../dist/index.js";

// Registration marks sanity test
console.log("Testing registration marks...");
const marks = getFcmAlignmentMarks(PageSizes.LETTER);
if (marks.length !== 4) throw new Error(`Expected 4 marks, got ${marks.length}`);
if (marks[0].x !== 1200) throw new Error(`Expected x=1200, got ${marks[0].x}`);
if (marks[0].y !== 1398) throw new Error(`Expected y=1398, got ${marks[0].y}`);
console.log("OK   registration marks");

// SVG path parser sanity test
console.log("Testing SVG path parser...");
const parser = new SvgPathParser({ dpi: 96 });
const shapes = parser.parse("M 0,0 L 100,0 L 100,100 L 0,100 Z");
if (shapes.length !== 1) throw new Error(`Expected 1 shape, got ${shapes.length}`);
if (shapes[0].outlines[0].type !== "Line") throw new Error(`Expected Line outline`);
if (shapes[0].outlines[0].segments.length !== 4) throw new Error(`Expected 4 segments`);
console.log("OK   SVG path parser");

// Thumbnail generation sanity test
console.log("Testing thumbnail generation...");
const blankThumb = generateBlankThumbnail();
if (blankThumb.length !== THUMBNAIL_TOTAL_BYTES) throw new Error(`Expected ${THUMBNAIL_TOTAL_BYTES} bytes, got ${blankThumb.length}`);
if (blankThumb[0] !== 0x42 || blankThumb[1] !== 0x4d) throw new Error(`Expected BMP signature "BM"`);
// Test generating thumbnail from parsed shapes
const thumbShapes = parser.parse("M 0,0 L 100,0 L 100,100 L 0,100 Z");
const pathsForThumb = thumbShapes.map(shape => ({ tool: 1, shape, rhinestone_diameter: null, rhinestones: [] }));
const thumb = generateThumbnail(pathsForThumb);
if (thumb.length !== THUMBNAIL_TOTAL_BYTES) throw new Error(`Expected ${THUMBNAIL_TOTAL_BYTES} bytes, got ${thumb.length}`);
// Check that some pixels are black (not all 0xff after header)
let hasBlack = false;
for (let i = 62; i < thumb.length; i++) {
  if (thumb[i] !== 0xff) { hasBlack = true; break; }
}
if (!hasBlack) throw new Error("Expected thumbnail to have black pixels from path rendering");
console.log("OK   thumbnail generation\n");

const sampleDir = join(process.cwd(), "tests/samples");

if (!existsSync(sampleDir)) {
  console.log("No samples directory found. Skipping tests.");
  console.log("To run tests, add FCM files to tests/samples/");
  process.exit(0);
}

const files = readdirSync(sampleDir).filter(f => f.endsWith(".fcm"));

if (files.length === 0) {
  console.log("No FCM files found in tests/samples/. Skipping tests.");
  process.exit(0);
}

let passed = 0;
let failed = 0;

for (const file of files) {
  const samplePath = join(sampleDir, file);

  try {
    const original = readFileSync(samplePath);
    const originalBytes = new Uint8Array(original);

    const parsed = readFcmFile(originalBytes);
    const reencoded = writeFcmFile(parsed);

    if (originalBytes.length !== reencoded.length) {
      console.log(`FAIL ${file}: Length mismatch (${originalBytes.length} vs ${reencoded.length})`);
      failed++;
      continue;
    }

    let mismatches = 0;
    for (let i = 0; i < originalBytes.length; i++) {
      if (originalBytes[i] !== reencoded[i]) {
        mismatches++;
      }
    }

    if (mismatches > 0) {
      console.log(`FAIL ${file}: ${mismatches} byte mismatches`);
      failed++;
    } else {
      console.log(`OK   ${file}`);
      passed++;
    }
  } catch (e) {
    console.log(`FAIL ${file}: ${e}`);
    failed++;
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
