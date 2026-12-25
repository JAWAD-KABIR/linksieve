import fs from 'fs';
import path from 'path';
import {
  DEFAULT_EXTENSION_CONFIG,
  generateExtensionFiles,
} from '../src/utils/extensionGenerator.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const OUTPUT_DIR = path.join(ROOT_DIR, 'extension');
const CHECK_ONLY = process.argv.includes('--check');

function main() {
  const files = generateExtensionFiles(DEFAULT_EXTENSION_CONFIG);
  const expectedPaths = new Set(files.map((f) => f.path));

  if (CHECK_ONLY) {
    const mismatches: string[] = [];

    if (!fs.existsSync(OUTPUT_DIR)) {
      console.error('extension/ directory is missing. Run "npm run sync:extension".');
      process.exit(1);
    }

    for (const file of files) {
      const target = path.join(OUTPUT_DIR, file.path);
      if (!fs.existsSync(target)) {
        mismatches.push(`missing: extension/${file.path}`);
        continue;
      }
      const actual = fs.readFileSync(target, 'utf8');
      if (actual !== file.content) {
        mismatches.push(`out of date: extension/${file.path}`);
      }
    }

    const existingEntries = fs.readdirSync(OUTPUT_DIR);
    for (const entry of existingEntries) {
      if (!expectedPaths.has(entry)) {
        mismatches.push(`unexpected extra file: extension/${entry}`);
      }
    }

    if (mismatches.length > 0) {
      console.error('Standalone extension/ folder is out of sync with extensionGenerator.ts:');
      for (const issue of mismatches) {
        console.error(`  - ${issue}`);
      }
      console.error('Run "npm run sync:extension" to update it.');
      process.exit(1);
    }

    console.log(`extension/ is in sync (${files.length} files verified).`);
    return;
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  // Remove stale generated files not present in the current generator output.
  for (const entry of fs.readdirSync(OUTPUT_DIR)) {
    if (!expectedPaths.has(entry)) {
      fs.rmSync(path.join(OUTPUT_DIR, entry), { recursive: true, force: true });
    }
  }

  for (const file of files) {
    const target = path.join(OUTPUT_DIR, file.path);
    fs.writeFileSync(target, file.content, 'utf8');
  }

  console.log(`Synced ${files.length} files to extension/`);
}

main();
