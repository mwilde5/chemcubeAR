/* Solid, 3D-printable ChemCube: a white body with the tags (and optional QR code and logo) inlaid
   flush with the surface in other colours. Uses the same face layout as the paper cube (lib/cube.js),
   so printed cubes track exactly like paper ones.

   All 2D artwork is given per face as rectangles in millimetres in face coordinates:
   u to the right and v upwards as the face is seen from outside, origin at the face centre. */
import { FACES, BOTTOM, tagFor } from './cube.js?v=13';

// rectangles [u0, v0, u1, v1] -> one CrossSection (overlaps merge)
function rectsToCS(CrossSection, rects){
  const polys = rects.map(([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]]);
  return new CrossSection(polys, 'Positive');
}

// tag drawing: black square with the white data cells cut out (8×8 grid: black border + 6×6 data)
function tagCS(CrossSection, code, cx, cy, T){
  const cell = T / 8, x0 = cx - T / 2, y1 = cy + T / 2;      // y1: top edge (v grows upwards)
  const white = [];
  for(let y = 0; y < 6; y++){
    let x = 0;
    while(x < 6){
      if(code[y * 6 + x] === '1'){
        let x2 = x; while(x2 < 6 && code[y * 6 + x2] === '1') x2++;
        white.push([x0 + (x + 1) * cell, y1 - (y + 2) * cell, x0 + (x2 + 1) * cell, y1 - (y + 1) * cell]);
        x = x2;
      }else x++;
    }
  }
  const sq = rectsToCS(CrossSection, [[cx - T / 2, cy - T / 2, cx + T / 2, cy + T / 2]]);
  return white.length ? sq.subtract(rectsToCS(CrossSection, white)) : sq;
}

// QR modules as rectangles (row runs), centred at (cx, cy) with overall size Q
export function qrRects(qr, cx, cy, Q){
  const n = qr.getModuleCount(), m = Q / n, x0 = cx - Q / 2, y1 = cy + Q / 2, out = [];
  for(let r = 0; r < n; r++){
    let c = 0;
    while(c < n){
      if(qr.isDark(r, c)){ let c2 = c; while(c2 < n && qr.isDark(r, c2)) c2++; out.push([x0 + c * m, y1 - (r + 1) * m, x0 + c2 * m, y1 - r * m]); c = c2; }
      else c++;
    }
  }
  return out;
}

// place a 2D cross-section on a face, as a slab from z0 to z1 measured along the face's outward normal
// (0 = the cube's surface, negative = into the cube)
// (each shape grows by 0.02 mm first, so squares that only touch at a corner join with a tiny bridge:
//  that keeps every part a clean, closed solid with no edges shared by four faces)
const GROW = 0.02;
function onFace(f, cs, E, z0, z1){
  const solid = cs.offset(GROW, 'Miter', 2).extrude(z1 - z0);
  const T = [0, 1, 2].map(k => f.C[k] * E + f.N[k] * z0);
  const m = [f.U[0], f.U[1], f.U[2], 0, f.V[0], f.V[1], f.V[2], 0, f.N[0], f.N[1], f.N[2], 0, T[0], T[1], T[2], 1];   // column-major
  return solid.transform(m);
}

/**
 * Build the cube.
 * @param wasm   manifold-3d module (after setup())
 * @param opts   { cube, edge, depth, codes, bottom:'qr'|'tag'|'plain', qr, art, finish, relief }
 *   depth  thickness of the black in mm (at least 1)
 *   finish 'flush' (default) | 'recessed' (black sits `relief` mm below the surface, at most 1 mm so the tags
 *          stay visible when tilted). The bottom face always stays flush, so it prints cleanly on the build plate.
 *   codes  tag36h11 code list (strings of 36 '0'/'1')
 *   qr     a qrcode-generator object (used when bottom === 'qr')
 *   art    extra artwork: [{ name, color:'#rrggbb', faces:{ faceId: rects[] } }] e.g. logo colour layers
 * @returns [{ name, color, manifold }]  — first part is the white body
 */
export function buildCube(wasm, opts){
  const { Manifold, CrossSection } = wasm;
  const E = opts.edge, OVER = 0.05, finish = opts.finish === 'recessed' ? 'recessed' : 'flush';
  const relief = finish === 'recessed' ? Math.min(1, opts.relief || 0.4) : 0;
  // opts.depth is the thickness of the black itself. Textured cubes set it `relief` below the surface, so the
  // black always keeps its full thickness: on the side faces it prints as a vertical wall, and anything under
  // about 1 mm (two or three nozzle lines) prints patchily or is dropped by the slicer.
  const depth = Math.max(1, opts.depth) + relief;
  const top = f => (f.id === 5 ? 0 : -relief);
  const layers = new Map();      // colour -> { name, color, list of solids (exact) , cutters }
  const add = (name, color, f, cs) => {
    if(!layers.has(color)) layers.set(color, { name, color, solids:[], cutters:[] });
    const L = layers.get(color);
    L.solids.push(onFace(f, cs, E, -depth, top(f))); L.cutters.push(onFace(f, cs, E, -depth, OVER));
  };
  for(const f of FACES){
    if(f.id === 5 && opts.bottom !== 'tag'){
      if(opts.bottom === 'qr' && opts.qr){
        add('black', '#111111', f, rectsToCS(CrossSection, qrRects(opts.qr, 0, BOTTOM.qrV * E, BOTTOM.qr * E)));
      }
      continue;
    }
    const code = opts.codes[tagFor(opts.cube, f.id)];
    const T = f.tag.s * E;
    add('black', '#111111', f, tagCS(CrossSection, code, f.tag.ou * E, f.tag.ov * E, T));
  }
  for(const layer of opts.art || []){
    for(const [fid, rects] of Object.entries(layer.faces)){
      if(rects.length) add(layer.name, layer.color, FACES[+fid], rectsToCS(CrossSection, rects));
    }
  }
  let body = Manifold.cube([E, E, E], true);
  const cutters = [...layers.values()].flatMap(L => L.cutters);
  if(cutters.length) body = body.subtract(Manifold.union(cutters));
  const parts = [{ name:'white body', color:'#f4f4f0', manifold:body }];
  for(const L of layers.values()) parts.push({ name:L.name, color:L.color, manifold:Manifold.union(L.solids) });
  return parts;
}

/* ---------- export ---------- */
/** Meshes ready for the build plate. The cube is built y-up (like the viewer), but slicers are z-up, so turn it
 *  90° about x: the bottom face (QR code and logo) goes down onto the plate and the top face points up.
 *  All parts move together, so they stay aligned when loaded as separate STLs. */
export function printMeshes(parts){
  const turned = parts.map(p => p.manifold.rotate([90, 0, 0]));
  const lift = -turned[0].boundingBox().min[2];
  return turned.map(m => { const t = m.translate([0, 0, lift]); const mesh = t.getMesh(); m.delete && m.delete(); t.delete && t.delete(); return mesh; });
}

export function toSTL(mesh, name = 'part'){
  const tris = mesh.triVerts.length / 3, np = mesh.numProp, P = mesh.vertProperties, I = mesh.triVerts;
  const buf = new ArrayBuffer(84 + tris * 50), dv = new DataView(buf);
  const head = `ChemCube ${name}`.slice(0, 79); for(let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i) & 127);
  dv.setUint32(80, tris, true);
  let o = 84;
  for(let t = 0; t < tris; t++){
    const a = I[3*t] * np, b = I[3*t+1] * np, c = I[3*t+2] * np;
    const ux = P[b]-P[a], uy = P[b+1]-P[a+1], uz = P[b+2]-P[a+2], vx = P[c]-P[a], vy = P[c+1]-P[a+1], vz = P[c+2]-P[a+2];
    let nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx; const l = Math.hypot(nx, ny, nz) || 1;
    dv.setFloat32(o, nx/l, true); dv.setFloat32(o+4, ny/l, true); dv.setFloat32(o+8, nz/l, true); o += 12;
    for(const v of [a, b, c]){ dv.setFloat32(o, P[v], true); dv.setFloat32(o+4, P[v+1], true); dv.setFloat32(o+8, P[v+2], true); o += 12; }
    o += 2;
  }
  return new Uint8Array(buf);
}

const esc = s => String(s).replace(/[<>&"]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
/** One 3MF holding a single object made of coloured parts, sitting on the build plate. zipSync: fflate.zipSync */
export function to3MF(parts, title, zipSync){
  const enc = new TextEncoder();
  const meshes = printMeshes(parts);
  let zmin = Infinity;
  for(const m of meshes) for(let i = 2; i < m.vertProperties.length; i += m.numProp) zmin = Math.min(zmin, m.vertProperties[i]);
  const out = [];
  out.push(`<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-GB" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n<metadata name="Title">${esc(title)}</metadata>\n<metadata name="Application">ChemCube AR</metadata>\n<resources>\n<basematerials id="1">\n`);
  parts.forEach(p => out.push(`<base name="${esc(p.name)}" displaycolor="${p.color.toUpperCase()}FF"/>\n`));
  out.push(`</basematerials>\n`);
  meshes.forEach((m, i) => {
    const np = m.numProp, P = m.vertProperties, I = m.triVerts;
    out.push(`<object id="${i + 2}" name="${esc(parts[i].name)}" type="model" pid="1" pindex="${i}">\n<mesh>\n<vertices>\n`);
    let s = '';
    for(let v = 0; v < P.length; v += np){ s += `<vertex x="${+P[v].toFixed(4)}" y="${+P[v+1].toFixed(4)}" z="${+(P[v+2] - zmin).toFixed(4)}"/>\n`; if(s.length > 1e6){ out.push(s); s = ''; } }
    out.push(s, `</vertices>\n<triangles>\n`); s = '';
    for(let t = 0; t < I.length; t += 3){ s += `<triangle v1="${I[t]}" v2="${I[t+1]}" v3="${I[t+2]}"/>\n`; if(s.length > 1e6){ out.push(s); s = ''; } }
    out.push(s, `</triangles>\n</mesh>\n</object>\n`);
  });
  const parent = parts.length + 2;
  out.push(`<object id="${parent}" name="${esc(title)}" type="model">\n<components>\n`);
  parts.forEach((p, i) => out.push(`<component objectid="${i + 2}"/>\n`));
  out.push(`</components>\n</object>\n</resources>\n<build>\n<item objectid="${parent}"/>\n</build>\n</model>\n`);
  const model = new Blob(out);
  return model.arrayBuffer().then(ab => zipSync({
    '[Content_Types].xml': enc.encode(`<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`),
    '_rels/.rels': enc.encode(`<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`),
    '3D/3dmodel.model': new Uint8Array(ab),
  }, { level: 6 }));
}
