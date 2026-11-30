/* The virtual display box drawn over the paper cube: a white branded box with a glowing top,
   a soft beam of light, and the molecule rising out of it and slowly turning.
   Cube units: the paper cube is 1 × 1 × 1, centred on the origin, +y = top face, +z = front. */
import * as THREE from 'three';

const LIFT = 0.04;        // gap between the top of the box and the bottom of the molecule
const DIAMETER = 1.35;    // molecule's bounding-sphere diameter, in cube edges
const RISE_S = 1.0;       // rise-out-of-the-box animation length, seconds
const SPIN = 0.35;        // radians per second
const BLUE = '#0d5eac';   // University of Plymouth blue, sampled from the logo
const INK = '#141414';

/* ---------- face artwork (drawn on canvases) ---------- */
const PX = 1024;
function canvas(){ const c = document.createElement('canvas'); c.width = c.height = PX; return [c, c.getContext('2d')]; }
function paperBase(g){
  g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, PX, PX);
  // faint inset line, like a printed box
  g.strokeStyle = 'rgba(13,94,172,0.18)'; g.lineWidth = 6; g.strokeRect(34, 34, PX - 68, PX - 68);
}
function wrapLines(g, text, maxW){
  const words = String(text).split(/\s+/), lines = []; let line = '';
  for(const w of words){ const t = line ? line + ' ' + w : w; if(g.measureText(t).width > maxW && line){ lines.push(line); line = w; } else line = t; }
  if(line) lines.push(line); return lines;
}
function fitFont(g, text, weight, family, size, maxW){
  let s = size; g.font = `${weight} ${s}px ${family}`;
  while(g.measureText(text).width > maxW && s > 20){ s -= 4; g.font = `${weight} ${s}px ${family}`; }
  return s;
}
const SERIF = 'Georgia, "Times New Roman", Times, serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

function logoFace(logo, subject){
  const [c, g] = canvas(); paperBase(g);
  if(logo){ const w = PX * 0.8, h = w * logo.height / logo.width; g.drawImage(logo, (PX - w) / 2, PX * 0.40 - h / 2, w, h); }
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  fitFont(g, subject, '700', SERIF, 150, PX * 0.8);
  g.fillText(subject, PX / 2, PX * 0.72);
  g.fillStyle = BLUE; g.fillRect(PX * 0.38, PX * 0.78, PX * 0.24, 8);
  return c;
}
function claimFace(claim, crest){
  const [c, g] = canvas(); paperBase(g);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const head = claim.headline || 'Ranked #1';
  const m = head.match(/^(.*?)(#\s*\d+)\s*$/);           // "Ranked #1" → small "RANKED", big "#1"
  g.fillStyle = BLUE;
  if(m){
    g.font = `700 58px ${SANS}`; g.letterSpacing = '12px';
    g.fillText(m[1].trim().toUpperCase(), PX / 2 + 6, PX * 0.20);
    g.letterSpacing = '0px';
    g.font = `700 330px ${SERIF}`; g.fillText(m[2].replace(/\s+/g, ''), PX / 2, PX * 0.50);
  }else{
    fitFont(g, head, '700', SERIF, 140, PX * 0.84); g.fillText(head, PX / 2, PX * 0.42);
  }
  g.fillStyle = INK; g.font = `600 66px ${SANS}`;
  const lines = wrapLines(g, claim.text || '', PX * 0.82);
  lines.forEach((l, i) => g.fillText(l, PX / 2, PX * 0.62 + i * 80));
  const y = PX * 0.62 + lines.length * 80 + 10;
  g.fillStyle = '#3d4652'; g.font = `italic 400 52px ${SERIF}`;
  wrapLines(g, claim.source || '', PX * 0.8).forEach((l, i) => g.fillText(l, PX / 2, y + 14 + i * 62));
  if(crest){ const h = PX * 0.11, w = h * crest.width / crest.height; g.drawImage(crest, PX - 70 - w, PX - 70 - h, w, h); }
  return c;
}
function plainFace(){ const [c, g] = canvas(); paperBase(g); return c; }
function topFace(){
  const [c, g] = canvas();
  g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, PX, PX);
  // a glowing square opening with a warm centre
  const r = g.createRadialGradient(PX/2, PX/2, 10, PX/2, PX/2, PX * 0.55);
  r.addColorStop(0, '#ffffff'); r.addColorStop(0.35, '#fff4d8'); r.addColorStop(1, '#f3d892');
  g.fillStyle = r; g.fillRect(PX * 0.09, PX * 0.09, PX * 0.82, PX * 0.82);
  g.strokeStyle = 'rgba(13,94,172,0.35)'; g.lineWidth = 10; g.strokeRect(PX * 0.09, PX * 0.09, PX * 0.82, PX * 0.82);
  return c;
}
function texture(c, renderer){
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
}
function loadImage(src){
  return new Promise(res => { if(!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
function cropCrest(logo){
  // the shield sits at the left of the landscape logo: take the left part up to the first fully transparent column
  if(!logo) return null;
  const c = document.createElement('canvas'); c.width = logo.width; c.height = logo.height;
  const g = c.getContext('2d'); g.drawImage(logo, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let end = Math.round(c.width * 0.2);
  for(let x = Math.round(c.height * 0.5); x < c.width * 0.4; x++){
    let any = false; for(let y = 0; y < c.height; y += 2){ if(d[(y * c.width + x) * 4 + 3] > 20){ any = true; break; } }
    if(!any){ end = x; break; }
  }
  const o = document.createElement('canvas'); o.width = end; o.height = c.height;
  o.getContext('2d').drawImage(c, 0, 0); return o;
}

/* ---------- beam of light ---------- */
function beamMaterial(){
  return new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending,
    uniforms:{ uOpacity:{value:0}, uTime:{value:0}, uColor:{value:new THREE.Color(0xffe7b0)} },
    vertexShader:`varying vec2 vUv; varying float vFacing;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0);
        vec3 n = normalize(normalMatrix * normal); vFacing = abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader:`uniform float uOpacity; uniform float uTime; uniform vec3 uColor; varying vec2 vUv; varying float vFacing;
      void main(){ float fade = pow(1.0 - vUv.y, 1.05);
        float shimmer = 0.88 + 0.12 * sin(vUv.x * 37.7 + uTime * 1.3) * sin(vUv.x * 12.6 - uTime * 0.7);
        float a = pow(vFacing, 1.6) * fade * shimmer * uOpacity * 0.6;
        gl_FragColor = vec4(uColor * a, a); }`
  });
}
function sparkTexture(){
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,236,190,.6)'); r.addColorStop(1, 'rgba(255,220,150,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

export async function createShowcase(renderer, brand = {}){
  const logo = await loadImage(brand.logo);
  const crest = cropCrest(logo);
  const claims = brand.claims || [];
  const subject = brand.subject || 'Chemistry';
  const sideMat = c => new THREE.MeshStandardMaterial({map:texture(c, renderer), roughness:0.62, metalness:0});
  // BoxGeometry material order: +x (right), -x (left), +y (top), -y (bottom), +z (front), -z (back)
  const mats = [
    sideMat(claims[0] ? claimFace(claims[0], crest) : logoFace(logo, subject)),
    sideMat(claims[1] ? claimFace(claims[1], crest) : logoFace(logo, subject)),
    new THREE.MeshBasicMaterial({map:texture(topFace(), renderer)}),
    sideMat(plainFace()),
    sideMat(logoFace(logo, subject)),
    sideMat(logoFace(logo, subject)),
  ];
  const group = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.02, 1.02), mats);
  group.add(box);

  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.38, 2.0, 64, 1, true), beamMaterial());
  beam.position.y = 0.51 + 1.0; beam.renderOrder = 2; group.add(beam);

  const glow = new THREE.PointLight(0xffe2a8, 0, 3.5, 2); glow.position.set(0, 0.62, 0); group.add(glow);

  const N = 36, pos = new Float32Array(N * 3), seeds = [];
  for(let i = 0; i < N; i++){ seeds.push({a:Math.random() * Math.PI * 2, r:Math.random() * 0.38, h:Math.random(), v:0.18 + Math.random() * 0.25}); }
  const sparksGeo = new THREE.BufferGeometry(); sparksGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sparks = new THREE.Points(sparksGeo, new THREE.PointsMaterial({map:sparkTexture(), size:0.07, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, opacity:0}));
  sparks.renderOrder = 3; group.add(sparks);

  const lift = new THREE.Group(); group.add(lift);      // rises out of the box
  const spin = new THREE.Group(); lift.add(spin);       // turns slowly
  const restY = 0.51 + LIFT + DIAMETER / 2;

  let t = 0, rise = 1, energy = 0, hasModel = false;
  const easeOut = x => 1 - Math.pow(1 - x, 3);
  const easeBack = x => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

  return {
    group,
    spinOn: true,
    /** Fit a loaded glTF scene: centred, scaled to DIAMETER, ready to rise. */
    fit(obj){
      const sphere = new THREE.Box3().setFromObject(obj).getBoundingSphere(new THREE.Sphere());
      obj.position.sub(sphere.center);
      const w = new THREE.Group(); w.add(obj); w.scale.setScalar(DIAMETER / (2 * Math.max(sphere.radius, 1e-9)));
      return w;
    },
    setModel(w){ spin.clear(); hasModel = !!w; if(w) spin.add(w); spin.rotation.set(0, 0, 0); this.rise(); },
    clear(){ spin.clear(); hasModel = false; },
    rise(){ rise = 0; },
    update(dt){
      t += dt;
      if(rise < 1) rise = Math.min(1, rise + dt / RISE_S);
      energy += ((hasModel ? 1 : 0.35) - energy) * Math.min(1, dt * 3);
      const k = easeOut(rise);
      lift.position.y = 0.45 + (restY - 0.45) * k;
      lift.scale.setScalar(Math.max(0.05, easeBack(Math.min(1, rise * 1.1))));
      lift.position.y += Math.sin(t * 1.4) * 0.025 * k;            // gentle hover once up
      if(this.spinOn) spin.rotation.y += dt * SPIN;
      const on = energy * (0.35 + 0.65 * k);
      beam.material.uniforms.uOpacity.value = on; beam.material.uniforms.uTime.value = t;
      glow.intensity = 2.2 * on;
      sparks.material.opacity = 0.85 * on;
      for(let i = 0; i < N; i++){
        const s = seeds[i]; s.h += dt * s.v / 1.9; if(s.h > 1){ s.h -= 1; s.a = Math.random() * Math.PI * 2; s.r = Math.random() * 0.38; }
        const rr = s.r * (1 + s.h * 0.6);
        pos[i*3] = Math.cos(s.a + t * 0.3) * rr; pos[i*3+1] = 0.52 + s.h * 1.9; pos[i*3+2] = Math.sin(s.a + t * 0.3) * rr;
      }
      sparksGeo.attributes.position.needsUpdate = true;
    }
  };
}
