# PixelClean

**[Launch PixelClean →](https://pixelclean-beta.vercel.app/)** · [Source repository](https://github.com/Tamanash-009/pixelclean) · Free, local-first, no sign-in

**Image privacy workbench — keep the image, not the extras.**

PixelClean is a small local-first web app that reads common metadata containers, decodes accepted raster images, re-encodes their pixels through your browser's canvas, and checks the actual output bytes. Before sharing an image, you can inspect what was detected, choose a format, resize it and download a new copy. No account, remote upload, server API or image history.

## Preview

![Desktop result with synthetic sample](docs/previews/desktop-result.png)

<img src="docs/previews/mobile-workspace.png" width="390" alt="Actual PixelClean mobile image inspection workspace" />

## Why it exists

Image sharing can inadvertently preserve descriptive fields, geolocation in EXIF or embedded creator metadata. PixelClean gives the user a narrow, understandable workflow with a clear before/after marker report. It is deliberately not a forensic anonymizer.

## Who it helps

| Audience | Practical benefit |
| --- | --- |
| Students and applicants | Prepare a photo or scanned image before attaching it to a form. |
| Content creators and community teams | Inspect and re-encode images before public sharing. |
| Everyday image sharers | Review recognizable metadata and download a separate copy while keeping the original unchanged. |

## Try it in 60 seconds

1. Open the [live app](https://pixelclean-beta.vercel.app/) and load the fictional demo or select a supported image.
2. Inspect the metadata marker inventory and choose the desired output format and size.
3. Re-encode, compare the output report, then download and independently inspect the copy before sharing.

## Features

- Inspect JPEG, PNG and WebP signatures and common EXIF/XMP/IPTC/text/ICC containers.
- Reject unsupported SVG, malformed/truncated containers, oversized pixel frames and known animation.
- Re-encode via browser Canvas, choose PNG, JPEG or WebP, resize without upscaling; JPEG composites transparency onto white.
- Verify the actual returned file's format and recognizable metadata containers, then download using a locally generated object URL.
- Demonstration uses original synthetic artwork with test text metadata.
- Installable PWA with offline shell and demo. Files stay in memory and reset on reload or explicit clear.
- Responsive, keyboard-friendly layouts, reduced-motion support, overview, first-use splash, and clear errors.

## Run locally

Requires Node.js 22+ and Python 3 for the development server. No npm runtime dependencies.

```sh
npm test
npm run build
npm run preview
```

Open http://127.0.0.1:4173. Serve from HTTPS or localhost for the service worker. Deployment: import into Vercel as a static app; `vercel.json` uses `npm run build` and `dist`. No database or environment variables.

## Architecture

![PixelClean architecture: seven browser-local transformation steps from raster input to download, plus service worker and offline static shell](docs/architecture.svg)

```mermaid
flowchart LR
  A[Local raster file] --> B[Signature and bounded container inspection]
  B --> C[Browser decode with orientation]
  C --> D[Canvas re-encode]
  D --> E[Inspect actual encoded bytes]
  E --> F[Marker review]
  F --> G[Local download]
  H[Service worker] --> I[Static app shell and synthetic sample]
```

The format parser is in `public/core.js`; browser orchestration in `public/app.js`; the build generates a content-addressed offline cache list. There is no data transmission endpoint. A deployment host may see ordinary page requests, never uploaded images from this app.

## Limits

This is a best-effort marker inspection and pixel re-encode, **not** full metadata removal or anonymity assurance. Other metadata containers, encoder-added data, color-profile information, details in the pixels, watermarks and steganography may survive. Output size/color/compression can change. Animation is rejected, and browser format support varies. 30 MB, 20 MP and 8192 px per side input limits bound memory pressure. Use an independently trusted specialist tool for sensitive workflows.

## Tests

`npm test` runs parser/model tests with real synthetic binary fixtures. `python3 tests/browser.py` exercises the actual built app with Chromium and Pillow; its dependencies are Playwright and Pillow. Set `CHROMIUM_PATH` if the executable is installed in a nonstandard location. No third-party services are required.

Verified in the current release: 17/17 Node parser/model checks, 23/23 actual Chromium checks and a successful production build. Browser checks include actual downloaded JPEG, PNG, WebP and independent Pillow metadata/alpha/orientation validation, offline cold reload and export, literal rejection of SVG and mobile widths 320, 390 and 768 px.

Hosted verification: all 11 deployed static assets are byte-exact to the tested build. Signed-out hosted Chromium at 390 px: actual synthetic PNG marker inspection and downloaded re-encoded PNG, then a cold offline reload and downloaded JPEG. Same-origin requests and no uncaught page errors.

No real user files or external endpoints are used in tests. Physical mobile install and cross-browser behavior require separate verification.

## License

MIT. No brand artwork, external assets or credentials.
