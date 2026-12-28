# ASCENT · IEEE EPI Student Branch

**Drop 01 / The Art of Innovation**

An interactive lookbook for the black Ascent zip-up. Follow the eagle into the runway, switch between the two models and rotate the garment to explore the mountain panels, circuitry and chest mark.

<p align="center">
  <img src="assets/images/ascent.webp" alt="Ascent hoodie with the eagle print at left and the full zip at right" width="720" />
</p>

[Run locally](#run-locally) · [GitHub Pages](#github-pages) · [Development guide](docs/development.md) · [3D model](models/ascent-hoodie.glb)

## Run locally

Extract the whole archive. Keep the folders beside `index.html`. The browser loads separate JavaScript modules over HTTP.

- **Windows** — Double-click `START_WINDOWS.bat`. It uses Node.js 20+ or Python 3.8+. If the browser stays closed, open the address shown in the terminal.
- **Any system with Node.js 20+** — Run `npm run dev` from this folder. Open the printed address, normally `http://127.0.0.1:8080/`. No package installation is required for preview.
- **Python alternative** — Run `python3 -m http.server 8080 --bind 127.0.0.1` in this folder and open `http://127.0.0.1:8080/`.

Refresh the browser after saving a change. Stop the local server with **Ctrl+C**.

## GitHub Pages

1. Unzip the project and open the **ieee-epi-ascent** folder.
2. In a new GitHub repository, choose **uploading an existing file** or **Add file → Upload files**. Drag the contents of the extracted folder into GitHub. Keep `index.html`, `src/`, `assets/` and `vendor/` at the top level. Upload all the other project files too if you want the full development repository.
3. Commit to `main`. Check that the top-level file list shows `index.html` directly. The ZIP itself is only for transport.
4. Under **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/(root)**, then **Save**.
5. Open the link displayed by GitHub Pages when deployment finishes. Test **Replay**, **Lookbook** and **3D view**.

The relative links work under a project URL such as `https://YOUR-ACCOUNT.github.io/ieee-epi-ascent/`. GitHub Free uses a public repository for this setup. Publish only material you are comfortable making public. Use Git or GitHub Desktop to preserve hidden files if your browser skips them. The optional checks in `.github/workflows/check.yml` do not publish the site.

See [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [usage limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). This is a student branch showcase. Choose a host that permits commercial activity if you use the campaign primarily to facilitate purchases.

## Where to edit

| Task | Source |
| --- | --- |
| Change the product name, size choices, lighting or photo crops | [src/config.js](src/config.js) |
| Edit campaign text and page structure | [index.html](index.html) |
| Adjust styling or responsive layouts | [src/styles](src/styles) |
| Change camera movement, scene timing or snow | [src/animation](src/animation) |
| Edit the hoodie shape, texture mapping or shaders | [src/graphics](src/graphics) |
| Change the lookbook, bag or 3D controls | [src/ui](src/ui) |
| Adjust local selection rules | [src/state/bag.js](src/state/bag.js) |
| Replace campaign images | [assets/images](assets/images) |

## Visitor controls

| View | Controls |
| --- | --- |
| Opening | Scroll, swipe up or use the down arrow. Select Jade, Glacier or Crimson. Press F to hide or restore the controls. |
| Film | Pause, scrub the timeline or skip to the mountain scene. |
| Mountain | Drag the scene, switch models with Front and Back, or enter the 3D view. |
| Studio | Drag to rotate, pinch or double-click to zoom, or turn on automatic rotation. Focus the hoodie for arrow keys, plus, minus and Home. |
| Lookbook | Filter images, choose a photo, tap to zoom and drag to inspect details. |

The site respects reduced-motion preferences. Selecting **Replay** explicitly plays the film. Browsers without WebGL 2 can use the included software renderer.

## Before launch

Confirm the sample sizes with the branch. The bag stores selections in the visitor's browser when storage is available. **Copy selection** prepares text for the visitor to share. No order, payment or visitor data is sent to a backend.

The repository contains the optimized images used by the site, a separate textured GLB and the complete application source. The original working artwork and uncompressed production files are kept out of the web project. See [development and credits](docs/development.md) for builds, tests and licenses.
