# Developing Ascent

[Project overview](../README.md) · [Campaign settings](../src/config.js) · [Tests](../tests)

## Setup

The browser uses native ES modules, the checked-in Three.js runtime and local assets. You can run the application and the Node test suite without installing packages. Use Node.js 20 or later. The automated workflow uses Node 22.

Install the optional developer tools once from the project root with `npm ci`. The lockfile pins the build, formatting, canvas and validation tools.

| Command | Effect |
| --- | --- |
| `npm run dev` | Serve the source at a loopback address. Set the PORT environment variable to choose a port. |
| `npm test` | Check geometry, animation timing, software projection, file paths and bag state using Node's test runner. |
| `npm run format` | Format application code, styles, HTML, tests and scripts with Prettier. |
| `npm run model:export` | Regenerate the textured GLB from the source mesh and image atlas. This replaces the checked-in model. |
| `npm run model:check` | Validate the binary file with the Khronos glTF validator. |
| `npm run vendor:sync` | Refresh both local Three.js modules and the accompanying license from the installed package. |
| `npm run build` | Replace the generated dist folder with a minified static release. |
| `npm run preview` | Serve the most recent production build. |
| `npm run check` | Verify formatting, run tests, validate the GLB and build the release. |

## Application flow

[main.js](../src/main.js) owns navigation between home, film, summit, lookbook and product. It delegates the camera to [timeline.js](../src/animation/timeline.js) and the interactive turntable to [studio.js](../src/ui/studio.js). The film is rendered in the browser. There is no external video to host.

- [eagle.js](../src/animation/eagle.js) builds a relief surface and passes pointer input to the [vertex and fragment shaders](../src/graphics/eagle-shaders.js).
- [optics.js](../src/animation/optics.js) calculates the separate responses of the head and gaze. The eye selected at entry sets the pivot of the camera. The same lens values set the iris radius, aperture and clip mask around the clothing rail.
- [cornea.js](../src/graphics/cornea.js) renders the curved eye, shifts its reflected skyline and resolves iris detail. [software-optics.js](../src/graphics/software-optics.js) provides a CPU projection when WebGL is unavailable.
- [runway.js](../src/animation/runway.js) calculates the motion of the camera and hangers. The hero garment uses the detailed mesh. The other garments share a lighter mesh. The software renderer can switch to a 344-triangle silhouette when a garment projects to less than 195 pixels. When sustained slow frames trigger a lower rendering resolution, pausing restores fine detail.
- [pattern.js](../src/graphics/pattern.js) describes the garment cross sections. [garment.js](../src/graphics/garment.js) constructs the body, hood, sleeves, folds and zipper.
- [textures.js](../src/graphics/textures.js) combines the front, back and side references in a 2048 × 1024 texture atlas. Rendering in the studio and exporting to GLB use this same code.
- [dye.js](../src/graphics/dye.js) derives a one-channel lighting map from the black garment and protects the panels, chest lettering and hardware. The studio uses a single reusable texture for colour changes. The runway keeps its original texture.
- [software-renderer.js](../src/graphics/software-renderer.js) projects the garment triangles with a depth buffer when a WebGL 2 context cannot be created.

The [GLB](../models/ascent-hoodie.glb) is a separately editable visual reconstruction with a 12-second turntable animation and four embedded fabric finishes. Tools supporting `KHR_materials_variants` expose the palette directly. Other viewers show Black by default. You can import it in Blender with the glTF 2.0 importer. The website builds the mesh directly from JavaScript, so it does not download the GLB. To update both versions, edit the source geometry and run the exporter. Preserve any manual changes to the model separately before regenerating it.

## Camera and textile calibration

The camera starts at one of two measured pupil centres in the 1448 × 1086 eagle. The macro image is 1672 × 941, with a centre at (832, 456) and a source pupil radius of 141 pixels. When replacing these assets, update the eye coordinates, CPU projection, shader and corresponding continuity tests together.

To edit a finish, change `colours` in [config.js](../src/config.js). Keep each ID stable for saved selections. `swatch` supplies the button colour and `rgb` is the lit midtone of the dyed fabric. Black retains the original texture. Run `npm run model:export` and `npm run check` after changing the palette or geometry so that the separate model stays in sync.

## Bag behaviour

[bag.js](../src/state/bag.js) stores the colour ID and size in each line key. It recognises the original size-only records in `epi.ascent.v1`. The confirmation is a local snapshot of valid lines. It cannot verify availability or reserve anything. Only locally configured choices are accepted when the page restores its state. The UI provides a selectable copy fallback and a direct download of a UTF-8 text file.

## Editing imagery

Keep the existing artwork alignment when replacing images. The photo viewer and model cutouts use 1122 × 1402 front and back portraits. The garment atlas projects the print and chest mark from those same coordinates. The combined studio image is 1536 × 1024 and the sleeve reference is 1024 × 1536.

If framing changes, update the photo crop coordinates in [config.js](../src/config.js), the two portrait masks in [index.html](../index.html) and the atlas mapping in [textures.js](../src/graphics/textures.js). Light colour values used for the scene are in the configuration file. The matching interface palettes are in [base.css](../src/styles/base.css).

## Shipping changes

Publish edits directly from the repository root on GitHub Pages. For another static host, run `npm run build` and upload the contents of `dist/`. This release contains one JavaScript bundle, one stylesheet, only the browser assets and their license notices. Editing files in `dist/` is temporary. Every build recreates the folder.

Before sharing the link, load the page from its actual project subfolder and try the film, both photo views, the rotating hoodie and a size selection. Test a small portrait screen and a desktop screen. Use HTTPS on the public site for clipboard support. If clipboard access is unavailable, the bag provides selectable text.

## Third-party notices

The Three.js runtime is pinned to 0.171.0 and distributed with its [MIT license](../vendor/three/THREE-LICENSE.txt). The local font files include their original notices for [Manrope](../assets/fonts/manrope-LICENSE.txt), [Archivo](../assets/fonts/archivo-LICENSE.txt) and [Instrument Serif](../assets/fonts/instrument-serif-LICENSE.txt). Keep those notices with redistributed files.

The branch supplied the IEEE EPI SB logo and product references. The campaign illustrations and 3D garment were created for this project. The dependency licenses do not grant rights to those brand assets.
