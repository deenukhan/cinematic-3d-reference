/* EXAMPLE 3: PRODUCT. A perfume bottle comes apart in the air, the camera flies through it, it locks together again.
   Copy this for: any product. Change the shapes and colours, keep the timing.
   0-2 s     macro glide up the glass
   2-3.5 s   the parts float apart
   3.5-5.5 s SLOW MOTION orbit between the floating parts
   5.5-8 s   everything snaps together, camera lands on the front */
const S = new Scene("product_orbit", { total: 8, sky: "#EADFD6", fog: [8, 40], sun: [48, 0, 35], lens: 35, clip: [.005, 200], fill: [[[60, 0, 215], .9, "#FFE9D2"]] });
const rn = new Random(8), C = Clock(8, [0, 1], [3, 1], [3.7, .45], [5.1, .45], [5.8, 1], [8, 1]), NS = { solid: false };
S.box([60, 60, .2], [0, 0, -.1], "#E3D3C6", { bevel: 0, ...NS }); S.cyl(1.5, .16, [0, 0, .08], "#F6EEE7", { seg: 72, ...NS }); S.cyl(1.25, .05, [0, 0, .185], "#C98F5A", { seg: 72, ...NS });

// ---- product parts (1 unit = 10 cm, so small details are easy to place). Each part has its own empty, so it can fly
const Z0 = .21, parts = [], P = (name, home, away, spin = 0) => { const e = S.empty(name, home); parts.push([e, V(home), V(away), spin]); return e; };
const b = P("base", [0, 0, Z0], [0, 0, Z0]); rbox(S, [1.1, .62, .2], [0, 0, .1], "#C9814A", { parent: b, k: .2, ...NS });
const g = P("glass", [0, 0, Z0 + .2], [0, 0, Z0 + .62], .5); rbox(S, [1.1, .62, 1.25], [0, 0, .625], "#E7A86B", { parent: g, k: .16, alpha: .45, ...NS });
const j = P("juice", [0, 0, Z0 + .26], [0, 0, Z0 + .82], -.4); rbox(S, [.94, .46, .95], [0, 0, .48], "#E0762E", { parent: j, k: .16, ...NS });
const l = P("label", [0, .335, Z0 + .8], [0, .95, Z0 + 1.3]); rbox(S, [.6, .03, .42], [0, 0, 0], "#FBF4EA", { parent: l, k: .3, ...NS }); S.box([.34, .02, .05], [0, .02, .05], "#C9814A", { parent: l, bevel: 0, ...NS });
const n = P("neck", [0, 0, Z0 + 1.45], [0, 0, Z0 + 2.35], 1.6); S.cyl(.17, .2, [0, 0, .1], "#D9A25F", { parent: n, seg: 40, ...NS }); S.cyl(.11, .16, [0, 0, .27], "#F4E3C8", { parent: n, seg: 40, ...NS });
const c = P("cap", [0, 0, Z0 + 1.62], [0, 0, Z0 + 3], -1.2); rbox(S, [.46, .46, .5], [0, 0, .27], "#3B2A22", { parent: c, k: .14, ...NS }); rbox(S, [.48, .48, .06], [0, 0, .05], "#D9A25F", { parent: c, k: .3, ...NS });
const drops = range(70).map(() => [S.ball(rn.uniform(.018, .05), [0, 0, 0], "#E0762E", { seg: 14, ...NS }), rn.uniform(0, TAU), rn.uniform(.8, 1.7), rn.uniform(.5, 3.2), rn.uniform(-.6, .6)]);
const petals = range(60).map(() => [S.mesh('petal', [[0, -.09, 0], [.06, 0, .02], [0, .1, .03], [-.06, 0, .02]], [[0, 1, 2, 3]], rn.choice(["#F2B8B0", "#F7D3C6", "#E58F86"]), NS), rn.uniform(0, TAU), rn.uniform(1.4, 3), rn.uniform(.4, 3.6)]);
const OUT = 1.9, BACK = C(5.6);                                                                                 // story seconds: parts leave, parts come home

const radius = Track([0, 1.9], [1.8, 2.6], [3.4, 5.6], [5.2, 5.2], [6.6, 5.4], [8, 5]), height = Track([0, .45], [1.8, 1.35], [3.4, 2.3], [5.2, 1.9], [6.6, 1.5], [8, 1.3]);
const aim_z = Track([0, .7], [1.8, 1.3], [3.4, 1.95], [5.2, 1.9], [6.6, 1.3], [8, 1.25]), lens = Track([0, 40], [3.4, 30], [5.2, 32], [8, 42]);

function update(s, t) {
  const u = smoother((s - OUT) / 1.4) * (1 - smoother((s - BACK) / 1.1));
  for (const [e, home, away, spin] of parts) place(e, add(mix(home, away, u), [0, 0, .03 * u * Math.sin(s * 2 + away.z)]), [0, 0, spin * u * 1.2]);
  for (const [ob, a, r, z, w] of drops) place(ob, [u * r * Math.cos(a + w * s * .5), u * r * Math.sin(a + w * s * .5), Z0 + .8 + (z - .6) * u], null, u);
  for (const [ob, a, r, z] of petals) place(ob, [r * Math.cos(a + .22 * s), r * Math.sin(a + .22 * s), .3 + (z + 4 - .22 * s) % 3.8], [s + a, s * .7, a]);
  const p = orbit(t, 0, 8, [0, 0, 0], 1, -62, 360, 0), r = radius(t);                                           // one slow turn, 62 degrees left of the front to dead front
  return [[p.x * r, p.y * r, height(t)], [0, 0, aim_z(t)], 0, lens(t)];
}
S.bake(update, { clock: C, smooth: .35 });
S.finish();
