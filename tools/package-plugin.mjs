#!/usr/bin/env node
/**
 * Create a clean, ready-to-install WordPress plugin ZIP.
 * Cross-platform (Windows / macOS / Linux).
 *
 * Run after: npm run build:vendor   (or if vendor already exists)
 * Output: dist/pdf-flipbook-library.zip
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createWriteStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PLUGIN_SLUG = 'pdf-flipbook-library';
const ZIP_NAME = `${PLUGIN_SLUG}.zip`;

async function exists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

/** Recursively copy a file or directory (pure Node, works on Windows). */
async function copyRecursive(src, dest) {
  const stat = await fs.stat(src);
  if (stat.isDirectory()) {
    await fs.mkdir(dest, { recursive: true });
    const entries = await fs.readdir(src);
    for (const entry of entries) {
      await copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.copyFile(src, dest);
  }
}

async function main() {
  const vendorDir = path.join(ROOT, 'assets', 'vendor');
  if (!(await exists(vendorDir))) {
    throw new Error('assets/vendor is missing. Run "npm run build:vendor" first.');
  }

  // Basic sanity checks
  const required = [
    'pdf-flipbook-library.php',
    'readme.txt',
    'assets/front.mjs',
    'assets/front.css',
    'assets/admin.js',
    'assets/admin.css',
    'assets/vendor/flipbook-core.js',
    'assets/vendor/pdfjs/build/pdf.min.mjs',
    'assets/vendor/pdfjs/build/pdf.worker.min.mjs',
  ];
  for (const rel of required) {
    if (!(await exists(path.join(ROOT, rel)))) {
      throw new Error(`Required file missing: ${rel}`);
    }
  }

  await fs.rm(DIST, { recursive: true, force: true });
  await fs.mkdir(DIST, { recursive: true });

  const staging = path.join(DIST, PLUGIN_SLUG);
  await fs.mkdir(staging, { recursive: true });

  // Copy only the files that belong in the WordPress plugin
  const copyList = [
    'pdf-flipbook-library.php',
    'readme.txt',
    'assets',
  ];

  for (const item of copyList) {
    const src = path.join(ROOT, item);
    const dest = path.join(staging, item);
    console.log(`  Copying ${item}…`);
    await copyRecursive(src, dest);
  }

  // Create ZIP using the archiver package (cross-platform)
  let archiver;
  try {
    archiver = require('archiver');
  } catch {
    throw new Error(
      'The "archiver" package is required for packaging.\n' +
      'Run:  npm install archiver --save-dev\n' +
      'Then run this command again.'
    );
  }

  const zipPath = path.join(DIST, ZIP_NAME);
  console.log(`  Creating ${ZIP_NAME}…`);

  await new Promise((resolve, reject) => {
    const output = createWriteStream(zipPath);
    const archive = archiver('zip', { zlib: { level: 9 } });

    output.on('close', resolve);
    archive.on('error', reject);

    archive.pipe(output);
    // Add the plugin folder so the ZIP root is pdf-flipbook-library/
    archive.directory(staging, PLUGIN_SLUG);
    archive.finalize();
  });

  const stats = await fs.stat(zipPath);
  const sizeMB = (stats.size / 1024 / 1024).toFixed(2);
  console.log(`\n✓ Ready-to-install plugin created:`);
  console.log(`  ${zipPath}`);
  console.log(`  Size: ${sizeMB} MB`);
  console.log(`\nUpload this ZIP via WordPress → Plugins → Add New → Upload Plugin.`);
}

main().catch((err) => {
  console.error(`\nPackaging failed: ${err.message}`);
  process.exitCode = 1;
});
