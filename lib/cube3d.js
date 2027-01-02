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
 *   skip   face ids to leave without a tag (the card cube's top, where the card goes)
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
    if(opts.skip && opts.skip.includes(f.id)) continue;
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

/* ---------- card cubes: a shared body with a slide-in molecule card on top ----------
   Dimensions are those of the "ChemCube with swappable molecule card" design (cube_white.part and card_blank.part),
   so cards made here fit bodies made here. Sizes in mm, for a 50 mm cube. In the design's own frame z is up from
   the base, the card slides out towards the front (−y), and x is to the right. */
export const CARD_EDGE = 50;
export const CARD = {
  edge: 50, tag: 38, bevel: 0.8,
  floor: 46, mouth: 41, slotBase: 43, foot: 0.7, ease: 0.4,       // slot in the body
  spring: { length: 34, t: 1, x: 17, room: 6.2, slit: 0.7, bump: 0.95, bumpX: 15, bumpLen: 4, bumpW: 5 },
  key: { x: -17, y: 18, w: 4, l: 12, h: 1.2 },
  card: { thick: 3.8, gap: 0.25, foot: 0.67, slant: 1.07, lift: 0.2, endBevel: 0.8, seamBevel: 0.3, leadIn: 0.4,
          sticker: 26, stickerDeep: 0.6, cover: 1.2, nameH: 5, nameY: 16.3, nameDepth: 0.4 },
};
const NZ = 'NonZero';
// Manifold transforms (column-major 4×4): a cross-section drawn in (a, b) and extruded along Z …
const alongY = (tx, ty, tz) => [1,0,0,0, 0,0,1,0, 0,-1,0,0, tx,ty,tz,1];   // (a,b,Z) -> (a, -Z, b)
const alongX = (tx, ty, tz) => [0,1,0,0, 0,0,1,0, 1,0,0,0, tx,ty,tz,1];    // (a,b,Z) -> (Z, a, b)
const box = (M, x0, y0, z0, x1, y1, z1) => M.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]);
// circular segment: chord from (-w/2, b0) to (w/2, b0) bulging by h, over a strip from b0 - under to b0
function segment(w, h, b0, under, n = 24){
  const R = (w * w / 4 + h * h) / (2 * h), cz = b0 + h - R, a0 = Math.asin((w / 2) / R), pts = [[-w / 2, b0 - under], [w / 2, b0 - under]];
  for(let i = 0; i <= n; i++){ const a = a0 - (2 * a0 * i) / n; pts.push([R * Math.sin(a), cz + R * Math.cos(a)]); }
  return pts;
}

/** The shared card cube (no molecule of its own): side tags of cube `bodyCube` (97: tags 576–579), base artwork as
 *  for any cube, no top tag, and the card slot with its rails, click strip and key. Built y-up like buildCube.
 *  opts as buildCube (edge and cube are fixed), plus bodyCube. */
export function buildCardBody(wasm, opts){
  const { Manifold, CrossSection } = wasm, c = CARD, E = c.edge, H = E / 2;
  const parts = buildCube(wasm, { ...opts, cube: opts.bodyCube || 97, edge: E, finish: 'flush', skip: [4], bottom: opts.bottom === 'tag' ? 'plain' : opts.bottom });
  // the design's frame -> the viewer frame: x stays, y = z - 25, z = -y. Slot shapes are drawn in (x, z - 25).
  const Y = z => z - H;
  let body = parts[0].manifold;
  // every outside edge bevelled
  const b = c.bevel;
  body = body.intersect(Manifold.hull([Manifold.cube([E, E - 2 * b, E - 2 * b], true), Manifold.cube([E - 2 * b, E, E - 2 * b], true), Manifold.cube([E - 2 * b, E - 2 * b, E], true)]));
  // the slot, open at the front and back: 45° rails hold the card down and print without supports
  const over = (c.slotBase - c.mouth) / 2, sb = c.slotBase / 2, m = c.mouth / 2;
  const slotPts = [[-sb + c.foot, c.floor], [sb - c.foot, c.floor], [sb, c.floor + c.foot], [sb, E - 2.8], [m, E - 2.8 + over], [m, E - c.ease],
    [m + c.ease + 1, E + 1], [-m - c.ease - 1, E + 1], [-m, E - c.ease], [-m, E - 2.8 + over], [-sb, E - 2.8], [-sb, c.floor + c.foot]].map(([x, z]) => [x, Y(z)]);
  const slotCS = new CrossSection([slotPts], NZ);
  const cuts = [slotCS.extrude(E + 4).translate([0, 0, -H - 2])];
  // the slot's open ends bevelled by `ease` (in small steps), which also helps the card start
  for(const sgn of [-1, 1]) for(let k = 0; k < 4; k++){
    const d = c.ease * (1 - (k + 0.5) / 4), s0 = c.ease * k / 4;
    const slab = slotCS.offset(d, 'Miter', 2).extrude(c.ease / 4 + 0.001);
    cuts.push(sgn < 0 ? slab.translate([0, 0, -H + s0]) : slab.translate([0, 0, H - s0 - c.ease / 4 - 0.001]));
  }
  // click strip: a 1 mm bridge in the slot floor, freed along both sides, with room underneath to dip
  const sp = c.spring, L2 = sp.length / 2;
  cuts.push(box(Manifold, sp.x - sp.room / 2, Y(c.floor - sp.t - 1.4), -L2, sp.x + sp.room / 2, Y(c.floor - sp.t), L2));
  for(const xc of [sp.x - 2.75, sp.x + 2.75]) cuts.push(box(Manifold, xc - sp.slit / 2, Y(c.floor - sp.t - 0.2), -L2, xc + sp.slit / 2, Y(c.floor) + 0.01, L2));
  body = body.subtract(Manifold.union(cuts));
  // the bump that clicks into the card's dimple, and the key that lets the card in one way round only
  const bump = new CrossSection([segment(sp.bumpW, sp.bump, Y(c.floor), 0.3)], NZ).extrude(sp.bumpLen).transform([0,0,-1,0, 0,1,0,0, 1,0,0,0, sp.bumpX,0,0,1]);
  const k = c.key;
  const key = box(Manifold, k.x - k.w / 2, Y(c.floor) - 0.01, -(k.y + k.l / 2), k.x + k.w / 2, Y(c.floor + k.h), -(k.y - k.l / 2));
  body = Manifold.union([body, bump, key]);
  parts[0] = { ...parts[0], name: 'white body', manifold: body };
  return parts;
}

/** One slide-in card: the top tag of `mol`'s cube (6(mol−1)+4), its name engraved underneath, and an optional sealed
 *  pocket for a 25 mm NFC sticker (print with a pause; see print3d.html). Built y-up, sitting where it would be in a
 *  card cube. opts: { mol, codes, depth, nfc, nameRects } — nameRects in mm as the underside is seen, with the card's
 *  front edge at the top: [u0, v0, u1, v1], u to the right and v upwards, centred on the middle of the name. */
export function buildCard(wasm, opts){
  const { Manifold, CrossSection } = wasm, c = CARD.card, T = CARD.tag;
  const th = c.thick, ht = CARD.mouth / 2 - c.gap, hb = CARD.slotBase / 2 - c.gap, D = CARD.edge / 2;
  // cross-section (x, z), the length of the card front to back
  const prof = [[-hb + c.foot, 0], [hb - c.foot, 0], [hb, c.foot], [hb, c.slant], [ht, c.slant + hb - ht], [ht, th], [-ht, th], [-ht, c.slant + hb - ht], [-hb, c.slant], [-hb, c.foot]];
  let card = new CrossSection([prof], NZ).extrude(2 * D).transform(alongY(0, D, 0));
  const cuts = [];
  const wedgeX = pts => new CrossSection([pts], NZ).extrude(2 * D + 2).transform(alongX(-D - 1, 0, 0));
  const wedgeY = pts => new CrossSection([pts], NZ).extrude(2 * D + 2).transform(alongY(0, D + 1, 0));
  const e = c.endBevel, l = c.leadIn, sb = c.seamBevel, o = 0.1;
  for(const s of [-1, 1]){
    cuts.push(wedgeX([[s * (D + o), th - e - o], [s * (D - e - o), th + o], [s * (D + o), th + o]]));          // top front/back edges
    cuts.push(wedgeX([[s * (D + o), l + o], [s * (D - l - o), -o], [s * (D + o), -o]]));                       // lead-in underneath
    cuts.push(wedgeY([[s * (ht + o), th - sb - o], [s * (ht + o), th + o], [s * (ht - sb - o), th + o]]));    // top side edges
  }
  // fingernail notch at the front of the top face
  cuts.push(CrossSection.square([12.4, 1.6], true).add(CrossSection.circle(0.8, 24).translate([-6.2, 0])).add(CrossSection.circle(0.8, 24).translate([6.2, 0]))
    .translate([0, -22.4]).extrude(1.1).translate([0, 0, th - 1]));
  // sealed pocket for the NFC sticker: `cover` of plastic underneath it, closed over at a print pause
  if(opts.nfc) cuts.push(CrossSection.circle(c.sticker / 2, 96).extrude(c.stickerDeep).translate([0, 0, c.cover]));
  // the dimple the cube's bump clicks into, and the groove for the cube's key (at the back end only)
  cuts.push(new CrossSection([segment(5.1, 0.75, 0, 0.5)], NZ).extrude(4.8).transform(alongX(14.6, 0, 0)));
  cuts.push(box(Manifold, -19.3, 11.7, -0.7, -14.7, D + 1, 1.3));
  // the molecule's name, engraved underneath
  if(opts.nameRects && opts.nameRects.length){
    const rects = opts.nameRects.map(([u0, v0, u1, v1]) => [u0, -c.nameY - v1, u1, -c.nameY - v0]);
    cuts.push(rectsToCS(CrossSection, rects).offset(GROW, 'Miter', 2).extrude(c.nameDepth + 0.1).translate([0, 0, -0.1]));
  }
  // the tag, inlaid flush in the top
  const depth = Math.min(1.4, Math.max(1, opts.depth || 1.2));
  const tag = tagCS(CrossSection, opts.codes[tagFor(opts.mol, 4)], 0, 0, T).offset(GROW, 'Miter', 2);
  cuts.push(tag.extrude(depth + 0.05).translate([0, 0, th - depth]));
  card = card.subtract(Manifold.union(cuts));
  const ink = tag.extrude(depth).translate([0, 0, th - depth]);
  // into the viewer frame (y up), sitting in the slot as it would in a cube
  const place = m => m.rotate([-90, 0, 0]).translate([0, CARD.floor + c.lift - D, 0]);
  return [{ name: 'white card', color: '#f4f4f0', manifold: place(card) }, { name: 'black', color: '#111111', manifold: place(ink) }];
}

/* ---------- export ---------- */
/** Meshes ready for the build plate. Parts are built y-up (like the viewer), but slicers are z-up, so turn them
 *  90° about x. down 'bottom' (cubes): the bottom face (QR code and logo) goes on the plate and the top points up.
 *  down 'top' (cards): the tag goes on the plate, so it comes out flat and crisp.
 *  All parts move together, so they stay aligned when loaded as separate STLs. */
export function printMeshes(parts, down = 'bottom'){
  const turned = parts.map(p => p.manifold.rotate([down === 'top' ? -90 : 90, 0, 0]));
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
export function to3MF(parts, title, zipSync, down = 'bottom'){
  const enc = new TextEncoder();
  const meshes = printMeshes(parts, down);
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
