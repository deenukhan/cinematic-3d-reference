# Kit guide

> The code on this page is for **Blender (Python)**. For **Three.js (JavaScript)** read `three-kit.md` first: same names and rules, other brackets. The sections *Camera* and *Make it read* are for both.

`from kit import *` gives you everything below. Units are metres and seconds, 24 fps. **+Y is front, +X is right, +Z is up.** Rotations are radians, except in `Scene(sun=, fill=)`, `orbit()` and `pose()`, which take degrees.

## Skeleton of every scene file
```python
from kit import *
S = Scene("my_shot", total=8, sky="#C8D8E6", fog=(60, 400), sun=(50, 0, 35), lens=24, fill=[((60, 0, 200), .7, "#FFE3B8")])
C = Clock(8, (0, 1), (3, 1), (3.8, .4), (4.8, .4), (5.6, 1), (8, 1))      # optional slow motion: (screen second, speed)
# 1. build the world, 2. build the actors
def update(s, t):            # s = story time (slowed), t = screen time
    # 3. place the actors with s     4. return the camera with t
    return cam_position, look_at_point, roll, lens
S.bake(update, [every object that moves], C, follow=hero, smooth_cam=.30)
S.finish(subject=hero)
```
- Actors use `s`, the camera uses `t`. Without a Clock they are the same.
- **Every object you move in `update` must be in the bake list**, or it stays still. For a car use `car.all`, for a person `person.all`.
- `follow=` the object a fast camera travels with. Leave it out when the camera moves freely through a place.
- `subject=` the thing that must stay in frame. Leave it out if it leaves the frame on purpose.
- `fog=(start, end)` in metres hides the edge of the world. Match the sky colour to the mood. Also possible: `sun_e=` sun strength, `amb=` ambient light, `clip=(near, far)`.
- If the hero bobs or bounces, put it inside a steady `S.empty` and let the camera follow the empty.

## Timing helpers
| | |
|---|---|
| `Track((t, value), ...)` | smooth curve through keys. Value = number or `(x, y, z)`. Call it: `pos(t)`. Never overshoots. Add `hold=True` at the end to arrive softly and stop |
| `ramp(x, a, b)` | 0 before a, 1 after b, soft in between |
| `pulse(x, a, b, c, d)` | up from a to b, down from c to d |
| `lerp(a, b, u)`, `smooth(u)`, `clamp(x)` | basics |
| `noise(x, seed)` | soft random for props. Never for the camera |
| `C(t)` | story time at a screen time. Use it to place events: `Track((C(3.5), ...))` |

## Shapes
All return the object. Except for `field`, `ribbon` and `loft` they take `loc=`, `rot=`, `parent=`, `solid=`. Most take `glow=` and `alpha=` (not `rock`).
| | |
|---|---|
| `S.box((x, y, z), loc, "#hex")` | box. `bevel=0` for flat ground |
| `rbox(S, (x, y, z), loc, "#hex", k=.36)` | box with round edges |
| `S.cyl(r, height, loc, "#hex", r2=top)` | cylinder, or cone with `r2=0`. Stands along Z |
| `S.ball(r, loc, "#hex", scale=(1, 1, .5))` | ball, or flattened |
| `S.rock(r, loc, "#hex", seed=3, rough=.1)` | stone, mountain, cloud, creature body |
| `S.ring(R, r, loc, "#hex")` | ring, tyre, portal |
| `S.mesh("unique_key", verts, faces, "#hex")` | your own shape |
| `lathe(S, "unique_key", [(radius, height), ...], "#hex")` | turned shape: bottle, cup, lamp |
| `loft(S, "unique_key", radius_fn, y0, y1, n, "#hex")` | round body along Y: fish, plane, snake |
| `field(S, "unique_key", size, n, height_fn, "#hex")` | ground or water. `size` and `n` can be pairs, `centre=(x, y)`. `n3(x, y, 80)` gives natural hills, `.06 * n3(x, y, .8)` gives ripples |
| `city(S, street=12, skip=fn, seed=1)` | a whole city with lit windows. The main street runs along Y at x = 0. `skip(x, y)` leaves a hole for a square, park or river |
| `rain(S, eye)` | rain around the camera. `eye(t)` is your camera position. Bake it and set `R.location = (0, 0, -8.5 * s)`. `dry(p)` keeps tunnels dry |
| `S.ribbon("unique_key", path, width, "#hex")` | road or river along a path |
| `S.empty("name", loc, parent)` | invisible handle: parent parts to it, then move only the handle |

- `"unique_key"` must be new for every different shape. The same key reuses the first shape.
- `solid=False` for small or far things and anything the camera may pass. `solid=True` objects are tested for "camera inside object".
- `alpha=.4` makes glass. `S.box` and `S.cyl` with `glow=2` make lamps and screens.

## People
```python
M = Person(S, "hero", 1.8, "#E0532F", dark="#34404E")      # height, top colour, trousers. 1.8 = adult, 60 = giant
M.root.location = (0, 5, 0); M.root.rotation_euler = (0, 0, yaw)
M.run(distance / 2.6, amp=1, lean=14)                      # run cycle. amp=.45, lean=4, distance / 1.5 = walk
M.pose(shL=(120, 10), shR=(40, 8), elL=20, lean=(10, 0, 0), neck=(-20, 0, 0))
M.reach('R', (x, y, z))                                    # put the right hand on a point, call after pose()
```
People face +Y: `rotation_euler=(0, 0, math.pi)` turns them to the camera's side. For a child use `Person(..., h=1.1, child=True)`.

`pose` in degrees: `shL/shR` arm (forward, out), `elL/elR` elbow bend, `hpL/hpR` leg (forward, out), `knL/knR` knee bend, `lean` whole body from the hips (forward, side, twist), `chest` only the upper body (use it for bending down), `neck` (down, side, turn), `hips=(0, 0, -.2)` crouch. `poses([(0, dict(...)), (1.5, dict(...))], s)` blends poses over time: `M.pose(**poses(keys, s))`.

## Animals
```python
D = Animal(S, "dog", h=.55, col="#C9803F", belly="#F0DDBE")     # shoulder height: cat .25, dog .55, horse 1.6
D.root.location = p; D.root.rotation_euler = (0, 0, yaw)
D.run(distance / (2.6 * .55))                                  # gallop. amp=.4 = trot. Or D.stand(s, wag=14, down=.4)
```
Proportions: `h=1.5, neck=2, snout=1.8, tail=.8, leg=1.1` makes a horse, `ears=2` a rabbit or donkey. Bake `D.all`. For birds, fish and monsters build the body from `loft` and `S.ball` under one `S.empty`.

## Cars and paths
```python
road = Path([(0, 0, 0), (5, 60, 0), (-4, 130, 0), (0, 220, 0)])     # smooth curve, d = metres along it
road.pos(d); road.yaw(d); road.curv(d, 5); onpath(road, d, (right, ahead, up)); road.length
car = Car(S, "hero", "#F26A1B"); car.set(position, yaw, dist=d, steer=-curv * 4, roll=curv * 5)      # steer up to about .3, more cuts into the body
```
`suv=True` for a tall car, `open_cabin=True` if the camera flies through it. Fronts are white lights, backs are red. For other vehicles build from boxes under one `S.empty`.

## Camera
The camera is a point (`Track` or a helper), a point it looks at, a roll and a lens.
| | |
|---|---|
| `beside(subject_pos, yaw, right, ahead, up)` | camera glued to a moving subject. Animate right / ahead / up with one Track |
| `orbit(t, t0, t1, centre, r, a0, a1, h)` | circle. 0 = in front, 90 = right side, 180 = behind. `r` and `h` can be `(start, end)` |
| `mix(a, b, u)` | blend two positions: hand over from one move to the next with `ramp` |

What makes it look like a film camera:
- 4 to 6 keys for 8 seconds, at least 1.2 s apart. More keys = nervous camera. A fly-through that hands the camera from one subject to the next counts per piece, and may need keys 0.7 to 0.9 s apart.
- Low and close feels fast (0.6 to 1.2 m up, lens 16 to 24). High and far feels huge. Lens 35 to 50 for products and faces.
- Things passing near the lens create speed: poles, trees, crowds, pillars, 1 to 3 m away, never touching.
- Main subject between 12 % and 45 % of the frame width, except in a planned wide reveal.
- Change the look-at point as slowly as the camera. If the subject slides to the edge, fix the look-at track first.
- Roll between -.07 and .07. `smooth_cam` .25 to .40.
- **From following to circling:** use `mix(beside(...), orbit(...), ramp(t, a, b))` and give the change at least 1.5 s. Start the orbit at the angle where the camera already is (beside on the right = 90). Keep the orbit radius at least twice the size of the subject, or the camera flies through it.
- **From one subject to another:** write one camera per subject with `beside(...)`, blend the camera positions with `mix(A, B, ramp(t, a, b))`, and blend the look-at points the same way. Start the look-at blend a little earlier. See `three/examples/fly_through.js`.
- **Flying through something:** build it hollow from boxes, at least 2.4 m wide and high inside, with one open side or a bright strip on the ceiling so the speed is visible. Use lens 16 to 20 inside. For a car with windows use `open_cabin`: its opening is only about 0.7 m high, so cross it sideways at about y 0 to .1 and z 1.15 (in the car's own directions), lens 17, between the seats and the wheel. Three.js: see `cliff_chase`.
- Lens in mm and how wide it sees from left to right: 17 = 93 degrees, 24 = 74, 35 = 54, 50 = 40.
- End on a hold: `hold=True` on the position and look-at tracks. If the camera follows a moving subject, it still travels with it, which is fine.
- `CHECK` prints the camera's top speed against its average: 1.3x is an even glide, up to 3x is normal for a reveal, more means one part is rushed.
- A small hero gets lost in a wide ending. Scale it up slowly while it is far away (see `city_rain.py`).

## Make it read
- Real sizes. Door 2 m, car 4.4 m, floor of a building 3.3 m. Scale only works if something familiar is next to it.
- One strong colour per actor, different from the background. The video model uses colour and shape to know who is who.
- Give every creature a clear face side: eyes, beak, headlights.
- Put things at three depths: near, subject, far.

## Common errors
| Message or sight | Fix |
|---|---|
| `camera is 0.05 m from ...` | move the camera key, or `solid=False` if it is only dust or leaves |
| `camera turns ... too fast` | the look-at point is too close to the camera or jumps: move it further away |
| `subject is out of frame` | add a look-at key near that second. Planned moments (passing over a shoulder, a hidden hero) are fine: 0 problems is the goal, not a must |
| An object never moves | it is missing in the bake list |
| Two different shapes look the same | the mesh key is used twice |
| Picture too dark on one side | add a `fill` light from that side |
| Render takes minutes | too many moving objects: join small things into one `S.mesh`, and don't move big meshes that cast shadows |
