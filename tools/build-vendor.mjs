#!/usr/bin/env node
/**
 * Build browser-ready, same-origin production dependencies.
 * Run: npm install && npm run build:vendor
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VENDOR = path.join(ROOT, 'assets', 'vendor');
const require = createRequire(import.meta.url);

async function exists(file) {
  try { await fs.access(file); return true; } catch { return false; }
}

async function findPackageRoot(resolvedFile, expectedName) {
  let dir = path.dirname(resolvedFile);
  while (true) {
    const manifest = path.join(dir, 'package.json');
    if (await exists(manifest)) {
      const pkg = JSON.parse(await fs.readFile(manifest, 'utf8'));
      if (pkg.name === expectedName) return { dir, pkg };
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error(`Could not locate package root for ${expectedName}.`);
}

async function copyTree(source, destination) {
  await fs.mkdir(destination, { recursive: true });
  for (const entry of await fs.readdir(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      await copyTree(from, to);
    } else if (entry.isFile()) {
      await fs.copyFile(from, to);
    }
  }
}

async function copyPdfJs() {
  const resolved = require.resolve('pdfjs-dist/build/pdf.min.mjs');
  const { dir, pkg } = await findPackageRoot(resolved, 'pdfjs-dist');
  const target = path.join(VENDOR, 'pdfjs');
  const buildTarget = path.join(target, 'build');
  await fs.mkdir(buildTarget, { recursive: true });

  for (const name of ['pdf.min.mjs', 'pdf.worker.min.mjs', 'pdf.sandbox.min.mjs', 'pdf.renderer.min.mjs']) {
    const source = path.join(dir, 'build', name);
    if (await exists(source)) await fs.copyFile(source, path.join(buildTarget, name));
    else if (['pdf.min.mjs', 'pdf.worker.min.mjs'].includes(name)) {
      throw new Error(`Required PDF.js file missing: ${source}`);
    }
  }

  for (const name of ['cmaps', 'standard_fonts', 'wasm']) {
    const source = path.join(dir, name);
    if (await exists(source)) await copyTree(source, path.join(target, name));
  }

  for (const name of ['LICENSE', 'LICENSE.txt']) {
    const source = path.join(dir, name);
    if (await exists(source)) {
      await fs.copyFile(source, path.join(target, 'LICENSE'));
      break;
    }
  }
  await fs.writeFile(path.join(target, 'BUILD-INFO.txt'),
    `PDF.js ${pkg.version}\nLicense: ${pkg.license || 'See upstream package'}\n`);
  console.log(`✓ PDF.js ${pkg.version}`);
}

async function buildFlipbook() {
  // Resolve the package's CJS build intentionally. esbuild converts it into
  // a self-contained browser ESM bundle; no .cjs file reaches the browser.
  const resolved = require.resolve('@gullabs/flipbook-core');
  const { dir, pkg } = await findPackageRoot(resolved, '@gullabs/flipbook-core');
  const entry = path.join(dir, 'dist', 'index.cjs');
  if (!(await exists(entry))) throw new Error(`Flipbook CJS entry not found: ${entry}`);

  await build({
    entryPoints: [entry],
    outfile: path.join(VENDOR, 'flipbook-core.js'),
    bundle: true,
    platform: 'browser',
    format: 'esm',
    target: ['es2020'],
    minify: true,
    sourcemap: false,
    legalComments: 'none',
    external: [],
    logLevel: 'info',
  });

  for (const name of ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'license']) {
    const source = path.join(dir, name);
    if (await exists(source)) {
      await fs.copyFile(source, path.join(VENDOR, 'flipbook-license'));
      break;
    }
  }
  console.log(`✓ @gullabs/flipbook-core ${pkg.version} bundled as browser ESM`);
}

async function main() {
  console.log('Cleaning generated vendor directory…');
  await fs.rm(VENDOR, { recursive: true, force: true });
  await fs.mkdir(VENDOR, { recursive: true });
  await copyPdfJs();
  await buildFlipbook();

  const leftovers = [];
  async function audit(dir) {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) await audit(file);
      else if (/\.(map|cjs|d\.ts|d\.cts|tsbuildinfo)$/i.test(entry.name)) leftovers.push(file);
    }
  }
  await audit(VENDOR);
  if (leftovers.length) {
    throw new Error(`Unexpected development artifacts in vendor output:\n${leftovers.join('\n')}`);
  }
  console.log('Vendor assets ready. No CommonJS browser imports or source maps remain.');
}

main().catch((error) => {
  console.error(`\nVendor build failed: ${error.message}`);
  process.exitCode = 1;
});
