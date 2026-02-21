import { readFileSync, readdirSync, existsSync } from "fs";
import { join } from "path";
import { readFcmFile, writeFcmFile } from "../dist/index.js";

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
