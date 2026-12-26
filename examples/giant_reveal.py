"""EXAMPLE 2: REVEAL. Start close on a person, pull back, the world is not what we thought.
Copy this for: giants, tiny worlds, "wait, what?" moments, characters, landscapes.
0-2 s   close behind a tiny hiker on a green hill
2-5.5 s camera pulls back and up: the hill is a sleeping giant's shoulder
5.5-8 s the giant turns the head and opens the eyes, camera almost stops"""
from kit import *
S = Scene("giant_reveal", total=8, sky="#C8D8E6", fog=(150, 900), sun=(56, 0, 150), lens=22, clip=(.05, 4000), fill=[((60, 0, 20), .7, "#FFE3B8")])
rn = random.Random(5); STONE = ["#857B70", "#948A7D", "#766D64"]; GREEN = ["#5F7F45", "#6E8F4E", "#54733F"]

def pine(p, h, parent=None):
    S.cyl(h * .22, h, (p[0], p[1], p[2] + h * .55), rn.choice(["#37593F", "#446A47", "#4F7450"]), r2=0, seg=8, parent=parent, solid=False)

# ---- valley with mountains far away: they give the giant its size
field(S, 'valley', 2400, 90, lambda x, y: 22 * n3(x, y, 160) - 12 + max(0, math.hypot(x, y) - 330) * .22, "#6C8A58")
for i in range(36):
    a = TAU * i / 36; d = rn.uniform(620, 900); h = rn.uniform(130, 270)
    S.rock(h * .7, (d * math.cos(a), d * math.sin(a), 0), "#8794A0", seed=i, scale=(1.1, 1.1, 1.3), rough=.16, solid=False)
    S.rock(h * .3, (d * math.cos(a), d * math.sin(a), h * .74), "#EEF3F6", seed=i + 50, rough=.14, solid=False)
for i in range(260):
    a, d = rn.uniform(0, TAU), rn.uniform(120, 420); x, y = d * math.cos(a), d * math.sin(a); pine((x, y, 22 * n3(x, y, 160) - 13), rn.uniform(9, 18))

# ---- the giant, sitting in the valley, facing +Y. Built from big soft rocks
G = S.empty("giant")
for x, y, z, r, sc in ((0, 0, 30, 46, (1.2, .8, 1.0)), (0, 0, 66, 36, (1.5, .75, .7)), (-44, 0, 72, 21, (1.15, .95, .85)), (44, 0, 72, 21, (1.15, .95, .85)), (-56, 8, 36, 17, (.9, .9, 2.2)), (56, 8, 36, 17, (.9, .9, 2.2))):
    S.rock(r, (x, y, z), rn.choice(STONE), seed=int(r), scale=sc, rough=.06, sub=4, parent=G, solid=False)
S.ball(20, (46, 0, 80), "#6E8F4E", scale=(1.1, .95, .62), parent=G, solid=False, seg=36)                # the "hill" = right shoulder, top at z 92.4
S.ball(19, (-46, 0, 79), "#5F7F45", scale=(1.1, .95, .6), parent=G, solid=False, seg=36)
for i in range(46):
    sx = -1 if i % 3 else 1; a, d = rn.uniform(0, TAU), rn.uniform(8.5, 17); x, y = d * math.cos(a), d * math.sin(a) * .85
    if sx > 0 and y > -3 and x > -6: continue                                                     # keep the hiker's view clear
    pine((sx * 46 + x, y, (80 if sx > 0 else 79) + 12 * math.sqrt(max(0, 1 - (d / 21) ** 2)) - 1), rn.uniform(5, 9), G)
H = S.empty("head", (0, 4, 98), G)
def hd(r, loc, sc, c="#8E8478", seed=1): return S.rock(r, loc, c, seed=seed, scale=sc, rough=.05, sub=4, parent=H, solid=False)
hd(20, (0, 0, 8), (.9, .95, 1.15)); hd(13, (0, 9, -8), (1, .8, .8), seed=3); hd(4.6, (0, 20, 5), (.8, .9, 1.7), "#948A7D", 4)                                  # skull, jaw, nose
for sx in (-1, 1): hd(7.5, (sx * 7.6, 15.5, 15.5), (1.25, .6, .42), "#857B70", 5); hd(6, (sx * 10, 13, -1), (1, .7, .9), "#948A7D", 6)                    # brows, cheeks
S.box((10, 2.5, .8), (0, 19.2, -7), "#2F2723", parent=H, bevel=.3, solid=False)
for i in range(40): a = rn.uniform(-1.1, 1.1); S.cyl(1.6, 11, (12 * math.sin(a), 6 + 12 * math.cos(a), -17 - 4 * math.cos(a)), rn.choice(GREEN), r2=0, seg=7, rot=(math.pi, 0, 0), parent=H, solid=False)  # beard
S.ball(17, (0, -2, 22), "#5F7F45", scale=(1, 1, .5), parent=H, solid=False, seg=30)
for i in range(30): a, d = rn.uniform(0, TAU), 13 * math.sqrt(rn.random()); pine((d * math.cos(a), -2 + d * math.sin(a), 22 + 8 * math.sqrt(max(0, 1 - (d / 17) ** 2))), rn.uniform(5, 9), H)
eyes, lids = [], []
for sx in (-1, 1):
    eyes.append(S.ball(3.3, (sx * 7.4, 16.6, 9.6), "#FFC24A", scale=(1.1, .7, .75), parent=H, glow=2.2, solid=False, seg=24)); S.ball(1.2, (sx * 7.4, 18.3, 9.6), "#7A3413", parent=H, solid=False)
    lids.append(S.ball(3.9, (sx * 7.4, 17.3, 9.8), "#7E7468", scale=(1.15, .85, .85), parent=H, solid=False, seg=24))

# ---- the hiker: 1.8 m tall, bright jacket, so we always find them again
FEET = V((46, 1.5, 92.2)); M = Person(S, "hiker", 1.8, "#E0532F", dark="#34404E", solid=False); M.root.location = FEET
rbox(S, (.36, .24, .52), (0, -.25, .27), "#2F6F8A", parent=M.chest, solid=False)

def update(s, t):
    turn = ramp(t, 3.4, 6.6); H.rotation_euler = (.10 * turn, 0, lerp(.25, -1.0, turn))            # the head turns towards the hiker
    op = ramp(t, 5.2, 6.4)
    for l, sx in zip(lids, (-1, 1)): l.location = (sx * 7.4, 17.3 - 3 * op, 9.8 + 4.4 * op)
    M.root.rotation_euler = (0, 0, lerp(0, 1.45, ramp(t, 3.4, 4.8)))                              # the hiker turns to the giant too
    M.pose(neck=(-14 * ramp(t, 4.6, 5.8), 0, 0), shL=(6, 10 + 14 * ramp(t, 4.6, 5.6)), shR=(6, 10 + 14 * ramp(t, 4.6, 5.6)))
    return pos(t), aim(t), 0, lens(t)

pos = Track((0, FEET + V((.9, -3.4, 2.0))), (1.8, FEET + V((1.8, -4.6, 2.6))), (3.4, (70, 34, 104)), (5.4, (66, 104, 112)), (8, (48, 132, 112)))
aim = Track((0, FEET + V((0, 6, .8))), (1.6, FEET + V((0, 2.5, .9))), (2.3, FEET + V((-2, 0, .5))), (3.4, (36, 0, 95)), (5.4, (14, 4, 92)), (8, (8, 6, 94)))
lens = Track((0, 24), (3.4, 22), (8, 26))
S.bake(update, [H] + lids + M.all, smooth_cam=.35)
S.finish()
