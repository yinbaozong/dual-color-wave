# Dual Color Print Studio

[简体中文](README.md) · [English](README.en.md) · [Open the studio](https://dual-color-wave.pages.dev/) · [Try the gray chart](https://dual-color-wave.pages.dev/?sample=chart) · [GitHub Pages mirror](https://yinbaozong.github.io/dual-color-wave/)

**How many shades can you print with two spools?** Put a photo on a standing frame or wrap it around a pen cup. Each layer uses one filament. The image controls how far each layer projects, changing how much of each color you see from the side.

[![Tests](https://github.com/yinbaozong/dual-color-wave/actions/workflows/test.yml/badge.svg)](https://github.com/yinbaozong/dual-color-wave/actions/workflows/test.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

| Cartoon frame | Portraits on cups | Upright portrait | Wrapped motif |
|:---:|:---:|:---:|:---:|
| ![Printed cartoon crowd](studio/print-crew.webp) | ![Two cups with the same portrait](studio/print-twins.webp) | ![Portrait in an upright frame](studio/print-portrait.webp) | ![Smiling faces around a cup](studio/print-cup.webp) |

These are photographs of real prints, cropped and brightened. In the studio, open **Real prints** and magnify a sample to see the layers. Filament, lighting and viewing angle affect the visible tones.

### Start with a small print

Open the [60 mm gray chart](https://dual-color-wave.pages.dev/?sample=chart), check the printer and nozzle, then export a 3MF. With a 0.4 mm nozzle, a 0.20 mm first layer and 0.28 mm regular layers, the 60 × 40 mm picture is 46 mm tall including its border. That makes 165 layers and an estimated 164 color changes. Check print time and purge volume after slicing.

Look straight at the 11 patches. How many can you distinguish? Keep lighting and filament constant. Change one setting at a time and compare the patches, shaded sphere and fine lines.

## From the demo to a first print

1. **Open the studio.** A frame and Monster Crew appear by default. Choose **Change photo** or drop an image in the editor. On phones, switch between the five tabs below the preview. On desktop, select the layer and color-change estimate to jump to print settings.
2. **Replace the model and image.** Drop a watertight STL, OBJ, or 3MF and a bitmap such as PNG, JPEG, BMP, or WebP. Color images are converted to grayscale and transparency is treated as white. Try Cylindrical for vessels and Front or Side projection for flatter objects.
3. **Adjust the layout and texture.** Left drag orbits, right drag pans, and scrolling zooms. Select the four-arrow tool to move the image directly. Gamma and contrast are visible in Image settings. Expand Position, size and rotation to adjust projection, offsets, scale, rotation and flips. Choose Smooth, Fine Ridge, Fur, Diamond, Scales, Pearls, Chevron, Checkerboard or Carbon Twill. Each preset has a swatch and a hover description.
4. **Choose two colors and export.** Color 1 represents the light parts of the image and color 2 represents the dark parts. Select Exported Mesh to inspect the generated geometry, then set up both filaments in your slicer.

![Simulated blend preview in the web studio](docs/images/studio-preview-en.png)

**Online processing and privacy**  Photo conversion and previews run in the browser. The first export or OBJ/3MF import loads the computation runtime from the same site. The studio keeps images and models on your device. The Cloudflare site uses [Web Analytics](https://developers.cloudflare.com/web-analytics/) for visits and page performance. For complex meshes, try a computer with more memory or run the local edition below.

## Choose a model and pitch

- **Vase and Pen cup** suit wraparound art. The 115 mm cup is about 90 mm across, with a 1.85 mm twisted wall and a 1.8 mm base. You can also upload a model.
- **Round vases** come in three profiles. [Tall](https://dual-color-wave.pages.dev/?vase=slim) is 150 mm high and 72 mm across for larger images. [Flared](https://dual-color-wave.pages.dev/?vase=bloom) is 164 mm high and 74 mm across, with a narrow neck. [Quilted](https://dual-color-wave.pages.dev/?vase=quilt) is 157 mm high and about 60.4 mm across with a raised diamond pattern. Each has a 2 mm base radial wall and 2.16 mm floor. Links open the plain model. Select Blend Preview to see the image. Disable spiral vase mode for alternating-color layers.
- **Frame** fits the image aspect ratio. Select a 60, 120, 150 or 180 mm long edge. A 3 mm border surrounds the image on each side. Only the front panel receives relief. Print upright. The panel is 3 mm thick and the frame is 4 mm thick. Photo frame projects enable a 5 mm outer brim by default. For generic files, enable it in your slicer.
- **Gray test chart** gives a repeatable comparison. Try the frame at 1 and 2.5 mm pitch with the other settings unchanged. Count distinguishable tones in the 11 steps, inspect sphere shading and compare horizontal and vertical bars. This is a relative test, without photometric calibration.
- **Fine Ridge** offers 1, 1.4, 1.6 and 2.5 mm pitches with a 0.4 mm nozzle. Start at 1.4 mm for a photo. Pitch controls the distance between peaks. Choose Smooth to remove the periodic ridges.
- **Carbon twill** starts at a 4.8 mm repeat, 1.2 mm cells and 0.8 mm relief. Try a 3.2 mm repeat for a tighter weave. Type directly into the numeric fields.

### Tall frames and image orientation

For portrait photos, choose Sideways · 90° so the frame stands on its long edge. The studio rotates the image with the frame. Turn the finished print upright afterwards. Above 150 mm overall height, four breakaway braces extend 16 mm forward and back. Each is 2.2 mm thick and 32 mm tall. A 0.8 mm gap separates the brace from the frame except at six small tabs, including one at the top edge. Snap the tabs after cooling or turn the braces off before export.

For filming, try a rounded storage box with a portrait, a cylindrical lampshade with a skyline or a curved desk sign with a silhouette. Continuous walls keep subjects legible across viewing angles.

### Where the picture works best

Choose tall walls, cylinders or gently curved surfaces. At a 0.28 mm layer height, one light–dark pair occupies 0.56 mm. A 40 mm picture has room for about 71 pairs. Horizontal top faces, tiny lettering, perforated walls and steep overhangs are poor candidates.

## Slicer setup

| Export | How to import | What to check |
| --- | --- | --- |
| **Generic 3MF + two STLs** | Use your printer's slicer preset. This option works with the generic workflow for Creality and other brands. If the slicer drops the 3MF color assignments, import both STLs together as two parts of one object and assign the filaments individually. | Set both layer heights manually. Preserve the scale, orientation, and relative position of the parts. |
| **Bambu Studio project** | Open as a project and verify light filament 1 and dark filament 2. | Verify the printer and process settings in the slicer. The local Windows studio can read saved Bambu Studio presets. Recheck both layer heights after changing the process preset. |

The web studio starts with A1, a 0.4 mm nozzle and 0.28 mm layers. Choose from the bundled printer catalog and select the nozzle separately. Models include the A1 mini, H2D, H2S and X2D. Your browser remembers the selection. Web profiles update with site releases. The Windows app reads installed profiles at startup.

Bambu projects enable Arachne and a wipe tower with a nominal 0.5 mm width for the 0.4 mm nozzle. For photo frames, outer wall, inner wall and travel speeds are capped at 80, 200 and 500 mm/s respectively. Default acceleration is capped at 5000 mm/s². Lower preset values take precedence. Other models use the selected preset speeds and acceleration. Generic exports use your slicer settings.

With a 0.4 mm nozzle the default is **0.28 mm regular layers and a 0.20 mm first layer**. Match these in the slicer, disable adaptive layers, and place the base on the build plate. Supported heights depend on your nozzle. If you change a height, export again so the slice planes stay aligned with the color boundaries.

Slice a small sample first. Inspect the filament preview for thin walls, overhangs, and the number of switches. Alternating layers can increase print time and purge waste. Your printer and slicer need a way to switch materials, such as an automatic filament feeder or dual extrusion.

## Seams, nozzles and short paths

**Place one image or repeat it.** Single centers the image facing the camera and fades the margins to white. Invert also reverses the background. Tile rounds to a whole number of copies per turn, so 32% horizontal scale gives three copies. It blends the outer 7% at each edge, including the last join. Very different edges can ghost. Use Single for portraits or lettering. Original tiling retains the previous repeat behavior. The slicer controls the separate Z seam.

**Match your physical nozzle.** Selecting 0.2, 0.4, 0.6 or 0.8 mm scales relief, pitch, pitch presets and line width by the change in diameter. First and regular layer heights follow the new nozzle recommendations. Regular textures support relief up to five times the nozzle diameter. Fur allows up to 3 mm with the 0.4 mm nozzle and 4 mm with the 0.8 mm nozzle. Higher relief can cause overhangs. Fine-tune after selection. Bambu projects include the diameter. The local studio looks for a matching printer variant. Check hardware, line widths and process before slicing.

The starting values below assume a **0.4 mm nozzle**. The detail view uses a grayscale ramp on a straight wall. The dashed line in the cross section marks the original wall. The peak measurement describes sample geometry. Actual sag depends on speed, material and cooling.

| Preset | Relief (mm) | Pitch (mm) | Roundness | Droop | Smoothing |
| --- | ---: | ---: | ---: | ---: | ---: |
| Smooth | 0.6 | — | — | — | 45% |
| Frame Fine Ridge | 0.6 | 1.0 | 75% | — | 25% |
| Fine Ridge | 0.6 | 1.6 | 70% | — | 45% |
| Fur / Apply thin cup settings | 0.8 | 4.8 | 35% | 85% | 45% |
| Checkerboard | 0.6 | 5.6 | 70% | — | 45% |
| Carbon Twill | 0.8 | 4.8 | 70% | — | 45% |

**Choosing a texture.** Smooth peaks at 61% of the setting, about 0.37 mm for 0.6 mm relief. Fine Ridge uses continuous lines for photos. Fur staggers and tapers individual tufts. Chevron forms zigzags and Checkerboard alternates raised squares. Periodic textures start at 20°. Switching models may retain your existing settings.

**Overhang slowdown** follows the Bambu process by default. If the speed preview shows repeated slowdowns, try Disable overhang slowdown on a small sample and check for sagging. Frame speed and acceleration limits still apply. For generic exports, adjust this in your slicer.

**Inspect the sliced paths by feature type.** For sharp turns along a continuous wall, increase pitch. Smoothing is set by the preset. A circular Gaussian filter smooths the added relief relative to nozzle diameter, softening fine details. Isolated strokes between walls can be gap fill, solid infill or floating shells. For thin vessels use Apply thin cup settings in Bambu mode to select Arachne and the Fur recipe. Try two wall loops in the slicer. Filter tiny gap fills sets a threshold of twice the nozzle diameter for gap fill only. It may leave voids. Leave it off for sealed or load-bearing parts. Print a small test before using deep relief.

## How the algorithm works

1. **Compute horizontal cross sections.** A Z-range index narrows each cut to the triangles that cross it. The resulting segments form closed polygons that retain the holes and solid areas of the original section.
2. **Project and sample the image.** Exterior contours are resampled at even arc-length intervals. Cylindrical projection uses angle and height. Planar projection uses X or Y and height. Image orientation, inversion, gamma, and contrast yield the adjusted grayscale value $g$.
3. **Modulate the contour.** The light bands use $g$ as their relief weight, and the dark bands use $1-g$. Fine Ridge uses a sinusoid with a half-cycle offset between the two colors. Other presets modulate the wave with height. Weave, for example, shifts the peaks from side to side. Grayscale controls the magnitude, while spacing and tilt control the pattern. The contour moves along the outward normal. The program reduces the offset if the contour self-intersects.
4. **Group and export the geometry.** Each section is triangulated and extruded between its layer boundaries. Bands of the same color become one part. The two parts are packaged as a 3MF and can also be downloaded separately as STL files. The slicer generates the final toolpaths and filament changes.

The apparent blend comes from the changing proportion of each color visible from the side. Viewing angle, filament, nozzle, and line width affect the result. Blend Preview is a simulation. Exported Mesh and sliced previews show the generated geometry and toolpaths. Features smaller than a layer can disappear, and planar projections affect both sides of the model. Fur uses staggered peaks and ordinary planar slicing.

### Monochrome prints

Black & white resets the layer heights and tone controls. Assign each color to a separate nozzle on dual-head printers. Thin layers may darken the print. Compare tones straight on and try gamma 0.85 if needed. Only use 0.32 mm layers when supported. Raised lines hide adjacent colors at different angles. See [Reiner et al.](https://cg.ivd.kit.edu/publications/2014/DCM/DualColorMixing.pdf#page=2).

### Common adjustments

| Setting | Effect |
| --- | --- |
| Relief height | Larger offsets can make the texture and tonal differences stronger. They can also produce overhangs or rough edges. |
| Peak roundness and fur droop | Roundness broadens peaks. Droop tapers the fur tufts downward across layers. Both can be adjusted independently of spacing and relief height. |
| Texture spacing and tilt | Set the density and direction. Fine Ridge starts with 1.6 mm spacing and 0.6 mm relief. |
| Gamma and contrast | Gamma below 1 lightens midtones, above 1 darkens them. High contrast can clip subtle tones. |
| First and regular layer heights | These define the Z boundaries of the generated geometry. Match them in the slicer. |

## Local use and development

Requires Python 3.10 or later. On Windows, you can double-click [启动UI.bat](启动UI.bat) after installing dependencies.

```bash
git clone https://github.com/yinbaozong/dual-color-wave.git
cd dual-color-wave
python -m pip install -r requirements.txt
python wave_gui.py

# Generate an example with the same heights as the web studio.
python dual_color_wave.py --demo --first-height 0.20 --layer-height 0.28
python dual_color_wave.py --help
python -m unittest discover tests -v

# Build and serve the static site.
python scripts/build_pages.py _site
python -m http.server --directory _site
```

[dual_color_wave.py](dual_color_wave.py) and [studio/sections.py](studio/sections.py) contain the geometry code. The online studio runs the same algorithm with Pyodide in a Web Worker. The CLI also supports `--layers-per-color` to group several layers into each color band, reducing the number of switches and widening the vertical color bands.

### Testing and deployment

The build verifies the runtime and package digests. Publish only `_site/`. GitHub Pages follows the main branch. Cloudflare Pages uses a separate direct upload. To check photo input, mobile controls, cancellation, retry and 3MF output in Chromium, run the optional browser test after building.

```bash
python -m pip install playwright
python -m playwright install chromium
python scripts/check_pages.py
```

## References and related tools

- Tim Reiner, Nathan Carr, Radomír Měch, Ondřej Šťava, Carsten Dachsbacher, and Gavin Miller. *Dual-Color Mixing for Fused Deposition Modeling Printers*. Computer Graphics Forum / Eurographics 2014. The paper combines alternating materials with small geometric offsets and describes cross-layer projection and relaxation. This project borrows the geometric mixing idea and uses its own sectioning and image-sampling pipeline. [Paper DOI](https://doi.org/10.1111/cgf.12319)
- Tim Kuipers, Willemijn Elkhuizen, Jouke Verlinden, and Eugeni Doubrovski. *Hatching for 3D Prints: Line-Based Halftoning for Dual Extrusion Fused Deposition Modeling*. Computers & Graphics 74, 2018. It discusses alternating filament layers and varying the apparent line width with contour offsets. [Paper DOI](https://doi.org/10.1016/j.cag.2018.04.006)
- *Prusa ColorMix Shading* is a related open-source tool that uses virtual lights to calculate shading for the Prusa ColorMix workflow. In Dual Color Wave, the imported image drives the outer geometry and the visible proportions of the two colors. [Project repository](https://github.com/prusa3d/ColorMix-Shading)

Released under the [MIT license](LICENSE).
