# Three.js kit guide

Same names, sizes and rules as the Blender kit in `kit-api.md`. Read that file too: its advice on cameras, readable scenes and poses is for both. This page shows how a scene is written in JavaScript.

No imports: everything is ready to use in the scene file. Metres and seconds, 24 fps. **+Y is front, +X is right, +Z is up.** A point is `[x, y, z]` or `V(x, y, z)`.

## Skeleton of every scene file
```js
const S = new Scene("my_shot", { total: 8, sky: "#C8D8E6", fog: [60, 400], sun: [50, 0, 35], lens: 24, fill: [[[60, 0, 200], .7, "#FFE3B8"]] });
const C = Clock(8, [0, 1], [3, 1], [3.8, .4], [4.8, .4], [5.6, 1], [8, 1]);      // optional slow motion: [screen second, speed]
// 1. build the world, 2. build the actors
function update(s, t) {      // s = story time (slowed), t = screen time
  // 3. place the actors with s     4. return the camera with t
  return [cam_position, look_at_point, roll, lens];
}
S.bake(update, { clock: C, follow: hero.root, smooth: .30 });
S.finish({ subject: hero.body });
```
- Options go in `{ }` at the end: `S.box([2, 1, 1], [0, 0, .5], "#D9772B", { parent: car, solid: false })`.
- **There is no bake list.** Everything you move in `update` moves.
- `update` must give the same picture for the same time: no counters, no `Math.random()`. Use `rn = new Random(3)` outside `update`.
- `small: true` keeps a shape out of the grey movement video. Use it for water drops, dust, sparks and leaves.
- `sun: [down, 0, side]` in degrees. First number: 0 = straight overhead, 90 = at the horizon. Last number: 0 = sun behind you when you look along +Y, 90 = from the right, 180 = from the front, -90 = from the left. Colour: `S.sun.color.set("#FFE6BF")`.
- `Clock` can also turn seconds into metres: `Clock(8, [0, 26], [5.6, 20], [8, 4])` is a car that brakes.
- `follow` and `subject` are optional objects. Leave `clock` out if there is no slow motion. `smooth` is the camera smoothing (`smooth_cam` in Blender).

## What is written differently
| Blender kit | Three.js kit |
|---|---|
| `ob.location = p; ob.rotation_euler = r; ob.scale = (k, k, k)` | `place(ob, p, r, k)`. Use `null` for what should not change |
| `p + V((0, 0, 1))`, `a - b`, `p * 2` | `add(p, [0, 0, 1])`, `sub(a, b)`, `mul(p, 2)` |
| `Track((0, 1), (2, 5), hold=True)` | `Track([0, 1], [2, 5], { hold: true })` |
| `Person(S, "hero", 1.8, "#E0532F", dark="#34404E")` | `Person(S, "hero", 1.8, "#E0532F", { dark: "#34404E" })` |
| `M.pose(shL=(120, 10), elL=20)`, `poses([(0, dict(...)), ...], s)` | `M.pose({ shL: [120, 10], elL: 20 })`, `poses([[0, { ... }], ...], s)` |
| `M.run(ph, amp=.45, lean=4)` | `M.run(ph, { amp: .45, lean: 4 })` |
| `Animal(S, "dog", h=.55)`, `D.run(ph, .4)`, `D.stand(s, wag=14)` | `new Animal(S, "dog", { h: .55 })`, `D.run(ph, .4)`, `D.stand(s, { wag: 14 })` |
| `Car(S, "hero", "#F26A1B")`, `car.set(p, yaw, dist=d)` | `new Car(S, "hero", "#F26A1B")`, `car.set(p, yaw, { dist: d })` |
| `Path([...])` | `new Path([...])` |
| `lathe(S, "key", pts, "#hex")`, `loft`, `field`, `rbox`, `S.ribbon`, `S.mesh` | same order, options in `{ }` |
| `city(S, street=18, skip=fn)`, `rain(S, eye, dry=fn)` | `city(S, { street: 18, skip: fn })`, `rain(S, eye, { dry: fn })` |
| `S.empty("name", loc, parent)` | same |

Good to know:
- A `Track` with points gives an object with `.x`, `.y` and `.z`. Before the first key it stays on the first value, after the last key on the last value.
- `mix(a, b, u)`, `beside(pos, yaw, right, ahead, up)`, `add` and `orbit` take points as `[x, y, z]` or `V`, and give back a `V`.

- A driver in an `open_cabin` car: `Person(S, "driver", 1.55, "#E0A020", { root: S.empty("driver", [-.4, -.42, -.3], car.body) })`, legs `hpL: [90, 4], hpR: [90, 4], knL: 15, knR: 15`, one `reach` per hand to `[-.56, .34, .9]` and `[-.24, .34, .9]`. Add a helmet or a hat (`S.ball`), because the hair is thin from the side. See `cliff_chase`.
- Cliffs, bridges and other special shapes: `S.plate("key", outer, holes, thickness, "#hex", { loc })` is a flat plate from an outline, `S.ribbon(..., { z: .08, off: 4.4 })` is a line next to the middle of the road, and `S.mesh` takes `loc` too. `cliff_chase` uses all three.

The same in both: `ramp`, `pulse`, `lerp`, `smooth`, `clamp`, `mix`, `noise`, `n3`, `orbit`, `beside`, `onpath`. `range(0, 100, 10)` works like in Python.

`THREE` is there too, for anything the kit has no shape for. Add your own mesh to `S.root` and it is baked like the rest.

## Common errors
| Message or sight | Fix |
|---|---|
| `First run: npm install ...` | run that line once |
| `No Chrome or Edge found` | install Google Chrome, or set `CHROME` to the browser program |
| `Error in the scene file` | the line number in `scene.js` is the line in your file |
| `... is not iterable` | a point or option is missing its `[ ]` |
| Something jumps between frames | `update` uses a counter or `Math.random()` |
| Smoke or dust shows up too early | `update` runs many times: give a puff that is not born yet the scale 0, don't just skip it |
| Shadows look soft or thin far away | normal. For a small scene make the fog end nearer |
| Two different shapes look the same | the mesh key is used twice |
