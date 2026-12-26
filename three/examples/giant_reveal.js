/* EXAMPLE 2: REVEAL. Start close on a person, pull back, the world is not what we thought.
   Copy this for: giants, tiny worlds, "wait, what?" moments, characters, landscapes.
   0-2 s   close behind a tiny hiker on a green hill
   2-5.5 s camera pulls back and up: the hill is a sleeping giant's shoulder
   5.5-8 s the giant turns the head and opens the eyes, camera almost stops */
const S = new Scene("giant_reveal", { total: 8, sky: "#C8D8E6", fog: [150, 900], sun: [56, 0, 150], lens: 22, clip: [.05, 4000], fill: [[[60, 0, 20], .7, "#FFE3B8"]] });
const rn = new Random(5), STONE = ["#857B70", "#948A7D", "#766D64"], GREEN = ["#5F7F45", "#6E8F4E", "#54733F"], NS = { solid: false };
const pine = (x, y, z, h, parent) => S.cyl(h * .22, h, [x, y, z + h * .55], rn.choice(["#37593F", "#446A47", "#4F7450"]), { r2: 0, seg: 8, parent, solid: false });

// ---- valley with mountains far away: they give the giant its size
const land = (x, y) => 22 * n3(x, y, 160) - 12;
field(S, 'valley', 2400, 90, (x, y) => land(x, y) + Math.max(0, Math.hypot(x, y) - 330) * .22, "#6C8A58");
for (const i of range(36)) {
  const a = TAU * i / 36, d = rn.uniform(620, 900), h = rn.uniform(130, 270), x = d * Math.cos(a), y = d * Math.sin(a);
  S.rock(h * .7, [x, y, 0], "#8794A0", { seed: i, scale: [1.1, 1.1, 1.3], rough: .16, solid: false }); S.rock(h * .3, [x, y, h * .74], "#EEF3F6", { seed: i + 50, rough: .14, solid: false });
}
for (const i of range(260)) { const a = rn.uniform(0, TAU), d = rn.uniform(120, 420), x = d * Math.cos(a), y = d * Math.sin(a); pine(x, y, land(x, y) - 1, rn.uniform(9, 18)); }

// ---- the giant, sitting in the valley, facing +Y. Built from big soft rocks
const G = S.empty("giant");
for (const [x, y, z, r, scale] of [[0, 0, 30, 46, [1.2, .8, 1]], [0, 0, 66, 36, [1.5, .75, .7]], [-44, 0, 72, 21, [1.15, .95, .85]], [44, 0, 72, 21, [1.15, .95, .85]], [-56, 8, 36, 17, [.9, .9, 2.2]], [56, 8, 36, 17, [.9, .9, 2.2]]])
  S.rock(r, [x, y, z], rn.choice(STONE), { seed: r, scale, rough: .06, sub: 4, parent: G, solid: false });
S.ball(20, [46, 0, 80], "#6E8F4E", { scale: [1.1, .95, .62], parent: G, solid: false, seg: 36 });                // the "hill" = right shoulder, top at z 92.4
S.ball(19, [-46, 0, 79], "#5F7F45", { scale: [1.1, .95, .6], parent: G, solid: false, seg: 36 });
for (const i of range(46)) {
  const sx = i % 3 ? -1 : 1, a = rn.uniform(0, TAU), d = rn.uniform(8.5, 17), x = d * Math.cos(a), y = d * Math.sin(a) * .85;
  if (sx > 0 && y > -3 && x > -6) continue;                                                                    // keep the hiker's view clear
  pine(sx * 46 + x, y, (sx > 0 ? 80 : 79) + 12 * Math.sqrt(Math.max(0, 1 - (d / 21) ** 2)) - 1, rn.uniform(5, 9), G);
}
const H = S.empty("head", [0, 4, 98], G), hd = (r, loc, scale, c = "#8E8478", seed = 1) => S.rock(r, loc, c, { seed, scale, rough: .05, sub: 4, parent: H, solid: false });
hd(20, [0, 0, 8], [.9, .95, 1.15]); hd(13, [0, 9, -8], [1, .8, .8], "#8E8478", 3); hd(4.6, [0, 20, 5], [.8, .9, 1.7], "#948A7D", 4);                    // skull, jaw, nose
for (const sx of [-1, 1]) { hd(7.5, [sx * 7.6, 15.5, 15.5], [1.25, .6, .42], "#857B70", 5); hd(6, [sx * 10, 13, -1], [1, .7, .9], "#948A7D", 6); }       // brows, cheeks
S.box([10, 2.5, .8], [0, 19.2, -7], "#2F2723", { parent: H, bevel: .3, solid: false });
for (const i of range(40)) { const a = rn.uniform(-1.1, 1.1); S.cyl(1.6, 11, [12 * Math.sin(a), 6 + 12 * Math.cos(a), -17 - 4 * Math.cos(a)], rn.choice(GREEN), { r2: 0, seg: 7, rot: [PI, 0, 0], parent: H, solid: false }); }   // beard
S.ball(17, [0, -2, 22], "#5F7F45", { scale: [1, 1, .5], parent: H, solid: false, seg: 30 });
for (const i of range(30)) { const a = rn.uniform(0, TAU), d = 13 * Math.sqrt(rn.random()); pine(d * Math.cos(a), -2 + d * Math.sin(a), 22 + 8 * Math.sqrt(Math.max(0, 1 - (d / 17) ** 2)), rn.uniform(5, 9), H); }
const lids = [];
for (const sx of [-1, 1]) {
  S.ball(3.3, [sx * 7.4, 16.6, 9.6], "#FFC24A", { scale: [1.1, .7, .75], parent: H, glow: 1.2, solid: false, seg: 24 }); S.ball(1.2, [sx * 7.4, 18.3, 9.6], "#7A3413", { parent: H, solid: false });
  lids.push(S.ball(3.9, [sx * 7.4, 17.3, 9.8], "#7E7468", { scale: [1.15, .85, .85], parent: H, solid: false, seg: 24 }));
}

// ---- the hiker: 1.8 m tall, bright jacket, so we always find them again
const FEET = V(46, 1.5, 92.2), M = Person(S, "hiker", 1.8, "#E0532F", { dark: "#34404E", solid: false }); place(M.root, FEET);
rbox(S, [.36, .24, .52], [0, -.25, .27], "#2F6F8A", { parent: M.chest, solid: false });

const feet = (x, y, z) => add(FEET, [x, y, z]);
const pos = Track([0, feet(.9, -3.4, 2)], [1.8, feet(1.8, -4.6, 2.6)], [3.4, [70, 34, 104]], [5.4, [66, 104, 112]], [8, [48, 132, 112]]);
const aim = Track([0, feet(0, 6, .8)], [1.6, feet(0, 2.5, .9)], [2.3, feet(-2, 0, .5)], [3.4, [36, 0, 95]], [5.4, [14, 4, 92]], [8, [8, 6, 94]]);
const lens = Track([0, 24], [3.4, 22], [8, 26]);

function update(s, t) {
  const turn = ramp(t, 3.4, 6.6), op = ramp(t, 5.2, 6.4), arm = 10 + 14 * ramp(t, 4.6, 5.6); H.rotation.set(.1 * turn, 0, lerp(.25, -1, turn));     // the head turns towards the hiker
  lids.forEach((l, i) => l.position.set([-7.4, 7.4][i], 17.3 - 3 * op, 9.8 + 4.4 * op));
  M.root.rotation.set(0, 0, lerp(0, 1.45, ramp(t, 3.4, 4.8)));                                                  // the hiker turns to the giant too
  M.pose({ neck: [-14 * ramp(t, 4.6, 5.8), 0, 0], shL: [6, arm], shR: [6, arm] });
  return [pos(t), aim(t), 0, lens(t)];
}
S.bake(update, { smooth: .35 });
S.finish();
