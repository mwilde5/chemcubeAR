# ChemCube AR

Hold a printed paper cube up to a phone camera. On screen it becomes a white University of Plymouth Chemistry box, and the molecule it stands for rises out of a glowing top, turning as you turn the cube.

**Viewer:** https://mwilde5.github.io/chemcubeAR/
**Print cubes:** https://mwilde5.github.io/chemcubeAR/print.html

## Using it

1. Open the viewer on a phone, or scan the QR code on the bottom of any cube. The page asks for camera access the first time.
2. Point the camera at a cube. The page reads which cube it is from the tags, shows the molecule and its name, and switches when you swap cubes.
3. Use the button at the bottom left to switch between the front and back cameras. Settings also lists every camera, which helps on laptops. The front camera and laptop webcams show a mirror image, like a selfie, but molecules keep their true handedness.
4. Tap the big round button to take a photo, or the red button to record a video of up to a minute. Both include the molecule's name. **Save or share** opens your phone's share sheet, or downloads the file on a computer.
5. If the molecule slides about when you tilt the cube, open the settings (cog, bottom right) and adjust the camera field of view until it sits still. The setting is remembered on that phone.

Chiral molecules always show the correct enantiomer. When the picture is mirrored for the front camera, the molecule is mirrored back so the two cancel out.

## Branding

The `brand` section of `molecules.json` sets the subject name, the logo and the ranking lines shown on all four sides of the virtual box. Each ranking has its wording and an italic source line, and any "1st", "2nd" and so on is picked out in gold. Update the years or wording there and the box changes. The printed cube carries the same logo and subject name on its bottom face, under the QR code.

## Printing cubes

Open `print.html`, tick the molecules you want and download the PDF (one page per cube). Print at 100% / "Actual size", ideally on 160–220 gsm card. Cut the solid lines, fold the dashed lines with the print outside, and glue the tabs inside. Use the 50 mm bar on each page to check the printer hasn't rescaled it. Each page also has four numbered steps in the spare space around the net (make, scan, open, explore), an arrow to the QR code and a small drawing of the cube in use.

By default the bottom face carries a QR code that opens the viewer with that cube's molecule ready, with the logo and subject name underneath. You can choose a sixth tag instead, which drops the logo.

## 3D-printing cubes

`print3d.html` makes a solid cube for a multi-material printer. The body is white, and the tags, QR code and an optional logo with text (on the bottom face, under the QR code) are inlaid flush with the surface, 0.6 mm deep by default. Choose a molecule, the edge length and the logo options, check the 3D preview, then download:

- a **3MF**: one object made of coloured parts. Assign a filament to each part in Bambu Studio, Orca or PrusaSlicer.
- **STL files** (one per colour) as a fallback. Load them together and treat them as one object with multiple parts.

Tick **Textured** to set the black 0.2–1 mm into the cube, below the white surface. It's limited to 1 mm because deeper pockets hide the black when the cube is tilted. The bottom face always stays flat, and no supports are needed. The logo can be black only, or split into up to three extra colours taken from the image. The tag layout matches the paper cubes, so printed cubes track the same way at any size. Print with the bottom face on the plate.

## Adding a molecule

1. Put a single-file `.glb` model in `models/`. Files that use separate texture or `.bin` files won't load. Any size or orientation is fine, because the viewer centres the model and scales it to fit the cube.
2. Add a line to `molecules.json` with the next free cube number:
   ```json
   { "cube": 16, "name": "Caffeine", "info": "Coffee and tea", "file": "models/caffeine.glb" }
   ```
3. Print that cube from `print.html`.

The viewer itself doesn't change.

## How cubes are numbered

Each cube carries six AprilTags from the tag36h11 family, one per face. All five tag faces have full-size tags. The bottom face carries a smaller QR code, with the logo and subject name underneath. The bottom face's tag is replaced by the QR code unless you choose otherwise when printing. Cube N uses tag IDs 6(N−1) to 6(N−1)+5, in the order front, right, back, left, top, bottom. Cube 1 uses tags 0–5, cube 2 uses tags 6–11, and so on. The family has 587 tags, which allows up to 97 cubes.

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

Everything runs in the browser, and the camera picture never leaves the phone. The libraries (three.js, js-aruco2, jsPDF, qrcode-generator) load from the jsDelivr CDN, so the page needs an internet connection.

## Credits

The cube tracking and printable net are adapted from [Tag Cube AR](https://github.com/blockie82/tag-cube-ar) by blockie82 (MIT). Tag detection uses [js-aruco2](https://github.com/damianofalcioni/js-aruco2), and 3D rendering uses [three.js](https://threejs.org).
