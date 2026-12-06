# Paper Studio
An offline-first toolkit for PDFs, images, and everyday utilities. No account, upload, telemetry, or network requests are needed for processing.

## Use it
Open **paper-studio.html** in your browser (download the file first if viewing it on GitHub). Use the included example PDFs to try both modes without using any personal documents.

- **Merge PDFs**: add two or more PDFs, arrange files or use the page thumbnails to interleave individual pages across files. Drag a page onto another page to insert it before that page, or choose Move… for an exact target or output position. Reset page order restores the original file grouping.
- **Split / Extract**: enter page numbers or inclusive ranges (for example, `1–3, 5`). Download a single combined PDF, a PDF per comma-separated group, or one per page. Use thumbnails to identify the pages; output order follows what you enter. Repeated pages are permitted.

- **Organize Pages**: open one PDF, reorder with the thumbnails or page buttons, rotate pages, duplicate them, or remove them. Undo edits, reset the original order and rotation, and export a new copy.

- **Compress PDF**: use Keep selectable text and links for non-rasterized repacking and compression of compatible embedded images (transparent images and masks are preserved), or flatten scanned PDFs with High, Balanced, or Small quality. Set an optional decimal MB target. The tool shows the original size, result size, savings, and whether the target was met. Flattening removes searchable/selectable text, links, forms, and digital signatures. Use the original for signed documents.

- **Annotate PDF**: preview each page, place text or a note callout, or drag to add a highlight, arrow, rectangle or oval. Choose color, move between pages, undo marks, and export a new copy. Marks become visible page content, not editable reader comments. This is not redaction or an existing-text editor.

- **Numbers / Watermark**: preview and apply numbers, a text watermark, or both. Each has its own page ranges. Numbering counts selected pages in document order, starting at the number you choose. Change position, watermark color, opacity, and font size (6–300 pt, or Auto) before export.

- **Edit PDF Text (preview)**: replace supported text fragments in place and see the actual edited PDF before downloading a copy. The editor detects supported text fragments, readable but unsupported text, and pages with no selectable text. It supports plain ASCII in direct page text using standard fonts and certain embedded TrueType subsets when the original glyphs can be verified. It does not OCR scans, edit most embedded/custom fonts, reflow paragraphs, or redact confidential text.

- **Fill & Sign**: fill supported standard PDF form fields and place a typed or drawn visible signature, or add text to a static form. Existing certificate signatures and XFA forms are not supported. This tool does not issue a digital certificate.

- **PDF to Image**: convert all or selected pages to PNG or JPG. Choose a 1×–4× scale and JPG quality. Download individual pages or one ZIP. Exports are limited to 80 pages and 160 MB per batch.

- **PDF to Word**: export selectable text as editable .docx, with basic sizing and source-page breaks. Choose specific pages or all pages. Image-only pages are labeled in mixed exports; no OCR, images, or reconstructed table and column formatting.

Original files stay unchanged. Password-protected PDFs are not supported; uncommon fonts may not render exactly in previews; advanced features such as document-level bookmarks, interactive form behavior or signatures may not be preserved in the new PDF.

## Images, simplified.
Use the **Image tools** workspace to resize an image by pixels, change quality or try for a target file size, and convert to JPG, PNG or WebP. Compare both previews and actual file sizes before downloading. PNG and WebP retain transparency; JPG exports with a white background. HEIC input depends on the browser’s native decoder. Nothing is uploaded.

**Crop, rotate & flip** supports free or preset ratios, draggable crop corners, exact pixel coordinates, 90° rotations, and both flip directions. The crop follows the chosen area when you rotate or flip. Export as PNG, JPG, or WebP.

**Images to PDF** combines up to 40 photos or screenshots into a PDF. Reorder or remove thumbnails and choose Letter, A4, or pages sized to the individual images. Each image is centered, never cropped or stretched. All processing stays in your browser. Embedded WebP rotation and mirror tags are applied to both the thumbnail and the PDF. Run the orientation tests with `node test-webp-orientation.cjs`.

**Blur & Cover** applies blur or opaque rectangles to a fresh image. Use a solid cover for private details. Check the export before sharing; editing does not alter the original.

**Image Watermark** adds editable-before-export text or an uploaded logo, with size, corner/center positioning and opacity controls.

**Inspect & Remove Metadata** checks common metadata in supported raster formats and saves a freshly encoded copy. It does not hide visible details or promise anonymity. Re-encoding may change compression or color handling.

**Batch Resize & Convert** applies one size and output format to up to 40 images. Fit within a box without changing proportions, keep the originals’ dimensions, or set exact width and height. Download JPG, PNG, or WebP copies in one ZIP. Files that cannot be decoded or exceed the limits are listed separately.

**Extract Text from Image** reads English printed text from a screenshot or photo. Compare it with the source preview, edit it, then copy it or save a plain-text file. Review important values, especially prices and item numbers. It does not reconstruct tables or read handwriting reliably.

## Utilities, simplified.
**Unit converter** works offline, shows the result for every unit in the selected category as you type, and lets you copy one result or the whole table. It covers length, mass, temperature, digital storage (SI and IEC), speed, area, volume (US and Imperial), time, pressure, energy, power, and angles. Results are displayed to up to 12 significant digits.

**QR Code Generator** makes offline QR codes from links or plain text (up to 1,000 UTF-8 bytes). It previews the code as you type and exports PNG or SVG. Anyone who scans a code can read its contents. The vendored QR implementation is qrcode-generator 1.4.4 (MIT).

**Compound Interest Calculator** projects a CAD balance, cumulative deposits, and interest by year. Enter a nominal annual rate, compounding frequency, and optional start- or end-of-month contributions. A mathematically equivalent monthly growth rate is used for contributions. This is a fixed-rate projection before taxes, fees, and inflation. Run the projection tests with `node test-interest.cjs`.

**Loan Calculator** estimates a fixed-rate CAD loan with monthly payments. It supports monthly or semiannual interest compounding, optional extra monthly payments toward principal, payoff and interest savings, and a payment-by-payment breakdown. Its estimates exclude fees, insurance and prepayment penalties. Run the tests with `node test-loan.cjs`.

**UPC-A Barcode** calculates the final check digit from 11 digits or validates a full 12-digit UPC-A while retaining leading zeroes. Copy the digits or export a scannable PNG/SVG. Check-digit validation cannot verify product registration or print quality. Run the tests with `node test-upc.cjs`.

**Date & Time Calculator** counts elapsed calendar days and weekdays, adds or subtracts days, and converts local clock times between zones using the browser’s installed time-zone rules. It flags skipped and repeated daylight-saving times. The Age Calculator mode reports calendar years, months, days and total days as of today or a selected date; it uses the last day when a month has no matching birthday date. Weekdays exclude weekends, not holidays. Tests: `node test-datetime.cjs`.

**Vacation Days Calculator** (under Date & Time) totals vacation to book in an inclusive range on a Monday–Friday schedule, excluding weekends and provincial statutory holidays. Covers all ten provinces plus federal labour standards for 2026–2028. Employer dates can be overridden and optional next-weekday substitutes are labelled estimates. Quebec supports its employer-selected Easter holiday. Sources are linked for each jurisdiction. Run `node test-vacation.cjs`.

**Split Bill Calculator** adds entered taxes and a before- or after-tax tip, then splits the CAD total evenly or proportionally by each person’s subtotal. Shares add up to the exact cent. Run `node test-split-bill.cjs`.

## Roadmap
1. Merge PDFs and Split / Extract (current).
2. Organize Pages, plus cross-document Merge and Split thumbnails (current).
3. Compress PDF and Annotate (current).
4. Page Numbers / Watermarks and Edit Existing Text preview (current).
5. Fill & Sign and PDF to Image (current).

## Rebuild
Download npm's `pdf-lib@1.17.1` package; extract its `package/dist/pdf-lib.min.js`. Download npm's `pdfjs-dist@4.10.38` package and extract its `package/legacy/build/pdf.min.mjs` and `package/legacy/build/pdf.worker.min.mjs` files. In a separate directory, run `npm pack tesseract.js@6.0.1 tesseract.js-core@6.0.0 @tesseract.js-data/eng@1.0.0`. Leave the three OCR archives intact. Run `python3 build.py PATH_TO_PDF_LIB_MIN_JS PATH_TO_PDFJS_MJS PATH_TO_PDFJS_WORKER_MJS PATH_TO_OCR_ARCHIVE_DIR`. The generated HTML embeds the engines, English OCR model, and licenses; it does not use a CDN.

Run the core tests with `node test.cjs PATH_TO_PDF_LIB_MIN_JS` `node test-batch.cjs`, and `node test-units.cjs`.

Run the QR checks with `node test-qr.cjs`. For independent round-trip decoding, extract `package/dist/jsQR.js` from `npm pack jsqr@1.4.0` and pass its absolute path as the first argument.

### Fonts (Utilities)

Compare sixteen bundled open fonts with editable sample text, size, weight and colour. Six are openly licensed brand typefaces; other looks are clearly marked as independent alternatives. Added references include Coach, Facebook, Instagram, Burberry and Ferrari. Copy CSS or save the design as a PNG. This does not replace fonts inside a PDF or document. Fonts and sample text remain local; font copyright notices and source checksums are in `fonts-assets/` and in the generated HTML. WOFF copies preserve every original font table, apart from the standard recomputed SFNT checksum in the header.
