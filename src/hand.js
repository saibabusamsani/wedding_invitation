import * as THREE from 'three';

/*
  Procedural, rigged, realistic RIGHT hand (no external model needed).
  Rest pose: back of the hand faces +Z, fingers point +Y, thumb points to -X.  1 unit = 20 cm.
  The skin is ONE seamless mesh: signed-distance shapes (palm, knuckles, 3-joint fingers, thumb, wrist, forearm)
  are blended smoothly, meshed with surface-nets and skinned to 17 bones, so every finger really bends.
*/

const FINGERS = [
  { id: 'index',  x: -.135, y: .500, spread:  .10, len: [.185, .105, .085], r: [.051, .045, .040, .034], wx: -.07 },
  { id: 'middle', x: -.045, y: .515, spread:  .00, len: [.205, .120, .090], r: [.052, .046, .041, .035], wx: -.025 },
  { id: 'ring',   x:  .045, y: .495, spread: -.08, len: [.190, .110, .088], r: [.050, .044, .039, .033], wx: .025 },
  { id: 'pinky',  x:  .130, y: .455, spread: -.19, len: [.150, .085, .075], r: [.043, .038, .034, .029], wx: .065 },
];
const THUMB = { pos: [-.085, .085, -.02], rest: [-.15, 0, .75], len: [.21, .16, .135], r: [.070, .058, .050, .042] };

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const segDist = (S, o, x, y, z) => { // tapered capsule (optionally flattened along z by S[o+8])
  const fl = S[o + 8], zz = z * fl, ax = S[o], ay = S[o + 1], az = S[o + 2], bx = S[o + 3] - ax, by = S[o + 4] - ay, bz = S[o + 5] - az;
  const px = x - ax, py = y - ay, pz = zz - az, h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-12)));
  const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (S[o + 6] + (S[o + 7] - S[o + 6]) * h);
};
const ellDist = (E, o, x, y, z) => {
  const kx = (x - E[o]) / E[o + 3], ky = (y - E[o + 1]) / E[o + 4], kz = (z - E[o + 2]) / E[o + 5];
  const k0 = Math.sqrt(kx * kx + ky * ky + kz * kz), k1 = Math.sqrt((kx / E[o + 3]) ** 2 + (ky / E[o + 4]) ** 2 + (kz / E[o + 5]) ** 2);
  return (k0 * (k0 - 1)) / (k1 + 1e-9);
};
const flatSeg = (a, b, r1, r2, fl = 1) => [a[0], a[1], a[2] * fl, b[0], b[1], b[2] * fl, r1, r2, fl];

/* ---------- skeleton ---------- */
function makeSkeleton() {
  const bones = [], by = {};
  const mk = (name, parent, x, y, z, rot) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); b.rotation.order = 'ZXY'; if (rot) b.rotation.set(rot[0], rot[1], rot[2]); parent && parent.add(b); bones.push(b); by[name] = b; return b; };
  const fore = mk('forearm', null, 0, 0, 0), hand = mk('hand', fore, 0, 0, 0);
  const chains = {};
  FINGERS.forEach((f) => {
    const a = mk(f.id + '0', hand, f.x, f.y, 0, [0, 0, f.spread]), b = mk(f.id + '1', a, 0, f.len[0], 0), c = mk(f.id + '2', b, 0, f.len[1], 0);
    const tip = new THREE.Object3D(); tip.position.set(0, f.len[2], 0); c.add(tip); chains[f.id] = [a, b, c, tip];
  });
  const t0 = mk('thumb0', hand, ...THUMB.pos, THUMB.rest), t1 = mk('thumb1', t0, 0, THUMB.len[0], 0), t2 = mk('thumb2', t1, 0, THUMB.len[1], 0);
  const tt = new THREE.Object3D(); tt.position.set(0, THUMB.len[2], 0); t2.add(tt); chains.thumb = [t0, t1, t2, tt];
  fore.updateMatrixWorld(true);
  return { bones, by, chains, fore };
}

/* ---------- meshing (naive surface nets) ---------- */
function surfaceNets(sdf, min, max, h) {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1, ny = Math.ceil((max[1] - min[1]) / h) + 1, nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const F = new Float32Array(nx * ny * nz), gi = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[gi(i, j, k)] = sdf(min[0] + i * h, min[1] + j * h, min[2] + k * h);
  const cx = nx - 1, cy = ny - 1, cz = nz - 1, cell = new Int32Array(cx * cy * cz).fill(-1), ci = (i, j, k) => i + cx * (j + cy * k);
  const pos = [], E = [[0, 0, 0, 1, 0, 0], [0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1], [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [0, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1], [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [1, 1, 0, 1, 1, 1]];
  const cv = new Float32Array(8);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { const v = F[gi(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))]; cv[c] = v; if (v < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const e of E) {
      const a = cv[e[0] + e[1] * 2 + e[2] * 4], b = cv[e[3] + e[4] * 2 + e[5] * 4]; if ((a < 0) === (b < 0)) continue;
      const t = a / (a - b); sx += e[0] + (e[3] - e[0]) * t; sy += e[1] + (e[4] - e[1]) * t; sz += e[2] + (e[5] - e[2]) * t; n++;
    }
    cell[ci(i, j, k)] = pos.length / 3; pos.push(min[0] + (i + sx / n) * h, min[1] + (j + sy / n) * h, min[2] + (k + sz / n) * h);
  }
  const quads = [], q = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; quads.push(a, b, c, d); };
  for (let k = 1; k < cz; k++) for (let j = 1; j < cy; j++) for (let i = 1; i < cx; i++) {
    const s0 = F[gi(i, j, k)] < 0;
    if (s0 !== F[gi(i + 1, j, k)] < 0 && i < cx) q(cell[ci(i, j - 1, k - 1)], cell[ci(i, j, k - 1)], cell[ci(i, j, k)], cell[ci(i, j - 1, k)]);
    if (s0 !== F[gi(i, j + 1, k)] < 0 && j < cy) q(cell[ci(i - 1, j, k - 1)], cell[ci(i, j, k - 1)], cell[ci(i, j, k)], cell[ci(i - 1, j, k)]);
    if (s0 !== F[gi(i, j, k + 1)] < 0 && k < cz) q(cell[ci(i - 1, j - 1, k)], cell[ci(i, j - 1, k)], cell[ci(i, j, k)], cell[ci(i - 1, j, k)]);
  }
  return { pos, quads };
}

const segPointDist = (p, a, b) => {
  const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, px = p[0] - a.x, py = p[1] - a.y, pz = p[2] - a.z;
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-12)));
  const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t; return [Math.sqrt(dx * dx + dy * dy + dz * dz), t];
};

/* ---------- build ---------- */
export function buildHand({ res = .0115 } = {}) {
  const sk = makeSkeleton(), W = (o) => o.getWorldPosition(new THREE.Vector3());
  const ch = {}; Object.keys(sk.chains).forEach((k) => (ch[k] = sk.chains[k].map(W)));
  const V = (v) => [v.x, v.y, v.z];

  // --- signed distance field (rest pose) ---
  const fin = [], thumb = [], meta = [], ell = [];
  FINGERS.forEach((f) => {
    const P = ch[f.id];
    for (let s = 0; s < 3; s++) fin.push(...flatSeg(V(P[s]), V(P[s + 1]), f.r[s], f.r[s + 1]));
    [0, 1, 2].forEach((s) => { const p = V(P[s]); { const zb = p[2] + (s ? .016 : .02), rb = f.r[s] * (s ? .66 : .72); fin.push(...flatSeg([p[0], p[1], zb], [p[0], p[1], zb], rb, rb)); } }); // knuckle bumps
    meta.push(...flatSeg([f.wx, .03, 0], V(P[0]), .054, .05, 1));
  });
  { const P = ch.thumb; for (let s = 0; s < 3; s++) thumb.push(...flatSeg(V(P[s]), V(P[s + 1]), THUMB.r[s], THUMB.r[s + 1])); }
  ell.push(-.095, .17, -.035, .085, .13, .06); // thenar pad
  ell.push(.115, .24, -.02, .06, .15, .045);   // hypothenar pad
  ell.push(0, .16, -.015, .14, .17, .055);     // palm cushion
  ell.push(-.155, .285, -.005, .092, .145, .060); // broad, softly blended thumb-index webbing
  const wrist = flatSeg([0, -.03, 0], [0, .1, 0], .13, .135, 1.5), fore = flatSeg([0, -.02, 0], [0, -.44, 0], .13, .155, 1.5);
  const FIN = Float64Array.from(fin), THU = Float64Array.from(thumb), MET = Float64Array.from(meta), ELL = Float64Array.from(ell), WR = Float64Array.from(wrist), FO = Float64Array.from(fore);
  const sdf = (x, y, z) => {
    let f = 1e9, t = 1e9, p = 1e9;
    for (let o = 0; o < FIN.length; o += 9) f = Math.min(f, segDist(FIN, o, x, y, z));
    for (let o = 0; o < THU.length; o += 9) t = Math.min(t, segDist(THU, o, x, y, z));
    for (let o = 0; o < MET.length; o += 9) p = smin(p, segDist(MET, o, x, y, z), .035);
    for (let o = 0; o < ELL.length; o += 6) p = smin(p, ellDist(ELL, o, x, y, z), .065);
    p = smin(p, segDist(WR, 0, x, y, z), .05);
    let d = smin(p, f, .055); d = smin(d, t, .075); return smin(d, segDist(FO, 0, x, y, z), .07);
  };
  const min = [-.52, -.47, -.15], max = [.3, .98, .15];
  const { pos, quads } = surfaceNets(sdf, min, max, res);
  const nv = pos.length / 3;

  // --- project onto the surface + smooth normals from the field ---
  const nor = new Float32Array(nv * 3), e = .004;
  for (let v = 0; v < nv; v++) {
    let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    const gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e), gl = Math.hypot(gx, gy, gz) + 1e-9;
    const d = sdf(x, y, z), nx = gx / gl, ny = gy / gl, nz = gz / gl;
    x -= nx * d * .8; y -= ny * d * .8; z -= nz * d * .8; pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
    nor[v * 3] = nx; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nz;
  }
  const idx = [];
  for (let i = 0; i < quads.length; i += 4) {
    const q = [quads[i], quads[i + 1], quads[i + 2], quads[i + 3]];
    [[0, 1, 2], [0, 2, 3]].forEach(([a, b, c]) => {
      let A = q[a], B = q[b], C = q[c];
      const ux = pos[B * 3] - pos[A * 3], uy = pos[B * 3 + 1] - pos[A * 3 + 1], uz = pos[B * 3 + 2] - pos[A * 3 + 2], vx = pos[C * 3] - pos[A * 3], vy = pos[C * 3 + 1] - pos[A * 3 + 1], vz = pos[C * 3 + 2] - pos[A * 3 + 2];
      const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
      const sx = nor[A * 3] + nor[B * 3] + nor[C * 3], sy = nor[A * 3 + 1] + nor[B * 3 + 1] + nor[C * 3 + 1], sz = nor[A * 3 + 2] + nor[B * 3 + 2] + nor[C * 3 + 2];
      if (fx * sx + fy * sy + fz * sz < 0) { const t = B; B = C; C = t; }
      idx.push(A, B, C);
    });
  }

  // --- skin weights: each bone owns the segments it rotates; nearest wins, neighbours blend smoothly at joints ---
  const names = sk.bones.map((b) => b.name), groups = names.map(() => []);
  const own = (n, a, b) => groups[names.indexOf(n)].push([a, b]);
  own('forearm', new THREE.Vector3(0, -.7, 0), new THREE.Vector3(0, 0, 0));
  const w0 = new THREE.Vector3(0, 0, 0);
  FINGERS.forEach((f) => { own('hand', w0, ch[f.id][0]); for (let s = 0; s < 3; s++) own(f.id + s, ch[f.id][s], ch[f.id][s + 1]); });
  own('hand', w0, new THREE.Vector3(0, .3, 0)); own('hand', w0, W(sk.by.thumb0));
  for (let s = 0; s < 3; s++) own('thumb' + s, ch.thumb[s], ch.thumb[s + 1]);
  const skinIndex = new Uint16Array(nv * 4), skinWeight = new Float32Array(nv * 4), SIG = .0016;
  const col = new Float32Array(nv * 3), base = new THREE.Color('#d79b79'), tipC = new THREE.Color('#e08d7b'), knC = new THREE.Color('#b3745a'), palmC = new THREE.Color('#e0a58c'), tmp = new THREE.Color();
  const chainInfo = [...FINGERS.map((f) => ({ id: f.id, len: f.len, r: f.r })), { id: 'thumb', len: THUMB.len, r: THUMB.r }];
  const uv = new Float32Array(nv * 2);
  for (let v = 0; v < nv; v++) {
    const p = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]], ds = groups.map((g) => g.reduce((m, [a, b]) => Math.min(m, segPointDist(p, a, b)[0]), 1e9)), dmin = Math.min(...ds);
    const ws = ds.map((d) => Math.exp(-(d * d - dmin * dmin) / SIG)), order = ws.map((w, i) => i).sort((a, b) => ws[b] - ws[a]).slice(0, 4), sum = order.reduce((s, i) => s + ws[i], 0);
    order.forEach((bi, k) => { skinIndex[v * 4 + k] = bi; skinWeight[v * 4 + k] = ws[bi] / sum; });

    // colour: skin tone, flushed finger tips, darker knuckles, fine crease lines on the back of every joint
    const dors = Math.max(0, Math.min(1, (nor[v * 3 + 2] - .1) / .5));
    tmp.copy(base); let tip = 0, kn = 0, crease = 0;
    for (const c of chainInfo) {
      const P = ch[c.id]; let best = 1e9, bs = 0, cum = 0;
      for (let s = 0; s < 3; s++) { const [d, t] = segPointDist(p, P[s], P[s + 1]); if (d < best) { best = d; bs = cum + t * c.len[s]; } cum += c.len[s]; }
      if (best > c.r[0] * 1.15) continue;
      const total = c.len[0] + c.len[1] + c.len[2], j1 = c.len[0], j2 = c.len[0] + c.len[1];
      tip = Math.max(tip, THREE.MathUtils.smoothstep(bs, total - .075, total));
      const g = (s0, w) => Math.exp(-(((bs - s0) / w) ** 2));
      kn = Math.max(kn, dors * Math.max(g(0, .02), g(j1, .02), g(j2, .016)));
      crease = Math.max(crease, dors * Math.max(g(j1, .0035), .8 * g(j1 - .011, .003), .8 * g(j1 + .011, .003), .7 * g(j2, .003), .6 * g(j2 - .009, .0028), .6 * g(0, .003), .5 * g(.012, .003)));
    }
    tmp.lerp(tipC, tip * .45).lerp(knC, kn * .45);
    if (nor[v * 3 + 2] < -.35) tmp.lerp(palmC, .6); // palm side is lighter, like real skin
    tmp.multiplyScalar(1 - .22 * crease);
    col[v * 3] = tmp.r; col[v * 3 + 1] = tmp.g; col[v * 3 + 2] = tmp.b;
    const ax = Math.abs(nor[v * 3]), ay = Math.abs(nor[v * 3 + 1]), az = Math.abs(nor[v * 3 + 2]); // box-projected UVs for the pore texture
    if (az >= ax && az >= ay) { uv[v * 2] = p[0] * 11; uv[v * 2 + 1] = p[1] * 11; } else if (ax >= ay) { uv[v * 2] = p[2] * 11 + 3; uv[v * 2 + 1] = p[1] * 11; } else { uv[v * 2] = p[0] * 11 + 7; uv[v * 2 + 1] = p[2] * 11; }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  geo.setIndex(idx);

  // --- materials ---
  let bump = null;
  if (typeof document !== 'undefined') { // fine skin pores + micro creases
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 900; i++) { const px = rnd() * 256, py = rnd() * 256, r = 1 + rnd() * 1.6, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(40,40,40,.55)'); g.addColorStop(1, 'rgba(128,128,128,0)'); x.fillStyle = g; x.fillRect(px - r - 1, py - r - 1, r * 2 + 2, r * 2 + 2); }
    x.strokeStyle = 'rgba(70,70,70,.22)'; x.lineWidth = 1; for (let i = 0; i < 260; i++) { const px = rnd() * 256, py = rnd() * 256, a = rnd() * 6.28, l = 6 + rnd() * 14; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    bump = new THREE.CanvasTexture(c); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.anisotropy = 8;
  }
  const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .52, metalness: 0, clearcoat: .22, clearcoatRoughness: .45, sheen: 1, sheenRoughness: .55, sheenColor: new THREE.Color('#ff8f7a'), emissive: new THREE.Color('#7a2f1f'), emissiveIntensity: .14, bumpMap: bump, bumpScale: bump ? 1.1 : 0 });
  const nailMat = new THREE.MeshPhysicalMaterial({ color: '#f3cdc3', roughness: .22, clearcoat: 1, clearcoatRoughness: .08, emissive: '#a05a50', emissiveIntensity: .1 });
  const cloth = new THREE.MeshStandardMaterial({ color: '#f2e4c4', roughness: .62, metalness: .05, side: THREE.DoubleSide, emissive: '#6b5a33', emissiveIntensity: .12 });
  const gold = new THREE.MeshPhysicalMaterial({ color: '#e2b650', emissive: '#4a3208', emissiveIntensity: .7, metalness: 1, roughness: .26, clearcoat: .6 });

  const mesh = new THREE.SkinnedMesh(geo, skin); mesh.frustumCulled = false;
  const holder = new THREE.Group(); holder.add(sk.fore); holder.add(mesh); holder.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(sk.bones); mesh.bind(skeleton, mesh.matrixWorld);

  // nails (children of the last finger bone, so they follow every bend)
  const nailGeo = new THREE.SphereGeometry(1, 20, 14);
  const addNail = (bone, len, r) => { const n = new THREE.Mesh(nailGeo, nailMat); n.position.set(0, len * .56, r * .86); n.scale.set(r * .72, len * .46, .0085); n.rotation.x = -.06; bone.add(n); return n; };
  FINGERS.forEach((f) => addNail(sk.by[f.id + '2'], f.len[2], f.r[3] * 1.05));
  { const n = addNail(sk.by.thumb2, THUMB.len[2], THUMB.r[3] * 1.12); n.rotation.y = .35; n.position.x = -.004; }

  // ivory sleeve with a gold cuff band
  const prof = []; for (let i = 0; i <= 14; i++) { const t = i / 14; prof.push(new THREE.Vector2(.172 + .05 * t * t + .012 * t, -.2 - t * .62)); }
  const sleeve = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), cloth); sleeve.scale.z = .8; sk.fore.add(sleeve);
  const band = new THREE.Mesh(new THREE.TorusGeometry(.176, .016, 12, 48), gold); band.rotation.x = Math.PI / 2; band.position.y = -.205; band.scale.y = .8; sk.fore.add(band);
  const band2 = new THREE.Mesh(new THREE.TorusGeometry(.18, .008, 10, 48), gold); band2.rotation.x = Math.PI / 2; band2.position.y = -.245; band2.scale.y = .8; sk.fore.add(band2);

  const chainTip = ['forearm', 'hand', 'index0', 'index1', 'index2'].map((n) => sk.by[n]).concat(sk.chains.index[3]);
  return { holder, mesh, skeleton, by: sk.by, chain: sk.chains, chainTip, mats: { skin, nailMat, cloth, gold, bump }, stats: { verts: nv, tris: idx.length / 3 } };
}

/* ---------- pose: finger curls (0 open .. 1 fist), thumb, wrist ---------- */
const FP = { mcp: -1.42, pip: -1.72, dip: -1.05 };
export function poseHand(rig, p) {
  const B = rig.by;
  ['index', 'middle', 'ring', 'pinky'].forEach((n) => {
    const c = p[n] ?? 0, k = n === 'pinky' ? 1.08 : 1;
    B[n + '0'].rotation.x = FP.mcp * c * k; B[n + '1'].rotation.x = FP.pip * c * k; B[n + '2'].rotation.x = FP.dip * c * k;
  });
  const t = p.thumb ?? 0; // 0 = open, 1 = tucked across the fist
  B.thumb0.rotation.set(THUMB.rest[0] - .55 * t, 0, THUMB.rest[2] - .42 * t); // folds in: base swings toward the palm...
  B.thumb1.rotation.set(-.45 * t, 0, -.95 * t); B.thumb2.rotation.set(-.35 * t, 0, -.7 * t); // ...and the two joints curl across the fingers
  B.hand.rotation.set(p.wx ?? 0, p.wy ?? 0, p.wz ?? 0);
}

/* the tip of the index finger in the holder's space (used to pin the fingertip on the touch point) */
const _m = new THREE.Matrix4(), _v = new THREE.Vector3();
export function tipPosition(rig, out = _v) {
  _m.identity(); rig.chainTip.forEach((b) => { b.updateMatrix(); _m.multiply(b.matrix); });
  return out.setFromMatrixPosition(_m);
}

let cache = null;
export const getHand = () => (cache ??= buildHand());
