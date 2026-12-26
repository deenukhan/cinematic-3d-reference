/* EXAMPLE 1: CHASE. Fast subject on a road, camera glued to it, one slow-motion moment.
   Copy this for: cars, bikes, runners, animals, drones, anything that moves along a path.
   0-2 s   low in front of the orange car, flying backwards
   2-3.5 s camera slides back along its side
   3.5-5 s SLOW MOTION: the car slips past a truck, inches away
   5-8 s   camera drops behind, then rises high: the road opens up */
const S = new Scene("car_chase", { total: 8, sky: "#F3CFA6", fog: [70, 380], sun: [60, 0, 140], lens: 24, fill: [[[55, 0, -40], .8, "#FFD9B0"]] });
const rn = new Random(3);
const C = Clock(8, [0, 1], [3.2, 1], [3.8, .35], [4.8, .35], [5.5, 1], [8, 1]);        // [screen second, speed]. Never below .3

// ---- the world: ground, road, buildings that rush past (near things = feeling of speed)
const road = new Path([[0, -80, 0], [0, 0, 0], [6, 70, 0], [-4, 140, 0], [2, 220, 0], [0, 320, 0], [0, 420, 0]]);
S.box([900, 900, 1], [0, 150, -.6], "#C9A27A", { bevel: 0, solid: false });
S.ribbon('road', road, 15, "#5E5A58");
for (const d of range(0, 480, 9)) S.box([.2, 3.4, .03], add(road.pos(d), [0, 0, .03]), "#F3EAD2", { rot: [0, 0, road.yaw(d)], bevel: 0, solid: false });
for (const side of [-1, 1]) {
  for (let d = 0; d < 470;) {
    const w = rn.uniform(9, 15), h = rn.uniform(8, 26);
    S.box([11, w - .6, h], onpath(road, d, [side * 16.5, 0, h / 2]), rn.choice(["#E2A063", "#D9765A", "#6FA3A0", "#E9D3AC", "#8C7BA8"]), { rot: [0, 0, road.yaw(d)] }); d += w;
  }
  for (const d of range(0, 470, 16)) S.cyl(.11, 7, onpath(road, d, [side * 8.6, 0, 3.5]), "#3C4048", { seg: 8 });
}

// ---- the actors: one bright colour each, so they never get mixed up
const hero = new Car(S, "hero", "#F26A1B"), chaser = new Car(S, "chaser", "#23262C", { suv: true, H: 1.8 });
const T = S.empty("truck"); S.box([2.5, 6.4, 2.7], [0, -.9, 2.1], "#F4F1EA", { parent: T }); S.box([2.4, 2, 2.1], [0, 3.4, 1.6], "#2F6DB5", { parent: T });
S.box([2.2, .06, .8], [0, 4.42, 2.0], "#26323E", { parent: T, solid: false });
for (const x of [-1.1, 1.1]) for (const y of [-3, -1.7, 3.2]) S.cyl(.5, .35, [x, y, .5], "#1B1C20", { rot: [0, PI / 2, 0], parent: T });
const lane = Track([0, 1.6], [2.2, 1.6], [3.4, -1.3], [5.2, -1.5], [6.4, 1.2], [9, 1.2]);            // hero moves sideways to pass the truck
const dh = s => 60 + 27 * s;                                                                         // distance along the road, 27 m/s
const drive = (car, d, off) => { const k = road.curv(d, 5); car.set(onpath(road, d, [off, 0, 0]), road.yaw(d), { dist: d, steer: -k * 4, roll: clamp(k * 5, -.07, .07) }); };

// ---- the camera, written as [right, ahead, up] metres from the hero car. Few keys = smooth. One idea at a time
const cam = Track([0, [-1.2, 6.5, .75]], [1.6, [-2.6, 5.2, .8]], [3.2, [-4.9, 1.0, 1.2]], [4.8, [-4.4, -3.6, 1.4]], [6, [-.6, -8, 2.6]], [8, [0, -17, 11]]);
const look_up = Track([0, .7], [4.8, .8], [8, 1.5]), roll = Track([0, .05], [3, -.05], [5, .03], [8, 0]), lens = Track([0, 20], [4, 24], [8, 26]);

function update(s, t) {
  const d = dh(s); drive(hero, d, lane(s)); drive(chaser, d - 13 + 2 * Math.sin(s * .8), 1.2 * Math.sin(s * .9));
  const td = 60 + 27 * 3.55 + 13 * (s - 3.55); place(T, onpath(road, td, [2.5, 0, 0]), [0, 0, road.yaw(td)]);
  const p = hero.root.position, c = cam(t);
  return [beside(p, road.yaw(d), c.x, c.y, c.z), add(p, [0, 0, look_up(t)]), roll(t), lens(t)];
}
S.bake(update, { clock: C, follow: hero.root });
S.finish({ subject: hero.body });
