# PDF Flipbook Library – Build Instructions

This folder contains the complete WordPress plugin **plus** the Node.js tooling needed to download and re-bundle the third-party libraries (PDF.js + flipbook-core).

## Prerequisites

- Node.js ≥ 18
- npm

## One-command build (Windows / macOS / Linux)

```bash
npm install
npm run build
```

What happens:

1. `npm install` downloads:
   - `pdfjs-dist@6.5.438`
   - `@gullabs/flipbook-core@3.2.2`
   - `esbuild`
   - `archiver` (for creating the ZIP on any OS)
2. `npm run build:vendor` (runs `tools/build-vendor.mjs`):
   - Copies the production PDF.js files (minified JS, worker, cmaps, fonts, wasm)
   - Bundles the page-flip engine into a single browser ESM file
3. `npm run package` (runs `tools/package-plugin.mjs`):
   - Creates a clean WordPress plugin ZIP containing **only** the files needed for installation

**Result:** `dist/pdf-flipbook-library.zip`

Upload that file in WordPress → Plugins → Add New → Upload Plugin.

## Individual commands

```bash
npm install
npm run build:vendor   # rebuild assets/vendor only
npm run package        # create the ZIP (vendor must already exist)
```

## Notes

- Fully cross-platform (no Unix-only commands).
- The `assets/vendor` folder is already present, so you can run `npm run package` immediately if you do not need to refresh the libraries.
- No `node_modules`, no build tools, and no source maps are included in the final ZIP.
- The plugin loads everything from its own directory (no CDN).
