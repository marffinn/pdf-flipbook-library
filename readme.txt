=== PDF Flipbook Library ===
Contributors: openai
Tags: pdf, flipbook, pdf viewer, media library, shortcode
Requires at least: 6.0
Tested up to: 6.8
Requires PHP: 7.4
Stable tag: 1.1.5
License: GPLv2 or later

Turn PDF files in your WordPress Media Library into elegant flipbook cards with an interactive reader and download button.

== Features ==
* A dedicated, modern PDF Flipbooks admin screen.
* Upload/select PDF files using the native WordPress Media Library.
* A separate shortcode for every PDF attachment.
* Custom cover thumbnail selected from the Media Library on the PDF attachment edit screen.
* Brand palette controls, reader theme, animation speed/style, card shadows, cover style, and optional card elements.
* Responsive card design with Read the book and Download PDF buttons.
* Full-screen page-flip reader with navigation and keyboard controls.
* Live PDF loading manager with real download progress (when the server reports file size) and page-rendering progress.
* Search your PDF collection in the admin screen.
* Add a shortcode from the Media Library attachment row actions.

== Usage ==
1. Upload PDFs at Media > Add New, or open PDF Flipbooks in the admin menu and click Add PDF books.
2. Copy a book's shortcode, such as [pdf_flipbook id="123"].
3. Paste it into a page, post, or Shortcode block.
4. To set a custom cover, open the PDF in Media > Library, edit its attachment details, and use the Flipbook thumbnail panel to select an image.
5. Optional: customize the card title and description: [pdf_flipbook id="123" title="My Book" description="A short introduction."]

== Notes ==
The front-end reader loads PDF.js and StPageFlip from public CDNs when a page containing the shortcode is viewed. The PDF itself remains hosted by your WordPress Media Library. Make sure your site permits these external scripts and that your PDF files are accessible to visitors. Large PDFs may take time to render because pages are prepared for the flip animation. The reader shows download progress when PDF.js can determine the total file size, then switches to page-by-page rendering progress. If the server does not report a total size, the download phase remains indeterminate rather than displaying a misleading percentage.

== Privacy ==
This plugin does not send PDF files or visitor data to the plugin author. PDF.js and StPageFlip scripts are loaded from third-party CDNs when the reader is used; those providers may receive ordinary browser request metadata.

= 1.1.5 =
* Fixed loading panel remaining visible after the PDF has rendered.
* Enforced hidden-state visibility in the reader and synchronized the JavaScript visibility class.
