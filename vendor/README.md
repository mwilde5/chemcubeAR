# Vendored libraries

Copies of the exact library versions the pages use, so ChemCube AR works on networks that block public code CDNs (common in schools) and can work offline. Each folder keeps its licence.

| Folder | Library | Version | Licence |
|---|---|---|---|
| `three/` | three.js (core, GLTF/DRACO loaders, RoomEnvironment, OrbitControls) | 0.160.0 | MIT |
| `three/examples/jsm/libs/meshopt_decoder.module.js` | meshoptimizer decoder, by Arseny Kapoulkine (shipped with three.js) | 0.160.0 copy | MIT (notice in the file) |
| `three/examples/jsm/libs/draco/` | Draco decoder, by Google (shipped with three.js) | 0.160.0 copy | Apache-2.0 |
| `js-aruco2/` | js-aruco2 tag detector | 2.0.0 | MIT |
| `js-aruco2/dictionaries/apriltag_36h11.js` | AprilTag tag36h11 codes, University of Michigan APRIL Robotics Lab | from js-aruco2 2.0.0 | BSD 2-Clause (notice in the file) |
| `jspdf/` | jsPDF | 2.5.1 | MIT |
| `qrcode-generator/` | qrcode-generator | 1.4.4 | MIT |
| `fflate/` | fflate (zip for 3MF/STL downloads) | 0.8.2 | MIT |
| `manifold-3d/` | Manifold (solid geometry for 3D-print cubes) | 3.5.5 | Apache-2.0 |

"QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
