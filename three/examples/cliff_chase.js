/* EXAMPLE 6: CLIFF CHASE. A turquoise car is chased along a sea cliff; the camera flies through the car and under a bridge.
   Copy this for: flying through an open car, diving off a cliff, passing under a bridge, landing in front of a drifting car.
   0-1.5 s   low in front of the turquoise car, flying backwards, two dark cars behind it
   1.5-3.3 s SLOW MOTION: in through the right window, past the driver, out of the left window
   3.3-5.7 s over the cliff edge, down and under the arch bridge while the cars drive over it
   5.7-8 s   up again and in front of the car as it drifts, the camera almost stops
   The car is out of frame while the camera leaves it and dives under the bridge. CHECK reports that, and it is planned. */
const S = new Scene("cliff_chase", { total: 8, sky: "#A9DDF0", fog: [220, 1300], sun: [54, 0, -128], lens: 20, fill: [[[60, 0, 60], .8, "#FFC987"], [[70, 0, 170], .5, "#FFE2B0"]] });
S.sun.color.set("#FFE6BF");                                                            // warm sun
const rn = new Random(8), NS = { solid: false }, pos0 = x => Math.max(0, x);
const C = Clock(8, [0, 1], [1.3, 1], [1.8, .34], [2.9, .34], [3.5, 1], [8, 1]);        // [screen second, speed]

// ---- the road: straight over the bridge (y 70 to 130), then it bends inland. at(y, right, up) = a point next to the road
const road = new Path([[46, -330, 0], [20, -190, 0], [2, -80, 0], [0, 0, 0], [0, 70, 0], [0, 130, 0], [5, 165, 0], [26, 215, 0], [70, 270, 0], [130, 330, 0]]);
let Y0 = 0; while (road.pos(Y0).y < 0) Y0 += .1;
const at = (y, right, up = 0) => onpath(road, Y0 + y, [right, 0, up]), SEA = -40;

// ---- two cliffs with a gorge between them: a grass top, and layers of golden orange rock that step outwards
const STEPS = [[0, 0], [-2, .7], [-7, 1.6], [-13, 3.2], [-20, 4.2], [-29, 6.4], [SEA - 4, 10]], ROCK = ["#F0AC50", "#DE8330", "#EFA145", "#CF6F28", "#E8963C", "#C4642A"];
function cliff(key, rim, back) {                                                       // rim = the edge we see, with the drop on its left side. back = far corners
  S.plate(key + '_top', [...rim, ...back], [], .6, "#7DB548", { loc: [0, 0, -.32] });
  const drop = rim.map((_, i) => { const a = rim[pos0(i - 1)], b = rim[Math.min(rim.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(a[1] - b[1]) / l, (b[0] - a[0]) / l]; });
  const rings = STEPS.map(([z, out], j) => rim.map(([x, y], i) => { const k = out + (j && (1.5 + .5 * j) * n3(x + j * 31, y, 9)); return [x + drop[i][0] * k, y + drop[i][1] * k, z + (j && 2 * n3(x, y + j * 17, 14))]; }));
  ROCK.forEach((col, j) => S.mesh(key + j, [...rings[j], ...rings[j + 1]], range(rim.length - 1).map(i => [i, i + 1, i + 1 + rim.length, i + rim.length]), col));
}
const edge = y => -7.4 - 2.2 * Math.abs(n3(y, 3, 23)) - 1.2 * Math.abs(n3(y, 9, 9)), rim = (a, b) => range(a, b, 4).map(y => at(y, edge(y)).toArray().slice(0, 2));
const nearBank = x => 69 + 3 * n3(x, 1, 26) - .1 * pos0(x - 8), farBank = x => 131 + 3 * n3(x, 7, 26) + .5 * pos0(Math.min(x, 60) - 7);
cliff('near', [...rim(-320, 66), ...range(-6, 420, 5).map(x => [x, nearBank(x)])], [[420, -340]]);
cliff('far', [...range(-6, 420, 5).reverse().map(x => [x, farBank(x)]), ...rim(136, 400)], [[200, 600], [420, 600]]);

// ---- road, lines, white posts on the edge (near things give the feeling of speed)
S.ribbon('shoulder', road, 13, "#E3BE7C", { z: .02 }); S.ribbon('road', road, 9.6, "#565A60", { z: .05 });
for (const x of [-4.4, 4.4]) S.ribbon('line' + x, road, .18, "#FBF6E6", { z: .08, off: x });
for (const y of range(-320, 390, 8)) S.box([.2, 3.2, .03], at(y, 0, .08), "#FBF6E6", { rot: [0, 0, road.yaw(Y0 + y)], bevel: 0, ...NS });
for (const y of range(-318, 390, 6)) if (y < 66 || y > 134) S.box([.28, .28, .8], at(y, -6, .4), "#FDFBF2", { rot: [0, 0, road.yaw(Y0 + y)] });

// ---- the arch bridge: deck, open railing, two arch ribs, columns
const STONE = "#F3E3C6", arch = y => -4.2 - 29 * ((y - 100) / 31) ** 2;
S.box([11.4, 66, 1.3], [0, 100, -.66], STONE, { bevel: 0 });
for (const x of [-5.4, 5.4]) { S.box([.3, 66, .16], [x, 100, 1], "#FDFBF2"); for (const y of range(67.5, 133, 3)) S.box([.24, .24, 1], [x, y, .5], "#FDFBF2"); }
for (const x of [-3.6, 3.6]) {
  const vs = range(25).flatMap(i => { const y = 69 + 62 * i / 24, z = arch(y), h = 1.5 + 1.5 * Math.abs(y - 100) / 31; return [[x - 1.1, y, z], [x + 1.1, y, z], [x + 1.1, y, z + h], [x - 1.1, y, z + h]]; });
  S.mesh('arch' + x, vs, range(24).flatMap(i => range(4).map(j => [i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j])), "#EFD9B2");
  for (const y of range(73, 130, 6)) { const z = arch(y) + 1; if (z < -4) S.box([1.3, 1, -1.2 - z], [x, y, (z - 1.2) / 2], STONE); }
}
for (const y of [66.5, 133.5]) for (const x of [-5.6, 5.6]) S.box([1, 1.4, 1.15], [x, y, .57], STONE);           // four low gate posts

// ---- sea with foam at the foot of the rocks, rock towers, far coast and hills
field(S, 'sea', 3600, 150, (x, y) => SEA + .8 * n3(x, y, 40), "#10ABB4");
for (const i of range(46)) { const y = rn.uniform(-260, 330), p = at(y, -20 - rn.uniform(0, 9), SEA + .5); S.ball(rn.uniform(2.5, 6), p, "#EFFBF8", { scale: [1, 1.6, .12], ...NS }); }
const tree = (x, y, z, h) => { S.cyl(.05 * h, h * .5, [x, y, z + h * .22], "#7A4E2C", { seg: 6, ...NS }); S.rock(h * .3, [x, y, z + h * .62], rn.choice(["#2F8F46", "#3FA34D", "#57B04B", "#267A41"]), { seed: rn.choice([1, 2, 3]), scale: [1, 1, 1.25], rough: .14, ...NS }); };
for (const [x, y, r, h] of [[-62, 84, 9, 1.9], [-96, 20, 14, 1.9], [-58, 168, 11, 2.2], [-150, 130, 17, 2], [-120, -90, 16, 1.8], [-210, 40, 20, 1.7]]) {
  S.rock(r, [x, y, SEA + r * .6], "#E08A36", { seed: r, scale: [1, 1, h], rough: .13, sub: 3, ...NS }); S.ball(r * 1.5, [x, y, SEA + .3], "#EFFBF8", { scale: [1, 1, .03], ...NS });
  S.rock(r * .62, [x, y, SEA + r * .6 + r * h * .82], "#6FB04A", { seed: r + 1, scale: [1, 1, .4], rough: .1, ...NS }); for (const k of range(3)) tree(x + (k - 1) * r * .3, y + rn.uniform(-2, 2), SEA + r * .6 + r * h * .98, 5);
}
for (const i of range(34)) { const a = lerp(-1.9, 1.75, i / 33), d = rn.uniform(430, 620), r = rn.uniform(60, 120); S.rock(r, [d * Math.cos(a) + 60, d * Math.sin(a), -20], i % 3 ? "#6FA85A" : "#D99245", { seed: i, scale: [1.2, 1.2, .9], rough: .13, ...NS }); }

// ---- trees: a thin line close to the road, a forest behind it. The landing zone behind the bridge stays free
const free = (x, y) => y > 112 && y < 205 && x < 34;
for (const y of range(-300, 380, 9)) { const p = at(y + rn.uniform(-2, 2), rn.uniform(9.5, 13)); if ((p.y < 60 || p.y > 140) && !free(p.x, p.y)) tree(p.x, p.y, 0, rn.uniform(5, 8)); }
for (const i of range(520)) { const y = rn.uniform(-310, 390), p = at(y, rn.uniform(17, 150)); if (p.y < nearBank(p.x) - 6 || p.y > farBank(p.x) + 6) if (!free(p.x, p.y)) tree(p.x, p.y, 0, rn.uniform(6, 13)); }

// ---- the actors: one bright car, two dark ones
const hero = new Car(S, "hero", "#08D2CB", { open_cabin: true }), dark1 = new Car(S, "dark1", "#1D2027", { suv: true, H: 1.8 }), dark2 = new Car(S, "dark2", "#3A2230");
const M = Person(S, "driver", 1.55, "#FFB02E", { root: S.empty("driver", [-.4, -.42, -.3], hero.body) });
S.ball(.145, [0, -.025, .19], "#E8452C", { parent: M.neck, scale: [.95, 1.05, 1], ...NS });                       // helmet
M.pose({ hpL: [90, 4], hpR: [90, 4], knL: 15, knR: 15 }); for (const [side, x] of [['L', -.56], ['R', -.24]]) M.reach(side, [x, .34, .9]);   // sits behind the wheel, hands on it
const metres = Clock(8, [0, 26], [4.6, 26], [5.6, 20], [6.9, 6], [8, 4]);              // speed in m/s -> metres driven. The cars brake after the bridge
const lane = Track([0, -1], [4.4, -1], [6.6, 1.2]);                                    // lanes in metres right of the middle, gaps in metres behind the hero
const lane1 = Track([0, 2.7], [5.1, 2.5], [6.8, -1.9]), gap1 = Track([0, 8.5], [4.8, 9], [6.9, 12]);
const lane2 = Track([0, -3.7], [5, -3.2], [6.9, -3.5]), gap2 = Track([0, 13], [4.8, 14], [6.9, 5.5]);          // the second car pulls up next to the hero at the end
const drive = (car, y, off, turn = 0) => { const d = Y0 + y, k = road.curv(d, 5); car.set(onpath(road, d, [off, 0, 0]), road.yaw(d) - turn, { dist: d, steer: turn * .35 - k * 4, roll: clamp(k * 5, -.05, .05) + turn * .1 }); };

// ---- tyre smoke of the drift. small: true = not in the grey video
const puffs = range(34).map(i => ({ s0: 4.75 + i * .05, side: i % 2 ? 1 : -1, a: rn.uniform(-1, 1), ob: S.ball(.5, [0, 0, -99], "#FFF4DF", { small: true, alpha: .3, ...NS }) }));
const slide = Track([4.5, 0], [5.7, .62], [7, .5]);

// ---- the camera. A = [right, ahead, up] from the car, W = a place in the world, D = in front of the car again
const camA = Track([0, [.5, 5.6, .7]], [1.2, [2.6, 3.6, .95]], [2.1, [1.5, .1, 1.15]], [3.1, [-1.6, .06, 1.17]], [4, [-7, .5, 1.9]]);
const camW = Track([3, [-5, 55, 1.7]], [3.9, [-18, 66, 1.4]], [4.7, [-1, 95, -14.5]], [5.5, [19, 121, -1.5]], [6.4, [8, 144, 3.8]]);
const camD = Track([5.4, [4, 9, 2.6]], [7.4, [-1.9, 6.1, .85]], [8, [-2.1, 5.9, .8]], { hold: true });
const az = Track([0, 180], [1, 160], [2.1, 100], [2.8, 68], [3.9, -40], [4.6, 0], [5.3, 72], [6.2, 150]), el = Track([0, -3], [2.1, -6], [3, -3], [3.9, -8], [4.7, 10], [5.4, 6], [6.2, -6]);
const lens = Track([0, 24], [1.9, 17], [4.8, 17], [6.4, 21], [8, 25]), roll = Track([0, .03], [3.2, 0], [4.1, -.07], [5.2, .06], [6.6, 0]);
const heading = (a, e) => V(-Math.sin(rad(a)) * Math.cos(rad(e)), Math.cos(rad(a)) * Math.cos(rad(e)), Math.sin(rad(e)));   // 0 = ahead, 90 = left, 180 = back

function update(s, t) {
  const y = metres(s); drive(hero, y, lane(s), slide(s)); drive(dark1, y - gap1(s), lane1(s), slide(s - .5) * .25); drive(dark2, y - gap2(s), lane2(s), -slide(s - .7) * .15);
  for (const { s0, side, a, ob } of puffs) {                                            // a puff is born at a rear wheel, grows, and is gone after 1.3 s
    const u = s - s0, k = u > 0 && u < 1.3 ? (.5 + 1.1 * u) * (1 - ramp(u, .7, 1.3)) : 0;
    place(ob, add(beside(onpath(road, Y0 + metres(s0), [lane(s0), 0, 0]), road.yaw(Y0 + metres(s0)) - slide(s0), side * .9, -1.6, .3), [a * u, 0, u * .7]), null, k);
  }
  const p = hero.root.position, ry = road.yaw(Y0 + y), a = camA(t), d = camD(t);
  const pos = mix(mix(beside(p, ry, a.x, a.y, a.z), camW(t), ramp(t, 3, 3.9)), beside(p, ry, d.x, d.y, d.z), ramp(t, 5.5, 6.7));
  const toCar = sub(add(p, [-1.1 * ramp(t, 5.5, 7), 0, lerp(.7, .95, ramp(t, 6, 7.4))]), pos), dist = toCar.length(), free = 1 - ramp(t, .5, 1.7) * (1 - ramp(t, 5.4, 6.4));   // 1 = look at the car, 0 = look where az and el say
  return [pos, add(pos, mul(mix(heading(az(t), el(t)), toCar.normalize(), free).normalize(), clamp(dist, 3, 30))), roll(t), lens(t)];
}
S.bake(update, { clock: C, follow: hero.root, smooth: .25 });
S.finish({ subject: hero.body });
