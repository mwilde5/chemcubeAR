# ChemCube AR

Hold a printed paper cube up to a phone camera. On screen it becomes a white University of Plymouth Chemistry box, and the molecule it stands for rises out of a glowing top, turning as you turn the cube.

**Viewer:** https://mwilde5.github.io/chemcubeAR/
**Print cubes:** https://mwilde5.github.io/chemcubeAR/print.html

## Using it

1. Open the viewer on a phone, or scan the QR code on the bottom of any cube. The page asks for camera access the first time.
2. Point the camera at a cube. The page reads which cube it is from the tags and shows its molecule rising out of a virtual box, with the name underneath. Up to **four cubes** can be in view at once, each with its own molecule and a name chip.
3. **Tap Calibrate** (top right) once on each phone. Hold a cube so two or three faces show and turn it slowly for a few seconds. The app works out that phone's camera field of view from the cube's shape and remembers it. This makes tracking steadier, especially at angles.
4. **Swipe** to turn a molecule, **pinch** to resize it, and **tap** it for a short description, its molecular formula and molar mass.
5. Use the button at the bottom left to switch between the front and back cameras. The front camera and laptop webcams show a mirror image, like a selfie, but molecules keep their true handedness.
6. Tap the big round button for a photo, or the red button to record up to a minute of video. Captures include the molecule's name and "Follow for more @plymchem". **Save or share** opens the phone's share sheet.

Tips fade in the first time the app is used on a phone (settings → *Show tips again*). Hold the cube by its edges, use matte card rather than glossy paper, and give it good, even light.

After the first visit, the viewer also works offline or on patchy Wi-Fi, for any molecules already viewed on that phone.

## Branding

The `brand` section of `molecules.json` sets the subject name, the logo and the ranking lines shown on all four sides of the virtual box. Each ranking has its wording and an italic source line, and any "1st", "2nd" and so on is picked out in gold. Update the years or wording there and the box changes. The printed cube carries the same logo and subject name on its bottom face, under the QR code.

## Printing cubes

Open `print.html`, tick the molecules you want and download the PDF (one page per cube). Print at 100% / "Actual size", ideally on 160–220 gsm card. Cubes can be up to 65 mm on A4, 64 mm on US Letter and 94 mm on A3; the name and print details sit in the space beside the net so it can use the full page height. Cut the solid lines, fold the dashed lines with the print outside, and glue the tabs inside. Use the 50 mm bar on each page to check the printer hasn't rescaled it. Each page also has four numbered steps in the spare space around the net (make, scan, open, explore), an arrow to the QR code and a small drawing of the cube in use.

By default the bottom face carries a QR code that opens the viewer with that cube's molecule ready, with the logo and subject name underneath. You can choose a sixth tag instead, which drops the logo.

Tick **Lanyard tab** to add a tab with a hole on the free edge of the base, for hanging the cube from a lanyard or keyring. The tab lies flat with the base, so the cube still stands up and no tag is covered. Fold it in half along the dashed line, glue the halves together and cut out the hole, so it is two layers thick. It needs room at the bottom of the page, so the largest cube drops to 57 mm on A4 (58 mm on US Letter, 86 mm on A3).

## 3D-printing cubes

`print3d.html` makes a solid cube for a multi-material printer. The body is white, and the tags, QR code and an optional logo with text (on the bottom face, under the QR code) are inlaid flush with the surface. Choose a molecule, the edge length and the logo options, check the 3D preview, then download:

- a **3MF**: one object made of coloured parts. Assign a filament to each part in Bambu Studio, Orca or PrusaSlicer.
- **STL files** (one per colour) as a fallback. Load them together and treat them as one object with multiple parts.

The black is at least 1 mm thick (1.2 mm by default). On the side faces it prints as a thin vertical wall, and anything under about 1 mm is only one or two nozzle lines: slicers print that patchily or drop it, and a tag without its black outline can't be detected. Tick **Textured** to set the black 0.2–1 mm below the white surface; it keeps its full thickness underneath. It's limited to 1 mm because deeper pockets hide the black when the cube is tilted. The base always stays flat, and no supports are needed. The logo can be black only, or split into up to three extra colours taken from the image. The tag layout matches the paper cubes, so printed cubes track the same way at any size. The files already sit with the bottom face (QR code and logo) on the plate.

### Card cubes

Under **What to make**, `print3d.html` can also make a card cube: one shared 50 mm body with a card that slides into its top, so changing the molecule only means printing a new card. The shapes are those of the *ChemCube with swappable molecule card* design, so cards made here fit bodies made here.

- **Cube body for cards**: side tags 576–579 (cube 97) on every body, the base QR code (it opens the viewer with `?cube=97`) and logo, and the card slot: 45° rails, a click strip with a bump, and a key at the back so the card only goes in one way round. Print it standing on its base with 5 walls, the purge tower on and supports off.
- **Card**: pick any molecule. The card's top carries that molecule's own top tag, 6(N−1)+4 (aspirin is 4, (R)-carvone 22), and its name is engraved underneath. It's 3.8 mm thick, with a 0.25 mm gap each side in the slot. The file sits tag side down. Tick **Sealed pocket** for a 26 mm pocket 1.2 mm above the underside; pause the print at 2.8 mm (layer 14 with 0.2 mm layers), drop in a thin 25 mm NFC sticker and resume, so the sticker is sealed in.

In the viewer, the body has no molecule of its own. It takes the molecule from the card in its slot, tracks all five tags as one cube and remembers the card when it turns out of sight, changing only when it sees a different card in the slot. Until it has seen a card it says "Turn the cube to show the card". A loose card works on its own too: lying on the table or held up, it shows its molecule with the box standing on the card. Standalone cubes work as before, alongside card cubes. A cube's top tag seen on its own counts as a loose card unless that cube's sides were in view in the last 2 seconds, so a standalone cube first seen from directly above shows its box standing on top until a side comes into view. Card bodies are listed in `molecules.json` as `"cardBodies": [97]`; don't give cube 97 a molecule.

## Adding a molecule

1. Put a single-file `.glb` model in `models/`. Files that use separate texture or `.bin` files won't load. Any size or orientation is fine, because the viewer centres the model and scales it to fit the cube.
2. Add an entry to `molecules.json` with the next free cube number. `info` is the short line under the name, and `formula`, `mass` (g mol⁻¹) and `description` appear when the molecule is tapped:
   ```json
   { "cube": 15, "name": "Caffeine", "info": "Coffee and tea", "file": "models/caffeine.glb",
     "formula": "C8H10N4O2", "mass": 194.19, "description": "The stimulant in coffee, tea and cola." }
   ```
3. Print that cube from `print.html`, or print its card for a card cube from `print3d.html`.

The viewer itself doesn't change.

## How cubes are numbered

Each cube carries six AprilTags from the tag36h11 family, one per face. All five tag faces have full-size tags. The bottom face carries a smaller QR code, with the logo and subject name underneath. The bottom face's tag is replaced by the QR code unless you choose otherwise when printing. Cube N uses tag IDs 6(N−1) to 6(N−1)+5, in the order front, right, back, left, top, bottom. Cube 1 uses tags 0–5, cube 2 uses tags 6–11, and so on. The family has 587 tags, which allows up to 97 cubes. Cube 97 is kept for the card cubes' shared body, leaving 96 for molecules.

## Files

| File | What it is |
|---|---|
| `index.html` | The camera viewer |
| `print.html` | Makes the printable cube PDFs |
| `molecules.json` | Matches each cube number to a name, a short note and a model |
| `models/` | The `.glb` molecule models |
| `lib/cube.js` | Cube geometry, including where each tag sits on its face, and the pose solver shared by both pages |
| `print3d.html` | Makes 3D-printable cubes (3MF and STL) |
| `lib/cube3d.js` | Builds the cube solid and its inlays, and writes 3MF and STL files |
| `lib/showcase.js` | The virtual branded box, the light beam and the molecule's rise and spin |
| `assets/uop-logo.png` | University logo used on the printed and virtual box |
| `privacy.html` | Privacy and credits page, linked from the viewer and print pages |
| `sw.js` | Keeps a copy of the app on the phone for offline use |

Everything runs in the browser, and the camera picture never leaves the phone. The libraries are copied into `vendor/` (see its README for versions and licences), so nothing loads from outside the site. This matters on school networks that block code CDNs. `sw.js` keeps a copy on the phone for offline use.

## Privacy

ChemCube AR doesn't collect, send or keep any information about the people who use it. There are no accounts, cookies, analytics or adverts, and no server of ours behind the site.

- The camera picture is processed on the phone and is never uploaded or recorded unless the user takes a photo or video.
- Photos and videos stay on the phone unless the user chooses to save or share them.
- A few settings (calibration, camera choice, molecule size and display options, whether the tips have been seen) are saved in that phone's own browser so they don't need setting again. Nobody else can see them, and clearing the site's data removes them.
- The offline copy holds only the app's own files and molecule models.
- The 3D-print maker handles any logo you load on your own computer. It isn't uploaded.

The site is hosted on GitHub Pages. GitHub may keep standard server logs, including visitors' IP addresses, for security; see the [GitHub General Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). Anything shared to social media is covered by that platform's own terms. The same note is on the site as `privacy.html`.

## Credits

ChemCube AR is built on [Tag Cube AR](https://github.com/blockie82/tag-cube-ar) by **Bruce Lockie** (blockie82), released under the MIT License. The cube tracking and pose solving, and the design of the printable net, are adapted from his work. Thank you, Bruce.

The molecule models in `models/` were generated with [cheminfo.org](https://www.cheminfo.org).

It also uses these open-source libraries, copied into `vendor/` with their licences:

- [three.js](https://threejs.org) for 3D rendering (MIT), with the [meshoptimizer](https://github.com/zeux/meshoptimizer) decoder (MIT) and the [Draco](https://github.com/google/draco) decoder (Apache-2.0)
- [js-aruco2](https://github.com/damianofalcioni/js-aruco2) for tag detection (MIT), including the tag36h11 codes from the [AprilTag](https://april.eecs.umich.edu/software/apriltag) project at the University of Michigan (BSD 2-Clause)
- [jsPDF](https://github.com/parallax/jsPDF) for the printable cubes (MIT)
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase for the QR codes (MIT). "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
- [Manifold](https://github.com/elalish/manifold) for the 3D-print cube solids (Apache-2.0)
- [fflate](https://github.com/101arrowz/fflate) for the 3MF and STL downloads (MIT)

## Licence

ChemCube AR is released under the MIT License; see [LICENSE](LICENSE). The parts adapted from Tag Cube AR remain Copyright (c) 2026 blockie82. The libraries in `vendor/` keep their own licences; see [vendor/README.md](vendor/README.md).
