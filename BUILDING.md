# Building production vendor assets

Requires Node.js 22.13+.

```bash
npm install
npm run build:vendor
```

The build recreates `assets/vendor/` from scratch. PDF.js runtime modules and
its `cmaps`, `standard_fonts`, and `wasm` resources are copied locally.
`@gullabs/flipbook-core` is bundled with esbuild from its CommonJS package
entry into a self-contained browser ES module at
`assets/vendor/flipbook-core.js`.

**Do not copy or enqueue `index.cjs` in WordPress.** Browsers cannot load a
CommonJS entry point as a JavaScript module. The build intentionally leaves
no `.cjs`, declaration files, source maps, tests, docs, or package tooling in
the production vendor directory.

The front end imports only same-origin files from `assets/vendor/`. No CDN
or third-party runtime URL is used. Keep the generated `assets/vendor/`
directory in the distributable plugin ZIP; production WordPress sites do not
need Node.js or npm.
