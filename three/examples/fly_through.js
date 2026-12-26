/* EXAMPLE 5: FLY THROUGH. An orange car races past a truck and the camera flies right through the truck.
   Copy this for: flying through a vehicle, tunnel, window, building or ring, and for handing the camera from one subject to another.
   0-1.5 s   low behind the orange car, the truck far ahead in the same lane
   1.5-3 s   the car swerves left, the camera leaves it and dives into the open back of the trailer
   3-4 s     inside: the car races along the open side, light at the far end
   4-8 s     out over the cab, then behind the car again
   The car is hidden for half a second around 1.5 s. CHECK reports that, and it is planned. */
const S = new Scene("fly_through", { total: 8, sky: "#F3CFA6", fog: [70, 380], sun: [60, 0, 140], lens: 26, fill: [[[55, 0, -40], .8, "#FFD9B0"]] });
const rn = new Random(5);

// ---- world (same family as car_chase)
const road = new Path([[0, -80, 0], [0, 0, 0], [3, 70, 0], [-2, 140, 0], [1, 220, 0], [0, 320, 0], [0, 420, 0]]);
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

// ---- actors
const hero = new Car(S, "hero", "#F26A1B");
// the truck: hollow trailer, open at the rear, the front and the left side, so the camera can fly through it. Local: +Y front, trailer from y -6.6 to 2.4
const T = S.empty("truck"), TB = (sz, loc, col, o = {}) => S.box(sz, loc, col, { parent: T, ...o });
TB([2.6, 9, .25], [0, -2.1, 1.12], "#B08A5A");                                   // floor
TB([2.7, 9.1, .2], [0, -2.1, 3.9], "#F1EDE4");                                   // roof
TB([.12, 9, 2.6], [1.25, -2.1, 2.5], "#E9DEC6");                                 // right wall (solid, light inside)
for (const y of range(-6.5, 2.4, 1.5)) TB([.16, .16, 2.6], [-1.25, y, 2.5], "#C9C2B0");   // posts on the open left side
TB([.12, 9, .12], [-1.25, -2.1, 3.74], "#C9C2B0"); TB([.12, 9, .35], [-1.25, -2.1, 1.42], "#C9C2B0");
TB([.5, 8, .05], [0, -2.1, 3.76], "#FFF3D6", { glow: 1.6, solid: false });       // ceiling light strip: reads as a tunnel
TB([2.4, .25, .3], [0, -6.75, .85], "#2A2E35");                                  // rear bumper
for (const x of [-1, 1]) TB([.3, .06, .2], [x * 1.0, -6.62, 1.15], "#E0202A", { glow: 1.1, solid: false });
TB([2.0, 11.5, .45], [0, .5, .78], "#2A2E35");                                   // chassis
TB([2.4, 2.6, 1.5], [0, 4.1, 1.45], "#2F6DB5");                                  // cab, low, so the camera passes over it
TB([2.3, 1.3, .8], [0, 6.05, 1.1], "#2F6DB5");                                 // hood
TB([2.1, .05, .6], [0, 5.41, 1.9], "#26323E", { solid: false });                 // windscreen
for (const x of [-1.1, 1.1]) for (const y of [-5.2, -3.9, 4.0, 5.9]) S.cyl(.5, .35, [x, y, .5], "#1B1C20", { rot: [0, PI / 2, 0], parent: T });

// ---- timeline in metres along the road
const dt = s => 100 + 18 * s, dc = s => 74 + 28 * s, TOFF = 3.2;                 // truck 18 m/s, car 28 m/s, car starts 26 m behind
const carOff = Track([0, TOFF], [.5, TOFF], [1.6, .1], [2.6, 0], [10, 0]);
const drive = (car, d, off) => { const k = road.curv(d, 5); car.set(onpath(road, d, [off, 0, 0]), road.yaw(d), { dist: d, steer: -k * 4, roll: clamp(k * 5, -.07, .07) }); };

// ---- camera pieces, [right, ahead, up] in the frame of the car (A, D) or the truck (B)
const camA = Track([0, [0, -8, 1.15]], [2, [.4, -8, 1.4]]);
const camB = Track([.8, [0, -15, 1.7]], [2.0, [-.3, -8, 2.0]], [3.0, [-.5, -3, 2.7]], [4.0, [-.3, 2.4, 3.5]], [5, [0, 6, 4]]);
const camD = Track([3.6, [1.2, -7, 2.5]], [6.5, [2.0, -8.5, 3.2]], [10, [3, -9.5, 3.6]]);
const lkB = Track([.8, [0, -3, 2.2]], [2.0, [-.4, 8, 2.2]], [3.0, [-1.2, 9, 1.6]], [3.5, [-2.2, 16, 1.5]]);
const lens = Track([0, 34], [2.0, 22], [2.6, 17], [4.0, 17], [5.2, 22], [8, 26], [10, 26]), roll = Track([0, .02], [2.5, -.03], [4.5, .01], [8, 0], [10, 0]);
const rUp = (a, b, t) => ramp(t, a, b);

function update(s, t) {
  drive(hero, dc(s), carOff(s));
  const td = dt(s), tp = onpath(road, td, [TOFF, 0, 0]), ty = road.yaw(td); place(T, tp, [0, 0, ty]);
  const cd = dc(s), cp = hero.root.position, cy = road.yaw(cd);
  const a = camA(t), b = camB(t), d = camD(t), kb = lkB(t);
  const A = beside(cp, cy, a.x, a.y, a.z), B = beside(tp, ty, b.x, b.y, b.z), D = beside(cp, cy, d.x, d.y, d.z);
  const pos = mix(mix(A, B, rUp(.8, 2.0, t)), D, rUp(3.6, 5.4, t));
  const lA = add(cp, [0, 0, .7]), lB = beside(tp, ty, kb.x, kb.y, kb.z), lD = beside(cp, cy, 0, 2, .8);
  const look = mix(mix(lA, lB, rUp(.8, 2.0, t)), lD, rUp(3.0, 4.8, t));
  return [pos, look, roll(t), lens(t)];
}
S.bake(update, { follow: hero.root });
S.finish({ subject: hero.body });
