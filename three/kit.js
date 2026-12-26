/* Kit for 3D camera-reference videos in Three.js. 16:9, 24 fps, one unbroken take.
   Same names, sizes and rules as scripts/kit.py: metres and seconds, +Y is "front", +X is right, +Z is up.
   Everything here is global in a scene file, so a scene needs no imports. Vectors can be [x, y, z] or V(x, y, z).
   Read references/three-kit.md for how to use it. By @neuraltech.ai */
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Output, Mp4OutputFormat, BufferTarget, CanvasSource, canEncodeVideo } from 'mediabunny';

const FPS = 24, TAU = Math.PI * 2, PI = Math.PI, { sin, cos, hypot, atan2, sqrt, exp, floor, min, max, abs } = Math;
const rad = d => d * PI / 180, deg = r => r * 180 / PI;
const V = (x = 0, y = 0, z = 0) => x.isVector3 ? x.clone() : Array.isArray(x) ? new THREE.Vector3(x[0], x[1], x[2] || 0) : new THREE.Vector3(x, y, z);
const add = (...p) => p.reduce((a, b) => a.add(V(b)), V()), sub = (a, b) => V(a).sub(V(b)), mul = (a, k) => V(a).multiplyScalar(k);

// ------------------------------------------------------------------ maths
const clamp = (x, a = 0, b = 1) => max(a, min(b, x)), lerp = (a, b, u) => a + (b - a) * u;
const smooth = u => (u = clamp(u), u * u * (3 - 2 * u)), smoother = u => (u = clamp(u), u * u * u * (u * (u * 6 - 15) + 10));
const ramp = (x, a, b) => b === a ? +(x >= a) : smooth((x - a) / (b - a)), pulse = (x, a, b, c, d) => ramp(x, a, b) * (1 - ramp(x, c, d));

/** seeded random: rn = new Random(3); rn.uniform(a, b), rn.choice(list), rn.random() */
class Random {
  constructor(seed = 0) { this.s = (seed * 2654435761 + 1013904223) >>> 0; for (let i = 0; i < 4; i++) this.random(); }
  random() { let t = this.s = (this.s + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  uniform(a, b) { return a + (b - a) * this.random(); }
  choice(l) { return l[floor(this.random() * l.length)]; }
}
const range = (a, b, s = 1) => { if (b === undefined) { b = a; a = 0; } const o = []; for (let x = a; s > 0 ? x < b : x > b; x += s) o.push(x); return o; };

/** Smooth curve through [time, value] keys. Never overshoots. Last argument {hold: true}: slows down to a stop. Value = number or [x, y, z] */
function Track(...keys) {
  const hold = !Array.isArray(keys.at(-1)) && keys.pop().hold, t = keys.map(k => k[0]), vec = typeof keys[0][1] !== 'number', n = t.length;
  const vals = keys.map(k => vec ? V(k[1]).toArray() : [k[1]]);
  const ch = vals[0].map((_, c) => {
    const y = vals.map(v => v[c]); if (n === 1) return [y, [0]];
    const d = range(n - 1).map(i => (y[i + 1] - y[i]) / (t[i + 1] - t[i])), m = [d[0], ...Array(n - 2).fill(0), d[n - 2]];
    for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const h0 = t[i] - t[i - 1], h1 = t[i + 1] - t[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    if (hold) m[n - 1] = 0; return [y, m];
  });
  const ev = ([y, m], x) => {
    if (x <= t[0]) return y[0]; if (x >= t[n - 1]) return y[n - 1]; let i = 0; while (x > t[i + 1]) i++;
    const h = t[i + 1] - t[i], u = (x - t[i]) / h; return (1 + 2 * u) * (1 - u) ** 2 * y[i] + u * (1 - u) ** 2 * h * m[i] + u * u * (3 - 2 * u) * y[i + 1] + u * u * (u - 1) * h * m[i + 1];
  };
  return x => { const r = ch.map(c => ev(c, x)); return vec ? V(r) : r[0]; };
}

/** speed keys [screen second, multiplier] -> story time. C(t), and C.screen(s) the other way round */
function Clock(total, ...keys) {
  const SUB = 16, sp = keys.length ? Track(...keys) : () => 1, acc = [0];
  for (let i = 0; i < total * FPS * SUB + 4 * SUB; i++) acc.push(acc[i] + sp((i + .5) / (FPS * SUB)) / (FPS * SUB));
  const C = t => { const x = clamp(t * FPS * SUB, 0, acc.length - 1.001), i = floor(x); return lerp(acc[i], acc[i + 1], x - i); };
  C.screen = s => { let lo = 0, hi = total; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (C(m) < s) lo = m; else hi = m; } return lo; };
  return C;
}

/** smooth curve through points, walked in metres */
class Path {
  constructor(pts, res = 40) {
    const p = pts.map(q => V(q)); p.unshift(sub(mul(p[0], 2), p[1])); p.push(sub(mul(p.at(-1), 2), p.at(-2))); this.q = [];
    for (let i = 1; i < p.length - 2; i++) for (let k = 0; k < res; k++) {
      const u = k / res, [a, b, c, d] = [p[i - 1], p[i], p[i + 1], p[i + 2]], f = x => .5 * (2 * b[x] + (c[x] - a[x]) * u + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * u * u + (-a[x] + 3 * b[x] - 3 * c[x] + d[x]) * u ** 3);
      this.q.push(V(f('x'), f('y'), f('z')));
    }
    this.q.push(p.at(-2).clone()); this.s = [0]; for (let i = 1; i < this.q.length; i++) this.s.push(this.s[i - 1] + this.q[i].distanceTo(this.q[i - 1])); this.length = this.s.at(-1);
  }
  pos(d) {
    const q = this.q, n = q.length; if (d <= 0) return add(q[0], mul(sub(q[0], q[1]).normalize(), -d)); if (d >= this.length) return add(q[n - 1], mul(sub(q[n - 1], q[n - 2]).normalize(), d - this.length));
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.s[m] <= d) lo = m; else hi = m; } return q[lo].clone().lerp(q[hi], (d - this.s[lo]) / max(1e-9, this.s[hi] - this.s[lo]));
  }
  dir(d, w = .6) { return sub(this.pos(d + w), this.pos(d - w)).normalize(); }
  yaw(d, w = .6) { const v = this.dir(d, w); return atan2(-v.x, v.y); }
  curv(d, w = 3) { const a = this.dir(d - w, .5), b = this.dir(d + w, .5); return atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y) / (2 * w); }
}
/** point at [right, ahead, up] metres from the spot d along a path */
const onpath = (path, d, off, w = 4) => { const f = path.dir(d + off[1], w); return add(path.pos(d + off[1]), mul(V(f.y, -f.x, 0).normalize(), off[0]), [0, 0, off[2]]); };

const hash = (i, s) => { let h = Math.imul(i * 7919 + s * 104729 | 0, 0x5bd1e995); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ h >>> 15) >>> 0) / 4294967295 * 2 - 1; };
/** soft random over time, for props. Never for the camera */
const noise = (x, seed = 0) => { const i = floor(x); return lerp(hash(i, seed), hash(i + 1, seed), smooth(x - i)); };
const PERM = (() => { const r = new Random(77), p = range(256); for (let i = 255; i > 0; i--) { const j = floor(r.random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return p.concat(p); })();
const perlin = (x, y, z) => {
  const X = floor(x), Y = floor(y), Z = floor(z), f = t => t * t * t * (t * (t * 6 - 15) + 10), a = X & 255, b = Y & 255, c = Z & 255; x -= X; y -= Y; z -= Z; const u = f(x), v = f(y), w = f(z);
  const g = (h, x, y, z) => { h &= 15; const p = h < 8 ? x : y, q = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -p : p) + (h & 2 ? -q : q); };
  const A = PERM[a] + b, B = PERM[a + 1] + b, P = (i, dx, dy, dz) => g(PERM[i + c + dz], x - dx, y - dy, z - dz);
  const L = dz => lerp(lerp(P(PERM[A], 0, 0, dz), P(PERM[B], 1, 0, dz), u), lerp(P(PERM[A + 1], 0, 1, dz), P(PERM[B + 1], 1, 1, dz), u), v); return lerp(L(0), L(1), w);
};
/** natural hills and ripples: 20 * n3(x, y, 80) */
const n3 = (x, y, s, o = 0) => perlin(x / s + o, y / s - o, o * 1.7);

// fog: straight from start to end by real distance, and never fully hides an object (same as the Blender kit)
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = length( mvPosition.xyz );\n#endif';
THREE.ShaderChunk.fog_fragment = '#ifdef USE_FOG\n gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, .97 * clamp( ( vFogDepth - fogNear ) / ( fogFar - fogNear ), 0., 1. ) );\n#endif';

/** move something: place(ob, [x, y, z], [rx, ry, rz], scale). Rotation in radians. Leave out what should not change */
const place = (ob, loc, rot, scale) => { if (loc) ob.position.copy(V(loc)); if (rot) ob.rotation.set(rot[0], rot[1], rot[2]); if (scale !== undefined) typeof scale === 'number' ? ob.scale.setScalar(max(1e-4, scale)) : ob.scale.set(...scale.map(s => max(1e-4, s))); return ob; };
const look = (p, g, roll = 0) => { const m = new THREE.Matrix4(), d = sub(g, p).normalize(); m.lookAt(V(p), V(g), abs(d.z) > .9999 ? V(0, 1, 0) : V(0, 0, 1)); return new THREE.Quaternion().setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), roll)); };

// ------------------------------------------------------------------ scene
class Scene {
  constructor(name, { total = 8, sky = '#BFD3E2', fog = [60, 400], sun = [50, 0, 35], sun_e = 3.2, amb = .9, lens = 24, clip = [.02, 3000], fill = [], shadow } = {}) {
    Object.assign(this, { name, total, lens, clip, geo: {}, mats: {}, solids: [] }); this.shadow = shadow || clamp(fog[1] * .4, 8, 500);
    const w = this.world = new THREE.Scene(); w.background = new THREE.Color(sky); w.fog = new THREE.Fog(sky, ...fog); this.root = new THREE.Group(); w.add(this.root);
    const way = r => V(0, 0, 1).applyEuler(new THREE.Euler(rad(r[0]), rad(r[1]), rad(r[2]), 'ZYX'));
    const sky_ = new THREE.Color(sky), h = new THREE.HemisphereLight(sky_, sky_.clone().multiplyScalar(.5), amb * PI); h.position.set(0, 0, 1); w.add(h);
    const s = this.sun = new THREE.DirectionalLight('#ffffff', sun_e); s.dir = way(sun); s.castShadow = true; s.shadow.mapSize.set(4096, 4096); s.shadow.radius = 2.5; w.add(s, s.target);
    for (const [r, e, c] of fill) { const f = new THREE.DirectionalLight(c, e); f.position.copy(way(r)); w.add(f); }                  // shadowless fill, keeps the dark side readable
    this.cam = new THREE.PerspectiveCamera(50, 16 / 9, ...clip);
  }
  mat(col, glow = 0, alpha = 1, soft = false) {
    const key = [col, glow, alpha, soft].join(); if (this.mats[key]) return this.mats[key];
    const c = new THREE.Color(col), o = { color: glow ? c.multiplyScalar(glow) : c, side: THREE.DoubleSide, transparent: alpha < 1, opacity: alpha, depthWrite: alpha >= 1 };
    return this.mats[key] = glow ? new THREE.MeshBasicMaterial(o) : new THREE.MeshLambertMaterial({ ...o, flatShading: !soft });
  }
  _add(key, build, loc, col, { rot = [0, 0, 0], parent, solid = true, glow = 0, alpha = 1, soft = false, small = false, name } = {}) {
    const g = this.geo[key] ||= build(), ob = new THREE.Mesh(g, this.mat(col, glow, alpha, soft)); ob.name = name || String(key).split(',')[0]; ob.rotation.order = 'ZYX'; ob.castShadow = alpha >= 1 && !glow; ob.receiveShadow = true; if (small) ob.layers.set(1);   // layer 1 = not in the grey movement video
    place(ob, loc, rot); (parent || this.root).add(ob); if (solid) this.solids.push(ob); return ob;
  }
  empty(name = 'e', loc = [0, 0, 0], parent, rot = [0, 0, 0]) { const e = new THREE.Group(); e.name = name; e.rotation.order = 'ZYX'; place(e, loc, rot); (parent || this.root).add(e); return e; }

  // ---- shapes: S.box(size, place, colour, {rot, parent, solid, glow, alpha, ...})
  box(size, loc = [0, 0, 0], col = '#999999', o = {}) {
    const b = o.bevel ?? min(...size) * .08, h = size.map(x => x / 2);
    return this._add(['box', ...size, b], () => { if (b <= 0) return new THREE.BoxGeometry(...size); const p = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let a = 0; a < 3; a++) p.push(V([x, y, z].map((s, i) => s * (h[i] - (i === a ? 0 : b))))); return new ConvexGeometry(p); }, loc, col, o);
  }
  cyl(r, h, loc = [0, 0, 0], col = '#999999', o = {}) { const r2 = o.r2 ?? r, seg = o.seg || 24; return this._add(['cyl', r, r2, h, seg], () => new THREE.CylinderGeometry(r2, r, h, seg).rotateX(PI / 2), loc, col, o); }
  ball(r, loc = [0, 0, 0], col = '#999999', o = {}) { const sc = o.scale || [1, 1, 1], seg = o.seg || 20; return this._add(['ball', r, ...sc, seg], () => new THREE.SphereGeometry(r, seg, seg >> 1).rotateX(PI / 2).scale(...sc), loc, col, { soft: true, ...o }); }
  rock(r, loc = [0, 0, 0], col = '#8A8177', o = {}) {
    const { seed = 0, scale: sc = [1, 1, 1], rough = .28, sub: n = 2 } = o;
    return this._add(['rock', r, seed, ...sc, rough, n], () => { let g = new THREE.IcosahedronGeometry(r, 2 ** (n - 1) - 1); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, r * 1e-3); const p = g.attributes.position, rn = new Random(seed); for (let i = 0; i < p.count; i++) { const k = 1 + rn.uniform(-rough, rough); p.setXYZ(i, p.getX(i) * k * sc[0], p.getY(i) * k * sc[1], p.getZ(i) * k * sc[2]); } g.computeVertexNormals(); return g; }, loc, col, o);
  }
  ring(R, r, loc = [0, 0, 0], col = '#999999', o = {}) { const { seg = 48, n = 10 } = o; return this._add(['ring', R, r, seg, n], () => new THREE.TorusGeometry(R, r, n, seg), loc, col, { soft: true, ...o }); }
  /** your own shape. verts = [[x, y, z], ...], faces = [[0, 1, 2, 3], ...] */
  mesh(key, verts, faces, col, o = {}) {
    return this._add(key, () => { const g = new THREE.BufferGeometry(), p = new Float32Array(verts.length * 3), ix = []; verts.forEach((v, i) => { v = v.isVector3 ? v.toArray() : v; p.set(v, i * 3); }); for (const f of faces) for (let i = 1; i < f.length - 1; i++) ix.push(f[0], f[i], f[i + 1]); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }, o.loc || [0, 0, 0], col, o);
  }
  /** flat plate of thickness h from an outer loop [[x, y], ...] with hole loops cut out */
  plate(key, outer, holes, h, col, o = {}) { return this._add(key, () => { const p = l => l.map(q => new THREE.Vector2(q[0], q[1])), s = new THREE.Shape(p(outer)); s.holes = holes.map(l => new THREE.Path(p(l))); return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).translate(0, 0, -h / 2); }, o.loc || [0, 0, 0], col, o); }
  gear(key, R, teeth, h, col, o = {}) {
    const { spokes = 5, hub = .22, rim = .82, spoke = .09 } = o, out = [], holes = [], at = (r, a) => [r * cos(a), r * sin(a)];
    for (let i = 0; i < teeth; i++) for (const [d, r] of [[0, .93], [.22, .93], [.36, 1.04], [.64, 1.04], [.78, .93]]) out.push(at(R * r, TAU * (i + d) / teeth));
    for (let j = 0; j < spokes; j++) { const a0 = TAU * j / spokes, a1 = TAU * (j + 1) / spokes, arc = r => range(11).map(i => at(r, lerp(a0 + spoke * R / r, a1 - spoke * R / r, i / 10))); holes.push([...arc(rim * R), ...arc(hub * R).reverse()]); }
    return this.plate(key, out, holes, h, col, o);
  }
  /** flat road or river along a Path */
  ribbon(key, path, width, col, { z = 0, step = 2, d0 = 0, d1 = path.length, off = 0, ...o } = {}) {
    const n = max(2, floor((d1 - d0) / step)), vs = [], fs = []; for (let i = 0; i <= n; i++) { const d = lerp(d0, d1, i / n), t = path.dir(d), s = V(t.y, -t.x, 0).normalize(); for (const k of [-.5, .5]) vs.push(add(path.pos(d), mul(s, off + k * width), [0, 0, z])); if (i) fs.push([2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i]); }
    return this.mesh(key, vs, fs, col, { solid: false, ...o });
  }

  /** update(s, t) places the actors and returns [camera position, look-at point, roll, lens]. s = story time (slowed by the clock), t = screen time.
      follow = the object a fast camera travels with. smooth = strength of the camera smoothing in seconds (0 = off, .30 = film-like glide) */
  bake(update, { clock = t => t, follow, smooth: sm = .3 } = {}) {
    const n = this.n = Math.round(this.total * FPS), P = [], Q = [], L = [], A = [], all = []; this.root.traverse(o => all.push(o)); const first = new Map(), moves = new Set();
    this.at = t => { const r = update(clock(t), t); this.root.updateMatrixWorld(true); return r; };
    for (let f = 0; f < n; f++) {
      const [p, g, roll = 0, lens = this.lens] = this.at(f / FPS), q = g.isQuaternion ? g.clone() : look(p, g, roll); if (f && new THREE.Quaternion(...Q[f - 1]).dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      A.push(follow ? follow.getWorldPosition(V()).toArray() : [0, 0, 0]); P.push(V(p).toArray()); Q.push(q.toArray()); L.push([lens, g.isQuaternion ? this.shadow : V(p).distanceTo(V(g)) * 12]);
      for (const o of all) { const s = o.visible + ' ' + o.matrix.elements.map(x => x.toFixed(5)).join(); if (!f) first.set(o, s); else if (!moves.has(o) && first.get(o) !== s) moves.add(o); }
    }
    const rel = gauss(P.map((p, i) => p.map((x, k) => x - A[i][k])), sm); this.P = rel.map((p, i) => p.map((x, k) => x + A[i][k])); this.Q = gauss(Q, sm); this.L = gauss(L, sm);
    // everything that never moves is joined into a few big meshes: much faster
    const bag = {}, still = o => { for (let p = o; p && p !== this.root; p = p.parent) if (moves.has(p) || !p.visible) return false; return true; };
    for (const o of all) if (o.isMesh && still(o)) (bag[o.material.uuid + o.castShadow] ||= []).push(o);
    for (const l of Object.values(bag)) {
      if (l.length < 2) continue;
      const g = mergeGeometries(l.map(o => { let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.morphAttributes = {}; return g.applyMatrix4(o.matrixWorld); }));
      const m = new THREE.Mesh(g, l[0].material); m.castShadow = l[0].castShadow; m.receiveShadow = true; this.world.add(m); for (const o of l) { o.layers.disableAll(); o.joined = true; }
    }
  }
  /** set the world and the camera to screen time t (between frames too, for motion blur) */
  seek(t) {
    this.at(t); const x = max(0, t * FPS), i = min(floor(x), this.n - 2), u = x - i, g = a => a[i].map((v, k) => lerp(v, a[i + 1][k], u)), c = this.cam;
    c.position.fromArray(g(this.P)); c.quaternion.fromArray(g(this.Q)).normalize(); const [lens, near] = g(this.L); c.fov = deg(2 * Math.atan(18 / lens * 9 / 16)); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
    const s = this.sun, D = clamp(near, min(60, this.shadow), this.shadow), sc = s.shadow.camera, mid = add(c.position, mul(V(0, 0, -1).applyQuaternion(c.quaternion), D * .45)), e = D * .75, tx = 2 * e / 4096;        // the shadow area walks with the camera, and is small (sharp) in close shots
    const r = V(0, 1, 0).cross(s.dir).normalize(), up = s.dir.clone().cross(r), a = Math.round(mid.dot(r) / tx) * tx, b = Math.round(mid.dot(up) / tx) * tx; mid.copy(add(mul(r, a), mul(up, b), mul(s.dir, mid.dot(s.dir))));
    s.target.position.copy(mid); s.position.copy(add(mid, mul(s.dir, D * 2))); Object.assign(sc, { left: -e, right: e, top: e, bottom: -e, near: .1, far: D * 4 }); sc.up.copy(up); sc.updateProjectionMatrix(); s.shadow.bias = -.0004; s.shadow.normalBias = tx * 1.6;
  }
  /** problems worth fixing before a render */
  check({ subject, near = .15, ignore = [] } = {}) {
    const out = [], tri = new THREE.Triangle(), h = V(), inv = new THREE.Matrix4(); let prev;
    for (let f = 0; f < this.n; f += 2) {
      this.seek(f / FPS); const c = this.cam.position; let best = [1e9];
      for (const o of this.solids) {
        if (ignore.includes(o) || !o.visible) continue; const g = o.geometry; g.boundingSphere || g.computeBoundingSphere(); const k = o.matrixWorld.getMaxScaleOnAxis(), bs = g.boundingSphere; if (k < 1e-4 || h.copy(bs.center).applyMatrix4(o.matrixWorld).distanceTo(c) - bs.radius * k > near * 3) continue;
        const p = c.clone().applyMatrix4(inv.copy(o.matrixWorld).invert()), a = g.attributes.position, ix = g.index, m = ix ? ix.count : a.count; let bd = 1e9; const bp = V();
        for (let i = 0; i < m; i += 3) { const j = q => ix ? ix.getX(i + q) : i + q; tri.a.fromBufferAttribute(a, j(0)); tri.b.fromBufferAttribute(a, j(1)); tri.c.fromBufferAttribute(a, j(2)); tri.closestPointToPoint(p, h); const d = h.distanceToSquared(p); if (d < bd) { bd = d; bp.copy(h); } }
        const d = bp.applyMatrix4(o.matrixWorld).distanceTo(c); if (d < best[0]) best = [d, o.name];
      }
      if (best[0] < near) out.push([f, `camera is ${best[0].toFixed(2)} m from ${best[1]} (inside or touching)`]);
      const q = this.cam.quaternion.clone(); if (prev) { const a = deg(q.angleTo(prev)) / 2; if (a > 6) out.push([f, `camera turns ${a.toFixed(1)} degrees per frame, too fast`]); } prev = q;
      if (subject) { const p = subject.getWorldPosition(V()).project(this.cam); if (abs(p.x) > 1 || abs(p.y) > 1 || p.z > 1) out.push([f, 'subject is out of frame']); }
    }
    const sp = range(1, this.n).map(i => hypot(...this.P[i].map((x, k) => x - this.P[i - 1][k]))), avg = sp.reduce((a, b) => a + b, 0) / sp.length;
    const runs = []; for (const [f, m] of out) { const key = m.startsWith('camera turns') ? 'turn' : m.split(' m from ').at(-1), r = runs.find(r => r.key === key && f - r.end <= 4); if (r) r.end = f; else runs.push({ key, f, end: f, m }); }
    console.log(`CHECK ${this.name}: ${runs.length} problem(s). Camera top speed is ${(max(...sp) / max(1e-9, avg)).toFixed(1)}x its average.`);
    for (const { f, end, m } of runs) console.log(`  ${(f / FPS).toFixed(2)} to ${(end / FPS).toFixed(2)} s  ${m}`); return runs;
  }
  finish(o = {}) { this.todo = o; globalThis.SHOT = this; }
}

/** smooth along time; the ends are mirrored, so the first and last frame stay put */
function gauss(a, sec) {
  const s = sec * FPS, n = a.length, r = min(floor(4 * s), n - 1); if (s <= 0 || r < 1) return a; const k = range(-r, r + 1).map(i => exp(-.5 * (i / s) ** 2)), K = k.reduce((x, y) => x + y, 0);
  const at = i => i < 0 ? a[-i].map((x, c) => 2 * a[0][c] - x) : i >= n ? a[2 * n - 2 - i].map((x, c) => 2 * a[n - 1][c] - x) : a[i];
  return a.map((_, i) => { const o = a[0].map(() => 0); for (let j = -r; j <= r; j++) { const v = at(i + j); for (let c = 0; c < o.length; c++) o[c] += v[c] * k[j + r] / K; } return o; });
}

// ------------------------------------------------------------------ people
class Figure {
  /** blocky jointed body, height h (1.8 = person, 60 = giant), faces +Y */
  constructor(S, name, h = 1.8, col = '#D9772B', { limb = col, skin = '#C99066', dark = '#3A3A40', bulk = 1, root, solid = true, soft = false } = {}) {
    const k = this.k = h / 1.8, E = (n, l, p) => S.empty(name + n, l.map(x => x * k), p), m = a => a.map(x => x * k);
    const B = (sz, l, c, p, o = {}) => {
      if (!soft) return S.box(m(sz), m(l), c, { parent: p, solid, ...o });
      if (c === '#15171C') { const w = sz[0] * k, [, y, z] = m(l); for (const q of [-1, 1]) S.ball(w * .1, [q * w * .3, y - w * .04, z], '#1A1310', { parent: p, solid: false, seg: 10 }); return S.ball(w * .12, [0, y, z - w * .3], '#8F6140', { parent: p, solid: false, seg: 10 }); }
      return rbox(S, m(sz).map(x => x * 1.08), m(l), c, { parent: p, solid });
    };
    this.S = S; this.root = root || S.empty(name); this.hips = E('_hips', [0, 0, .92], this.root); B([.34 * bulk, .2 * bulk, .2], [0, 0, 0], dark, this.hips);
    this.chest = E('_chest', [0, 0, .1], this.hips); this.body = B([.42 * bulk, .25 * bulk, .5], [0, 0, .25], col, this.chest); this.neck = E('_neck', [0, 0, .52], this.chest);
    this.head = B([.2, .23, .26], [0, .01, .17], skin, this.neck, { bevel: .04 * k }); B([.14, .03, .05], [0, .125, .2], '#15171C', this.neck); this.j = {};
    for (const [sd, sx] of [['L', -1], ['R', 1]]) {
      const sh = E('_sh' + sd, [sx * (.21 * bulk + .07), 0, .44], this.chest); B([.12 * bulk, .13 * bulk, .32], [0, 0, -.14], limb, sh); const el = E('_el' + sd, [0, 0, -.3], sh); B([.1 * bulk, .11 * bulk, .28], [0, 0, -.13], limb, el); const hd = E('_hd' + sd, [0, 0, -.28], el); B([.1 * bulk, .12 * bulk, .13], [0, 0, -.06], skin, hd);
      const hp = E('_hp' + sd, [sx * .1 * bulk, 0, -.04], this.hips); B([.15 * bulk, .17 * bulk, .44], [0, 0, -.2], dark, hp); const kn = E('_kn' + sd, [0, 0, -.42], hp); B([.12 * bulk, .13 * bulk, .42], [0, 0, -.2], dark, kn); const ft = E('_ft' + sd, [0, 0, -.42], kn); B([.12 * bulk, .28 * bulk, .08], [0, .06, 0], '#22242A', ft);
      Object.assign(this.j, { ['sh' + sd]: sh, ['el' + sd]: el, ['hd' + sd]: hd, ['hp' + sd]: hp, ['kn' + sd]: kn, ['ft' + sd]: ft });
    }
  }
  /** degrees: shL [fwd, out, twist], elL bend, hpL [fwd, out], knL bend, ftL up, hips [dx, dy, dz], lean / chest / neck [fwd, side, twist] */
  pose(p = {}) {
    const k = this.k, J = this.j, R = (o, a, b = 0, c = 0) => o.rotation.set(rad(a), rad(b), rad(c));
    for (const [sd, sx] of [['L', -1], ['R', 1]]) { let a = p['sh' + sd] || [0, 6]; R(J['sh' + sd], a[0], -sx * a[1], a[2] || 0); R(J['el' + sd], p['el' + sd] ?? 12); R(J['hd' + sd], p['hd' + sd] ?? 0); a = p['hp' + sd] || [0, 3]; R(J['hp' + sd], a[0], -sx * a[1], a[2] || 0); R(J['kn' + sd], -(p['kn' + sd] ?? 4)); R(J['ft' + sd], p['ft' + sd] ?? 0); }
    const d = p.hips || [0, 0, 0]; this.hips.position.set(d[0] * k, d[1] * k, (.92 + d[2]) * k); for (const [o, n] of [[this.hips, 'lean'], [this.chest, 'chest'], [this.neck, 'neck']]) { const a = p[n] || [0, 0, 0]; R(o, -a[0], a[1], a[2]); }
  }
  /** put the palm on a world point. Call after pose() and after placing the root */
  reach(sd, T, elbow = [0, -.5, -1]) {
    let r = this.root; while (r.parent) r = r.parent; r.updateMatrixWorld(true); const k = this.k, a = .3 * k, b = .34 * k, sh = this.j['sh' + sd], v = V(T).applyMatrix4(this.chest.matrixWorld.clone().invert()).sub(sh.position), d = clamp(v.length(), .1 * k, (a + b) * .999); v.normalize();
    const be = PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1)), g = atan2(b * sin(be), a + b * cos(be)), X = v.clone().cross(mul(elbow, -1)).normalize(), Z = mul(v, -1), Y = Z.clone().cross(X);
    sh.rotation.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z).multiply(new THREE.Matrix4().makeRotationX(-g)), 'ZYX'); this.j['el' + sd].rotation.set(be, 0, 0); this.j['hd' + sd].rotation.set(0, 0, 0);
  }
  /** run cycle, ph in cycles. amp .45 and lean 4 = walk */
  run(ph, { amp = 1, lean = 14, ...extra } = {}) {
    const s = sin(TAU * ph), c = cos(TAU * ph), w = cos(TAU * ph + .5); this.pose({ hpL: [10 + 46 * s * amp, 2], hpR: [10 - 46 * s * amp, 2], knL: 20 + 62 * amp * clamp(.5 + .5 * w), knR: 20 + 62 * amp * clamp(.5 - .5 * w), shL: [-44 * s * amp, 8], shR: [44 * s * amp, 8], elL: 85, elR: 85, hips: [0, 0, -.06 + .05 * abs(c) * amp], lean: [lean, 0, 7 * s], chest: [0, 0, -14 * s], ...extra });
  }
}
const DEF = { shL: [0, 6, 0], shR: [0, 6, 0], elL: 12, elR: 12, hpL: [0, 3, 0], hpR: [0, 3, 0], knL: 4, knR: 4, ftL: 0, ftR: 0, hdL: 0, hdR: 0, hips: [0, 0, 0], lean: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0] };
const blend = (a, b, u) => Object.fromEntries(Object.entries(DEF).map(([k, d]) => { const x = a[k] ?? d, y = b[k] ?? d; return [k, Array.isArray(d) ? d.map((_, i) => lerp(x[i] || 0, y[i] || 0, u)) : lerp(x, y, u)]; }));
/** blend poses over time: M.pose(poses([[0, {...}], [1.5, {...}]], s)) */
const poses = (keys, s) => { if (s <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (s <= keys[i][0]) return blend(keys[i - 1][1], keys[i][1], smooth((s - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]))); return keys.at(-1)[1]; };
/** person with round limbs and hair: Person(S, "hero", 1.8, "#E0532F", {dark: "#34404E"}). child: true = bigger head, for heights of .9 to 1.4 */
function Person(S, name, h = 1.8, col = '#D9772B', { hair = '#1B1714', child = false, ...o } = {}) {
  const f = new Figure(S, name, h, col, { ...o, soft: true }), k = f.k; if (child) f.neck.scale.setScalar(1.5);
  if (hair) { S.ball(.135 * k, [0, -.02 * k, .22 * k], hair, { parent: f.neck, scale: [.95, 1.02, .95], solid: false }); rbox(S, [.36 * k, .22 * k, .16 * k], [0, 0, .43 * k], col, { parent: f.chest, solid: false }); } return f;
}

// ------------------------------------------------------------------ car (front = +Y)
class Car {
  constructor(S, name, col = '#F26A1B', { roof = col, L = 4.4, W = 1.95, H = 1.3, wheel = .36, suv = false, solid = true, open_cabin = false } = {}) {
    this.wr = wheel; this.root = S.empty(name); const b = this.body = S.empty(name + '_body', [0, 0, 0], this.root), B = (s, l, c, o = {}) => S.box(s, l, c, { parent: b, solid, ...o });
    const low = suv ? .8 : .62, bz = wheel * .75, cz = bz + low * .62, ch = H - low * .62 - bz + .1, cl = L * (suv ? .62 : .46), cy = -L * (suv ? .12 : .06);
    B([W, L, low * .62], [0, 0, bz + low * .31], col, { bevel: .1 }); B([W * .96, L * .34, low * .16], [0, L * .31, bz + low * .66], col, { bevel: .05 });
    if (open_cabin) {                                                         // pillars only, so a camera can pass through
      for (const sx of [-1, 1]) for (const [sy, rx] of [[-1, .55], [1, -.6]]) B([.07, .07, ch * 1.15], [sx * W * .42, cy + sy * cl * .46, cz + ch * .48], roof, { rot: [-rx, 0, 0] });
      B([W * .84, cl * .56, .06], [0, cy, cz + ch], roof); for (const sx of [-.4, .4]) B([.5, .16, .62], [sx, cy - .18, cz + .12], '#3A3F47'); B([W * .86, .3, .16], [0, cy + cl * .42, cz + .05], '#2B2F36'); S.ring(.17, .022, [-.4, cy + cl * .27, cz + .2], '#15171C', { rot: [rad(70), 0, 0], parent: b, solid });
      for (const sy of [1, -1]) { const y0 = cy + sy * cl * .62, y1 = cy + sy * cl * .3, w = W * .4; S.mesh(`glass${name}${sy}`, [[-w, y0, cz], [w, y0, cz], [w * .95, y1, cz + ch], [-w * .95, y1, cz + ch]], [[0, 1, 2, 3]], '#5C7C94', { parent: b, solid: false, alpha: .28 }); }
    } else {
      const w = W * .46, t = suv ? .9 : .8, f0 = cy + cl / 2, f1 = cy + cl / 2 * (suv ? .72 : .45), r0 = cy - cl / 2, r1 = cy - cl / 2 * (suv ? .9 : .62);
      S.mesh(`cab${name}${suv}`, [[-w, r0, cz], [w, r0, cz], [w, f0, cz], [-w, f0, cz], [-w * t, r1, cz + ch], [w * t, r1, cz + ch], [w * t, f1, cz + ch], [-w * t, f1, cz + ch]], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [0, 3, 2, 1]], '#26323E', { parent: b, solid }); B([w * t * 2.02, (f1 - r1) * 1.02, .06], [0, (f1 + r1) / 2, cz + ch], roof);
    }
    B([W * .5, .05, .16], [0, L / 2 + .01, bz + low * .3], '#1C1F25'); for (const s of [1, -1]) B([W * .98, .16, .12], [0, s * (L / 2 - .02), bz + .03], '#2A2E35');
    for (const sx of [-1, 1]) { B([.42, .06, .13], [sx * W * .33, L / 2, bz + low * .42], '#FFF6D8', { glow: 1.3 }); B([.42, .06, .12], [sx * W * .33, -L / 2, bz + low * .44], '#E0202A', { glow: 1.1 }); }                 // white = front, red = back
    this.steer = []; this.spin = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const st = S.empty(name + '_st', [sx * W * .46, sy * L * .31, wheel], this.root), sp = S.empty(name + '_sp', [0, 0, 0], st); this.spin.push(sp); if (sy > 0) this.steer.push(st); S.cyl(wheel, .26, [0, 0, 0], '#1B1C20', { rot: [0, PI / 2, 0], parent: sp, solid }); S.cyl(wheel * .58, .28, [0, 0, 0], '#B9BEC6', { rot: [0, PI / 2, 0], parent: sp, seg: 6, solid }); }
  }
  /** car.set(position, yaw, {dist: metres driven, steer, roll, pitch}) */
  set(pos, yaw, { dist = 0, steer = 0, roll = 0, pitch = 0 } = {}) { place(this.root, pos, [0, 0, yaw]); this.body.rotation.set(pitch, roll, 0); for (const w of this.steer) w.rotation.set(0, 0, steer); for (const w of this.spin) w.rotation.set(-dist / this.wr, 0, 0); }
}

// ------------------------------------------------------------------ camera moves: each gives a position for screen time t
/** circle round a point. Degrees: 0 = in front (+Y), 90 = right (+X), 180 = behind. r and h can be [start, end] */
const orbit = (t, t0, t1, centre, r, a0, a1, h) => { const u = smooth((t - t0) / (t1 - t0)), p = x => Array.isArray(x) ? lerp(...x, u) : x, a = rad(lerp(a0, a1, u)); return add(centre, [p(r) * sin(a), p(r) * cos(a), p(h)]); };
const mix = (a, b, u) => V(a).lerp(V(b), clamp(u));
/** point next to a moving subject, in its own directions (metres) */
const beside = (pos, yaw, right = 0, ahead = 0, up = 0) => { const f = V(-sin(yaw), cos(yaw), 0); return add(pos, mul([f.y, -f.x, 0], right), mul(f, ahead), [0, 0, up]); };

// ------------------------------------------------------------------ round bodies, ground, weather, city
const rbox = (S, size, loc = [0, 0, 0], col = '#999999', o = {}) => { const k = o.k ?? .36; return S._add(['rbox', ...size, k], () => new RoundedBoxGeometry(...size, 3, min(...size) * min(k, .49)), loc, col, { soft: true, ...o }); };
const tube = (n, m) => { const f = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) f.push([i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j]); f.push(range(m).reverse(), range(n * m, n * m + m)); return f; };
/** round body along +Y: prof(y) = radius */
const loft = (S, key, prof, y0, y1, n, col, { off = 0, m = 20, sx = 1, sz = 1, zc = () => 0, ...o } = {}) => { const vs = []; for (let i = 0; i <= n; i++) { const y = lerp(y0, y1, i / n), r = max(.001, prof(y)); for (let j = 0; j < m; j++) vs.push([sx * r * cos(TAU * j / m), y - off, zc(y) + sz * r * sin(TAU * j / m)]); } return S.mesh(key, vs, tube(n, m), col, { solid: false, soft: true, ...o }); };
/** turned shape from [radius, height] points */
const lathe = (S, key, pts, col, { m = 32, ...o } = {}) => S.mesh(key, pts.flatMap(([r, z]) => range(m).map(j => [max(.001, r) * cos(TAU * j / m), max(.001, r) * sin(TAU * j / m), z])), tube(pts.length - 1, m), col, { soft: true, ...o });
/** ground or water from a height function h(x, y). size and n can be pairs */
const field = (S, key, size, n, h, col, { centre = [0, 0], ...o } = {}) => { const [nx, ny] = [n].flat().length > 1 ? n : [n, n], [wx, wy] = Array.isArray(size) ? size : [size, size], vs = [], fs = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const x = centre[0] + (i / nx - .5) * wx, y = centre[1] + (j / ny - .5) * wy; vs.push([x, y, h(x, y)]); if (i < nx && j < ny) { const a = i * (ny + 1) + j; fs.push([a, a + ny + 1, a + ny + 2, a + 1]); } } return S.mesh(key, vs, fs, col, { solid: false, soft: true, ...o }); };
/** rain around the camera: eye(t) = camera position. Move it in update(): R.position.z = -fall * s. dry(p) = true keeps a place dry */
function rain(S, eye, { n = 4000, fall = 8.5, total = 8, dry, col = '#E8F1F5', seed = 1 } = {}) {
  const rn = new Random(seed), vs = [], fs = []; for (let i = 0; i < n; i++) { const ti = rn.uniform(-.2, total + .2), a = rn.uniform(0, TAU), d = rn.uniform(.9, 26), p = add(eye(clamp(ti, 0, total)), [d * cos(a), d * sin(a), rn.uniform(-.6, .6) * d]); if (dry && dry(p)) continue; p.z += fall * ti; const w = .0022 * (1 + d * .28), h = [0, 0, .16 + .012 * d], k = vs.length, u = V(-sin(a) * w, cos(a) * w, 0); vs.push(sub(p, u), add(p, u), add(p, u, h), add(sub(p, u), h)); fs.push([k, k + 1, k + 2, k + 3]); }
  return S.mesh('rain' + seed, vs, fs, col, { solid: false, alpha: .55, small: true });
}
/** city blocks with lit windows and a straight main street along Y at x = 0. skip(x, y) = true leaves a hole for a square, park or river */
function city(S, { x = [-230, 230], y = [-60, 480], street = 12, h = [10, 26], towers = 110, centre = [40, 280], skip, z = 0, seed = 1, colors = ['#B9846A', '#C9A583', '#8A6F78', '#A7938A', '#7C8794', '#B56F58', '#D0B79A'], lit = .33 } = {}) {
  const rn = new Random(seed), bag = { on: [[], []], off: [[], []] }, depth = 12, gap = 9, win = (b, o, u, v) => { const [vs, fs] = bag[b], k = vs.length; vs.push(o, add(o, u), add(o, u, v), add(o, v)); fs.push([k, k + 1, k + 2, k + 3]); };
  for (const side of [-1, 1]) for (let rx = street / 2 + depth / 2, row = 0; rx < max(abs(x[0]), abs(x[1])); row++, rx += row % 2 ? depth + gap : depth) {
    const cx = side * rx; if (cx < x[0] || cx > x[1]) continue;
    for (let yy = y[0], run = 1; yy < y[1]; run++) {
      const w = rn.uniform(9, 14), cy = yy + w / 2;
      if (!(skip && skip(cx, cy))) {
        const c = exp(-(((cx - centre[0]) / 95) ** 2) - ((cy - centre[1]) / 100) ** 2), H = rn.uniform(...h) + towers * c * rn.uniform(.3, 1), near = row === 0; S.box([depth - .4, w - .3, H], [cx, cy, z + H / 2], rn.choice(colors), { bevel: .12, solid: near }); if (near || H > 45) S.box([depth * .4, w * .4, 2.6], [cx, cy, z + H + 1.2], '#6E6A70', { bevel: .1, solid: false });
        const [fl, st] = near ? [3.3, 2.6] : [5, 4.5]; for (const [o, u, L] of [[[cx - depth / 2 + .2, yy + .1, z], [1, 0, 0], depth - .4], [[cx - side * (depth / 2 - .15), yy + .15, z], [0, 1, 0], w - .3]]) { const m = floor((L - .8) / st), e = (L - m * st) / 2; for (let f = 0; f < floor((H - 2) / fl); f++) for (let i = 0; i < m; i++) { const on = rn.random() < lit; if (on || near) win(on ? 'on' : 'off', add(o, mul(u, e + i * st + st * .22), [0, 0, f * fl + 1]), mul(u, st * .56), [0, 0, fl * .5]); } }
      }
      yy += w; if (run % 3 === 0) yy += gap;
    }
  }
  if (bag.on[0].length) S.mesh('win_lit' + seed, ...bag.on, '#FFCE7A', { solid: false, glow: 1.15 }); if (bag.off[0].length) S.mesh('win_dark' + seed, ...bag.off, '#3D4853', { solid: false });
}

class Animal {
  /** four legs, front = +Y. h = shoulder height: dog .55, horse 1.6, elephant 3. neck, snout, ears, tail, leg, bulk = proportions */
  constructor(S, name, { h = .55, col = '#C9803F', belly = col, dark = '#2A211B', neck = 1, snout = 1, ears = 1, tail = 1, bulk = 1, leg = 1 } = {}) {
    const k = this.k = h / .55, q = { solid: false }, E = (n, l, p) => S.empty(name + n, l, p), w = .2 * k * bulk; this.lg = .36 * k * leg; this.root = S.empty(name); const b = this.body = E('_body', [0, 0, this.lg + .07 * k], this.root);
    this.mesh = rbox(S, [w, .62 * k, .24 * k * bulk], [0, 0, .04 * k], col, { parent: b, k: .4, ...q }); rbox(S, [w * 1.12, .24 * k, .28 * k * bulk], [0, .2 * k, .04 * k], belly, { parent: b, k: .4, ...q });
    this.neck = E('_neck', [0, .28 * k, .1 * k], b); const n = .2 * k * neck, a = atan2(.13 * k, n); S.cyl(.075 * k * bulk, hypot(n, .13 * k) * 1.25, [0, .065 * k, n * .5], col, { rot: [-a, 0, 0], parent: this.neck, seg: 14, ...q });
    const H = this.head = E('_head', [0, .13 * k, n], this.neck); rbox(S, [.15 * k, .18 * k, .15 * k], [0, .03 * k, .02 * k], col, { parent: H, ...q }); rbox(S, [.08 * k, .14 * k * snout, .075 * k], [0, .11 * k + .07 * k * snout, -.015 * k], belly, { parent: H, ...q }); S.ball(.02 * k, [0, .115 * k + .14 * k * snout, .01 * k], dark, { parent: H, ...q });
    for (const s of [-1, 1]) { S.ball(.014 * k, [s * .055 * k, .118 * k, .045 * k], dark, { parent: H, ...q }); rbox(S, [.03 * k, .06 * k, .11 * k * ears], [s * .062 * k, -.02 * k, .1 * k + .03 * k * ears], col, { parent: H, k: .4, ...q }); }
    this.tail = E('_tail', [0, -.3 * k, .12 * k], b); S.cyl(.022 * k, .3 * k * tail, [0, -.1 * k * tail, .1 * k * tail], col, { rot: [rad(45), 0, 0], r2: .012 * k, parent: this.tail, seg: 8, ...q }); this.legs = [];
    for (const front of [1, 0]) for (const s of [-1, 1]) { const hp = E('_hip', [s * w * .36, (front ? .22 : -.23) * k, 0], b), kn = E('_knee', [0, 0, -this.lg * .5], hp), L = this.lg * .5; S.cyl(.045 * k, L * 1.25, [0, 0, -L * .45], col, { parent: hp, seg: 10, ...q }); S.cyl(.032 * k, L * 1.05, [0, 0, -L * .42], belly, { parent: kn, seg: 10, ...q }); rbox(S, [.065 * k, .09 * k, .045 * k], [0, .015 * k, -L * .97], belly, { parent: kn, ...q }); this.legs.push([hp, kn, front, s]); }
  }
  /** gallop: ph = distance / (2.6 * h). amp .4 and distance / (1.6 * h) = trot */
  run(ph, amp = 1) {
    for (const [hp, kn, front, sx] of this.legs) { const a = TAU * (ph + (front ? 0 : .45) + (sx > 0 ? .06 : 0)); hp.rotation.set(amp * (.85 * sin(a) + (front ? .1 : -.1)), 0, 0); kn.rotation.set((front ? -1 : 1) * amp * (.25 + .6 * max(0, cos(a))), 0, 0); }
    const a = TAU * ph; this.body.position.z = this.lg + .07 * this.k + .05 * this.k * amp * sin(a + 1); this.body.rotation.set(.1 * amp * sin(a), 0, 0); this.neck.rotation.set(-.12 * amp * sin(a) - .25 * amp, 0, 0); this.tail.rotation.set(-.5 * amp, 0, .3 * sin(a));
  }
  /** still. wag = tail speed, down = 0..1 head towards the ground */
  stand(t = 0, { wag = 0, down = 0 } = {}) { for (const [hp, kn] of this.legs) { hp.rotation.set(0, 0, 0); kn.rotation.set(0, 0, 0); } this.body.position.z = this.lg + .07 * this.k; this.body.rotation.set(0, 0, 0); this.neck.rotation.set(-1.3 * down, 0, 0); this.tail.rotation.set(0, 0, wag ? .5 * sin(t * wag) : 0); }
}

// ------------------------------------------------------------------ output: called by shot.mjs
async function render({ mode, frames = 16, part }) {
  const S = globalThis.SHOT; S?.cam.layers.enable(1); if (!S) throw Error('The scene file must end with S.bake(...) and S.finish()'); const t0 = performance.now(); S.check(S.todo);
  const [a, b] = part || [0, S.total], f0 = Math.round(a * FPS), f1 = min(Math.round(b * FPS), S.n) - 1, final = mode === 'final', sheet = mode === 'sheet', [w, h] = final ? [1920, 1080] : sheet ? [480, 270] : [640, 360], SUB = final ? 8 : sheet ? 2 : 1;
  const r = new THREE.WebGLRenderer({ antialias: false, logarithmicDepthBuffer: true, preserveDrawingBuffer: true }); r.setSize(w, h); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false;
  const opt = { type: THREE.HalfFloatType, samples: 4 }, A = new THREE.WebGLRenderTarget(w, h, opt), sum = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType }), quad = (m) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); return s; }, flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vs = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4( position.xy, 0., 1. ); }', addQ = quad(new THREE.ShaderMaterial({ uniforms: { m: { value: A.texture }, k: { value: 1 / SUB } }, vertexShader: vs, fragmentShader: 'uniform sampler2D m; uniform float k; varying vec2 u; void main(){ gl_FragColor = vec4( min( texture2D( m, u ).rgb, 1. ) * k, 1. ); }', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false }));
  const outQ = quad(new THREE.ShaderMaterial({ uniforms: { m: { value: sum.texture } }, vertexShader: vs, fragmentShader: 'uniform sampler2D m; varying vec2 u; void main(){ gl_FragColor = sRGBTransferOETF( vec4( texture2D( m, u ).rgb, 1. ) ); }', depthTest: false, depthWrite: false }));
  const draw = f => {
    r.setRenderTarget(sum); r.setClearColor(0, 1); r.clear();
    for (let i = 0; i < SUB; i++) { S.seek(f / FPS + (final ? (i / SUB) * .4 / FPS : 0)); S.cam.setViewOffset(w, h, ((i * 5) % 8) / 8 - .44, i / SUB - .44, w, h); r.setRenderTarget(A); r.clear(); r.render(S.world, S.cam); r.setRenderTarget(sum); r.render(addQ, flat); }   // average of SUB pictures = motion blur and soft edges
    S.cam.clearViewOffset(); r.setRenderTarget(null); r.clear(); r.render(outQ, flat);
  };
  if (sheet) {
    const cols = 4, rows = Math.ceil(frames / cols), big = new OffscreenCanvas(cols * w, rows * h), c = big.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cols * w, rows * h); c.font = 'bold 22px monospace';
    for (let i = 0; i < frames; i++) { const f = f0 + Math.round(i * (f1 - f0) / max(1, frames - 1)), x = i % cols * w, y = floor(i / cols) * h; draw(f); c.drawImage(r.domElement, x + 2, y + 2, w - 4, h - 4); c.fillStyle = '#000'; const fine = f1 - f0 < 3 * frames; c.fillRect(x + 9, y + 9, fine ? 62 : 50, 30); c.fillStyle = '#fff'; c.fillText((f / FPS).toFixed(fine ? 2 : 1), x + 15, y + 32); }
    return done(await (await big.convertToBlob({ type: 'image/png' })).arrayBuffer());
  }
  const bitrate = final ? 6e6 : 1.2e6; if (!await canEncodeVideo('avc', { width: w, height: h, bitrate })) throw Error('This browser cannot write H.264 video. Use Google Chrome or Microsoft Edge.');
  const encode = async grey => {                                                // grey = the movement video for Seedance: no colours, soft edges, no small particles
    const g = grey && new OffscreenCanvas(w, h), c = g && g.getContext('2d'); if (grey) S.cam.layers.disable(1); else S.cam.layers.enable(1);
    const out = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() }), src = new CanvasSource(g || r.domElement, { codec: 'avc', bitrate, keyFrameInterval: 1 }); out.addVideoTrack(src, { frameRate: FPS }); await out.start();
    for (let f = f0; f <= f1; f++) {
      draw(f); if (grey) { c.filter = 'grayscale(1)'; c.drawImage(r.domElement, 0, 0); c.filter = 'grayscale(1) blur(2.2px)'; c.drawImage(r.domElement, 0, 0); }
      await src.add((f - f0) / FPS, 1 / FPS); if ((f - f0) % 48 === 47) console.log(`  ${grey ? 'grey ' : ''}${f - f0 + 1} of ${f1 - f0 + 1} frames`);
    }
    await out.finalize(); return out.target.buffer;
  };
  const res = done(await encode(false)); if (final) { res.grey = done(await encode(true)).data; res.seconds = (performance.now() - t0) / 1000; } return res;
  function done(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { name: S.name, data: btoa(s), seconds: (performance.now() - t0) / 1000 }; }
}

Object.assign(globalThis, { THREE, FPS, TAU, PI, V, add, sub, mul, rad, deg, clamp, lerp, smooth, smoother, ramp, pulse, Random, range, Track, Clock, Path, onpath, noise, n3, place, look, Scene, Figure, Person, poses, blend, Car, orbit, mix, beside, rbox, loft, lathe, field, rain, city, Animal, renderShot: render });
