=== PDF Flipbook Library ===
Contributors: openai
Tags: pdf, flipbook, pdf viewer, media library
Requires at least: 6.0
Tested up to: 6.8
Stable tag: 1.3.1
License: GPL-2.0-or-later

A PDF library with per-document shortcodes, download buttons, and an interactive page-flip reader.

== Installation ==
1. Upload the pdf-flipbook-library folder to /wp-content/plugins/.
2. Activate the plugin in WordPress.
3. Open PDF Flipbook in the WordPress admin to manage PDF documents and display settings.

== Shortcodes ==
[pdf_flipbook id="123"] displays one PDF attachment as a flipbook.
[pdf_flipbook_library] displays the PDF library.

Replace 123 with the attachment ID of a PDF in the Media Library.

== Reader size ==
Open PDF Flipbook > Display settings and adjust Reader size (50%–100%) to control the reader's maximum viewport width.

== Local dependencies ==
PDF.js and the page-flip engine are bundled under assets/vendor. The reader loads these files from this plugin; no runtime CDN dependency is intended.

Third-party license information is included alongside the bundled libraries:
- assets/vendor/pdfjs/LICENSE and subdirectory license files
- assets/vendor/flipbook-license

== Notes ==
The plugin uses browser ES modules for the reader. A modern browser with JavaScript enabled is required.
