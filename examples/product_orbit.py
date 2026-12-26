"""EXAMPLE 3: PRODUCT. A perfume bottle comes apart in the air, the camera flies through it, it locks together again.
Copy this for: any product. Change the shapes and colours, keep the timing.
0-2 s   macro glide up the glass
2-3.5 s the parts float apart
3.5-5.5 s SLOW MOTION orbit between the floating parts
5.5-8 s everything snaps together, camera lands on the front"""
from kit import *
S = Scene("product_orbit", total=8, sky="#EADFD6", fog=(8, 40), sun=(48, 0, 35), lens=35, clip=(.005, 200), fill=[((60, 0, 215), .9, "#FFE9D2")])
rn = random.Random(8); C = Clock(8, (0, 1), (3, 1), (3.7, .45), (5.1, .45), (5.8, 1), (8, 1))
S.box((60, 60, .2), (0, 0, -.1), "#E3D3C6", bevel=0, solid=False); S.cyl(1.5, .16, (0, 0, .08), "#F6EEE7", seg=72, solid=False); S.cyl(1.25, .05, (0, 0, .185), "#C98F5A", seg=72, solid=False)

# ---- product parts (1 unit = 10 cm, so small details are easy to place). Each part has its own empty, so it can fly
Z0 = .21; part = {}
def P(name, home, away, spin=0): e = S.empty(name, home); part[name] = (e, V(home), V(away), spin); return e
b = P("base", (0, 0, Z0), (0, 0, Z0)); rbox(S, (1.1, .62, .2), (0, 0, .1), "#C9814A", parent=b, k=.2, solid=False)
g = P("glass", (0, 0, Z0 + .2), (0, 0, Z0 + .62), .5); rbox(S, (1.1, .62, 1.25), (0, 0, .625), "#E7A86B", parent=g, k=.16, alpha=.45, solid=False)
j = P("juice", (0, 0, Z0 + .26), (0, 0, Z0 + .82), -.4); rbox(S, (.94, .46, .95), (0, 0, .48), "#E0762E", parent=j, k=.16, solid=False)
l = P("label", (0, .335, Z0 + .8), (0, .95, Z0 + 1.3), 0); rbox(S, (.6, .03, .42), (0, 0, 0), "#FBF4EA", parent=l, k=.3, solid=False); S.box((.34, .02, .05), (0, .02, .05), "#C9814A", parent=l, solid=False, bevel=0)
n = P("neck", (0, 0, Z0 + 1.45), (0, 0, Z0 + 2.35), 1.6); S.cyl(.17, .2, (0, 0, .1), "#D9A25F", parent=n, seg=40, solid=False); S.cyl(.11, .16, (0, 0, .27), "#F4E3C8", parent=n, seg=40, solid=False)
c = P("cap", (0, 0, Z0 + 1.62), (0, 0, Z0 + 3.0), -1.2); rbox(S, (.46, .46, .5), (0, 0, .27), "#3B2A22", parent=c, k=.14, solid=False); rbox(S, (.48, .48, .06), (0, 0, .05), "#D9A25F", parent=c, k=.3, solid=False)
drops = [(S.ball(rn.uniform(.018, .05), (0, 0, 0), "#E0762E", solid=False, seg=14), rn.uniform(0, TAU), rn.uniform(.8, 1.7), rn.uniform(.5, 3.2), rn.uniform(-.6, .6)) for _ in range(70)]
petals = [(S.mesh('petal', [(0, -.09, 0), (.06, 0, .02), (0, .1, .03), (-.06, 0, .02)], [(0, 1, 2, 3)], rn.choice(["#F2B8B0", "#F7D3C6", "#E58F86"]), solid=False), rn.uniform(0, TAU), rn.uniform(1.4, 3.0), rn.uniform(.4, 3.6)) for _ in range(60)]
OUT, BACK = 1.9, C(5.6)                                                                             # story seconds: parts leave, parts come home

def update(s, t):
    u = smoother((s - OUT) / 1.4) * (1 - smoother((s - BACK) / 1.1))
    for e, home, away, spin in part.values(): e.location = home.lerp(away, u) + V((0, 0, .03 * u * math.sin(s * 2 + away.z))); e.rotation_euler = (0, 0, spin * u * 1.2)
    for ob, a, r, z, w in drops: ob.location = (u * r * math.cos(a + w * s * .5), u * r * math.sin(a + w * s * .5), Z0 + .8 + (z - .6) * u); ob.scale = (max(.001, u),) * 3
    for ob, a, r, z in petals: ob.location = (r * math.cos(a + .22 * s), r * math.sin(a + .22 * s), .3 + (z + 4 - .22 * s) % 3.8); ob.rotation_euler = (s + a, s * .7, a)
    p = orbit(t, 0, 8, (0, 0, 0), 1, -62, 360, 0); r = radius(t)                                   # one slow turn, 62 degrees left of the front to dead front
    return V((p.x * r, p.y * r, height(t))), (0, 0, aim_z(t)), 0, lens(t)

radius = Track((0, 1.9), (1.8, 2.6), (3.4, 5.6), (5.2, 5.2), (6.6, 5.4), (8, 5.0)); height = Track((0, .45), (1.8, 1.35), (3.4, 2.3), (5.2, 1.9), (6.6, 1.5), (8, 1.3))
aim_z = Track((0, .7), (1.8, 1.3), (3.4, 1.95), (5.2, 1.9), (6.6, 1.3), (8, 1.25)); lens = Track((0, 40), (3.4, 30), (5.2, 32), (8, 42))
S.bake(update, [v[0] for v in part.values()] + [d[0] for d in drops] + [q[0] for q in petals], C, smooth_cam=.35)
S.finish()
