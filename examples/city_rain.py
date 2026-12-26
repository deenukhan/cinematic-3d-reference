"""EXAMPLE 4: LOW TO HIGH in a city, with rain and water.
Copy this for: anything small in a big place, weather, streets, boats, drones, "and then we see the whole city".
0-2 s    camera skims the flooded street right behind a yellow paper boat
2-3.3 s  both shoot through a dark bridge that hides the view
3.3-6.5  camera rises and pulls back between the houses
6.5-8 s  it slows down above the roofs: the whole city, the boat far below"""
from kit import *
S = Scene("city_rain", total=8, sky="#A9B9C6", fog=(70, 900), sun=(50, 0, 9), sun_e=2.6, amb=.85, lens=20, clip=(.02, 2500), fill=[((60, 0, -30), .6, "#FFDDB8")])
rn = random.Random(11); WATER, FOAM = "#4F7683", "#E6F0F2"; SPEED = 6.0

# ---- water: rippled near the street (drifts), flat everywhere else. City with an open flooded square on the left
water = field(S, 'water', (22, 190), (80, 600), lambda x, y: .06 * n3(x, y, .8) + .07 * n3(x, y, 2.3, 5), WATER, centre=(0, 40))
S.box((2400, 2400, 1), (0, 300, -.62), WATER, bevel=0, solid=False)
city(S, street=18, z=-.6, centre=(45, 270), skip=lambda x, y: -75 < x < -8 and 56 < y < 138)
S.box((26, 26, 80), (0, 500, 39), "#3E4A5E", bevel=.6, solid=False); S.cyl(8, 34, (0, 500, 96), "#333E50", r2=0, seg=8, solid=False)       # landmark at the end of the street
for i in range(34):
    x, y = -rn.uniform(14, 72), rn.uniform(60, 134); S.rock(rn.uniform(2, 3.4), (x, y, rn.uniform(1, 2.4)), rn.choice(["#5E7F55", "#6C8C58", "#4F6F52"]), seed=i % 6, rough=.12, solid=False)

# ---- bridge: a low dark tunnel hides the view, then lets it go
S.box((420, 7.2, 3.4), (0, 13, 4.1), "#423D49", bevel=.06)
for sx in (-1, 1): S.box((200, 7.1, 3.4), (sx * 103.6, 13, .8), "#37333E", bevel=.06)

# ---- close to the lens: lamp posts, sunken cars, floating boxes
for y in list(range(-16, 8, 8)) + list(range(20, 150, 8)):
    for sx in (-1, 1): S.cyl(.07, 6.2, (sx * 6.6, y, 2.6), "#2E343C", seg=8); S.box((.6, .25, .1), (sx * 6, y, 5.7), "#FFE2A6", glow=2, bevel=0, solid=False)
for k, (x, y, yaw, c) in enumerate([(4.1, 3.2, .06, "#3E6C9A"), (-2.8, 5.6, 2.95, "#A9B2B8"), (4.6, 19, -.1, "#7C8F5A"), (-4.3, 25, 3, "#9A8F86"), (4.3, 30, .1, "#4A7F86"), (-4.3, 40, .05, "#3E6C9A"), (4.3, 46, 3.1, "#A9B2B8"), (-4.2, 66, 0, "#8C4F5E")]):
    Car(S, "sunk%d" % k, c).set((x, y, -.55), yaw)
boxes = [(S.box((.34, .3, .26), (0, 0, 0), "#A77B4F", solid=False), (-1.2, .6, 2.4)[i % 3], 4.5 + 5.3 * i) for i in range(6)]

# ---- the hero: folded paper boat, 60 cm. RIG moves steadily, the boat inside it bobs. The camera follows RIG
RIG = S.empty("rig"); hull = S.empty("boat", (0, 0, 0), RIG); flag = S.empty("flag", (0, 0, .42), hull)
S.mesh('hull', [(0, .50, .27), (0, -.50, .27), (.21, 0, .16), (-.21, 0, .16), (.10, .26, -.05), (.10, -.26, -.05), (-.10, .26, -.05), (-.10, -.26, -.05)],
       [(0, 2, 4), (2, 5, 4), (2, 1, 5), (0, 6, 3), (3, 6, 7), (3, 7, 1), (0, 4, 6), (1, 7, 5), (4, 5, 7, 6)], "#FFC91F", parent=hull, solid=False)
S.mesh('sail', [(0, 0, .42), (0, .27, .10), (0, -.27, .10), (.12, 0, .08), (-.12, 0, .08)], [(0, 1, 3), (0, 3, 2), (0, 2, 4), (0, 4, 1)], "#FFE07A", parent=hull, solid=False)
S.mesh('flag', [(0, 0, .12), (0, 0, 0), (.02, -.2, .06)], [(0, 1, 2)], "#E5352B", parent=flag, solid=False)
wake = S.empty("wake", (0, 0, .08), RIG)
for sx in (-1, 1): S.mesh('wake%d' % sx, [(sx * .10, .16, 0), (sx * .2, 0, 0), (sx * 1.5, -9, 0), (sx * 1.3, -9, 0)], [(0, 1, 2, 3)], FOAM, parent=wake, solid=False, alpha=.5)
lane = Track((0, 1.7), (1.3, 2.0), (2.6, .7), (4.2, -.4), (6, .3), (9, 0))

# ---- the camera as (right, ahead, up) metres from the boat; hold=True lets it arrive softly
cam = Track((0, (.95, -1.15, .62)), (1.8, (.85, -1.25, .62)), (3.2, (.6, -2.1, 1.0)), (4.8, (0, -14, 12)), (6.3, (0, -48, 35)), (8, (0, -64, 47)), hold=True)
aim = Track((0, (-.05, 1.0, .2)), (1.8, (0, 1.3, .2)), (3.2, (0, 2.8, .1)), (4.8, (0, 12, 0)), (6.3, (0, 60, 0)), (8, (0, 112, 0)), hold=True)
lens = Track((0, 20), (3.5, 19), (8, 20)); roll = Track((0, -.05), (2, .05), (4, 0), (8, 0))
def rig(t): return V((lane(t), SPEED * t, 0))
def eye(t): return rig(t) + cam(t)
R = rain(S, eye, dry=lambda p: 9 < p.y < 17 and p.z < 6)
drops = [(S.ring(.1, .006, (rn.uniform(-4, 5), SPEED * ti + rn.uniform(-.6, 7), .06), FOAM, seg=20, n=4, solid=False), ti, rn.uniform(.7, 1.6)) for ti in [rn.uniform(0, 4.6) for _ in range(160)]]

def update(s, t):
    RIG.location = rig(s); dx = (lane(s + .1) - lane(s - .1)) / .2
    hull.location = (0, 0, .04 + .025 * math.sin(s * 7)); hull.rotation_euler = (.09 * math.sin(s * 7 + 1), .10 * math.sin(s * 4.7) + .12 * dx, -dx / SPEED * 1.6)
    k = lerp(1, 4.5, ramp(t, 4.2, 7)); hull.scale = (k,) * 3; wake.scale = (lerp(1, 2.2, ramp(t, 4, 7)),) * 3                             # quiet trick: grows while far away, so it stays visible
    flag.rotation_euler = (0, 0, .35 * math.sin(s * 9)); water.location = (0, 3.2 * s, 0); R.location = (0, 0, -8.5 * s)
    for i, (o, x, y) in enumerate(boxes): o.location = (x, y + 2.6 * s, .05 + .03 * math.sin(s * 3 + i)); o.rotation_euler = (.2 * math.sin(s * 2 + i), .15, s * .5 + i)
    for o, ti, z in drops: u = clamp((s - ti) / .5); g = max(.001, z * u if u < 1 else 0); o.scale = (g, g, max(.001, 1 - u))
    return eye(t), rig(t) + aim(t), roll(t), lens(t)

S.bake(update, [RIG, hull, flag, wake, water, R] + [b[0] for b in boxes] + [d[0] for d in drops], follow=RIG, smooth_cam=.32)
S.finish(subject=hull)
