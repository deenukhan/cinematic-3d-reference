/* EXAMPLE 4: LOW TO HIGH in a city, with rain and water.
   Copy this for: anything small in a big place, weather, streets, boats, drones, "and then we see the whole city".
   0-2 s    camera skims the flooded street right behind a yellow paper boat
   2-3.3 s  both shoot through a dark bridge that hides the view
   3.3-6.5  camera rises and pulls back between the houses
   6.5-8 s  it slows down above the roofs: the whole city, the boat far below */
const S = new Scene("city_rain", { total: 8, sky: "#A9B9C6", fog: [70, 900], sun: [50, 0, 9], sun_e: 2.6, amb: .85, lens: 20, clip: [.02, 2500], fill: [[[60, 0, -30], .6, "#FFDDB8"]] });
const rn = new Random(11), WATER = "#4F7683", FOAM = "#E6F0F2", SPEED = 6, NS = { solid: false };

// ---- water: rippled near the street (drifts), flat everywhere else. City with an open flooded square on the left
const water = field(S, 'water', [22, 190], [80, 600], (x, y) => .06 * n3(x, y, .8) + .07 * n3(x, y, 2.3, 5), WATER, { centre: [0, 40] });
S.box([2400, 2400, 1], [0, 300, -.62], WATER, { bevel: 0, ...NS });
city(S, { street: 18, z: -.6, centre: [45, 270], skip: (x, y) => -75 < x && x < -8 && 56 < y && y < 138 });
S.box([26, 26, 80], [0, 500, 39], "#3E4A5E", { bevel: .6, ...NS }); S.cyl(8, 34, [0, 500, 96], "#333E50", { r2: 0, seg: 8, ...NS });       // landmark at the end of the street
for (const i of range(34)) S.rock(rn.uniform(2, 3.4), [-rn.uniform(14, 72), rn.uniform(60, 134), rn.uniform(1, 2.4)], rn.choice(["#5E7F55", "#6C8C58", "#4F6F52"]), { seed: i % 6, rough: .12, ...NS });

// ---- bridge: a low dark tunnel hides the view, then lets it go
S.box([420, 7.2, 3.4], [0, 13, 4.1], "#423D49", { bevel: .06 }); for (const sx of [-1, 1]) S.box([200, 7.1, 3.4], [sx * 103.6, 13, .8], "#37333E", { bevel: .06 });

// ---- close to the lens: lamp posts, sunken cars, floating boxes
for (const y of [...range(-16, 8, 8), ...range(20, 150, 8)]) for (const sx of [-1, 1]) { S.cyl(.07, 6.2, [sx * 6.6, y, 2.6], "#2E343C", { seg: 8 }); S.box([.6, .25, .1], [sx * 6, y, 5.7], "#FFE2A6", { glow: 1.2, bevel: 0, ...NS }); }
[[4.1, 3.2, .06, "#3E6C9A"], [-2.8, 5.6, 2.95, "#A9B2B8"], [4.6, 19, -.1, "#7C8F5A"], [-4.3, 25, 3, "#9A8F86"], [4.3, 30, .1, "#4A7F86"], [-4.3, 40, .05, "#3E6C9A"], [4.3, 46, 3.1, "#A9B2B8"], [-4.2, 66, 0, "#8C4F5E"]].forEach(([x, y, yaw, c], k) => new Car(S, "sunk" + k, c).set([x, y, -.55], yaw));
const boxes = range(6).map(i => [S.box([.34, .3, .26], [0, 0, 0], "#A77B4F", NS), [-1.2, .6, 2.4][i % 3], 4.5 + 5.3 * i]);

// ---- the hero: folded paper boat, 60 cm. RIG moves steadily, the boat inside it bobs. The camera follows RIG
const RIG = S.empty("rig"), hull = S.empty("boat", [0, 0, 0], RIG), flag = S.empty("flag", [0, 0, .42], hull), wake = S.empty("wake", [0, 0, .08], RIG);
S.mesh('hull', [[0, .5, .27], [0, -.5, .27], [.21, 0, .16], [-.21, 0, .16], [.1, .26, -.05], [.1, -.26, -.05], [-.1, .26, -.05], [-.1, -.26, -.05]], [[0, 2, 4], [2, 5, 4], [2, 1, 5], [0, 6, 3], [3, 6, 7], [3, 7, 1], [0, 4, 6], [1, 7, 5], [4, 5, 7, 6]], "#FFC91F", { parent: hull, ...NS });
S.mesh('sail', [[0, 0, .42], [0, .27, .1], [0, -.27, .1], [.12, 0, .08], [-.12, 0, .08]], [[0, 1, 3], [0, 3, 2], [0, 2, 4], [0, 4, 1]], "#FFE07A", { parent: hull, ...NS });
S.mesh('flag', [[0, 0, .12], [0, 0, 0], [.02, -.2, .06]], [[0, 1, 2]], "#E5352B", { parent: flag, ...NS });
for (const sx of [-1, 1]) S.mesh('wake' + sx, [[sx * .1, .16, 0], [sx * .2, 0, 0], [sx * 1.5, -9, 0], [sx * 1.3, -9, 0]], [[0, 1, 2, 3]], FOAM, { parent: wake, alpha: .5, ...NS });
const lane = Track([0, 1.7], [1.3, 2], [2.6, .7], [4.2, -.4], [6, .3], [9, 0]);

// ---- the camera as [right, ahead, up] metres from the boat; hold: true lets it arrive softly
const cam = Track([0, [.95, -1.15, .62]], [1.8, [.85, -1.25, .62]], [3.2, [.6, -2.1, 1]], [4.8, [0, -14, 12]], [6.3, [0, -48, 35]], [8, [0, -64, 47]], { hold: true });
const aim = Track([0, [-.05, 1, .2]], [1.8, [0, 1.3, .2]], [3.2, [0, 2.8, .1]], [4.8, [0, 12, 0]], [6.3, [0, 60, 0]], [8, [0, 112, 0]], { hold: true });
const lens = Track([0, 20], [3.5, 19], [8, 20]), roll = Track([0, -.05], [2, .05], [4, 0], [8, 0]);
const rig = t => V(lane(t), SPEED * t, 0), eye = t => add(rig(t), cam(t)), R = rain(S, eye, { dry: p => 9 < p.y && p.y < 17 && p.z < 6 });
const drops = range(160).map(() => rn.uniform(0, 4.6)).map(ti => [S.ring(.1, .006, [rn.uniform(-4, 5), SPEED * ti + rn.uniform(-.6, 7), .06], FOAM, { seg: 20, n: 4, ...NS }), ti, rn.uniform(.7, 1.6)]);

function update(s, t) {
  const dx = (lane(s + .1) - lane(s - .1)) / .2, k = lerp(1, 4.5, ramp(t, 4.2, 7)); place(RIG, rig(s));           // quiet trick: the boat grows while far away, so it stays visible
  place(hull, [0, 0, .04 + .025 * Math.sin(s * 7)], [.09 * Math.sin(s * 7 + 1), .1 * Math.sin(s * 4.7) + .12 * dx, -dx / SPEED * 1.6], k); wake.scale.setScalar(lerp(1, 2.2, ramp(t, 4, 7)));
  flag.rotation.set(0, 0, .35 * Math.sin(s * 9)); water.position.y = 3.2 * s; R.position.z = -8.5 * s;
  boxes.forEach(([o, x, y], i) => place(o, [x, y + 2.6 * s, .05 + .03 * Math.sin(s * 3 + i)], [.2 * Math.sin(s * 2 + i), .15, s * .5 + i]));
  for (const [o, ti, z] of drops) { const u = clamp((s - ti) / .5), g = u < 1 ? z * u : 0; place(o, null, null, [g, g, 1 - u]); }
  return [eye(t), add(rig(t), aim(t)), roll(t), lens(t)];
}
S.bake(update, { follow: RIG, smooth: .32 });
S.finish({ subject: hull });
