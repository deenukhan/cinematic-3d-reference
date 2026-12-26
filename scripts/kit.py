"""Kit for 3D camera-reference videos in Blender (5.0 or newer). 16:9, 24 fps, one unbroken take.

Simple shapes, real sizes in metres, flat colours. +Y is "front", +Z is up.
A Clock turns screen time t into story time s, so slow motion hits the subject and the props together.
Every frame is baked to plain keyframes, so the saved .blend opens and plays anywhere.
Read references/kit-api.md for how to use it. By @neuraltech.ai
"""
import bpy, bmesh, math, os, random, shutil, sys, tempfile
import numpy as np
from mathutils import Vector, Matrix, Quaternion, Euler, noise as mn
from mathutils.bvhtree import BVHTree

FPS = 24
V = Vector
TAU = math.tau


# ------------------------------------------------------------------ maths
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def lerp(a, b, u): return a + (b - a) * u
def smooth(u): u = clamp(u); return u * u * (3 - 2 * u)
def smoother(u): u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10)
def ramp(x, a, b): return smooth((x - a) / (b - a)) if b != a else float(x >= a)
def pulse(x, a, b, c, d): return ramp(x, a, b) * (1 - ramp(x, c, d))
def ease_out(u): u = clamp(u); return 1 - (1 - u) ** 3
def ease_in(u): u = clamp(u); return u ** 3


class Track:
    """Smooth curve through (time, value) keys: monotone cubic for floats, so it
    never overshoots; the same per component for vectors. hold=True: slows down to a stop at the last key."""
    def __init__(self, *keys, hold=False):
        self.t = [k[0] for k in keys]; self.hold = hold
        self.vec = not isinstance(keys[0][1], (int, float))
        vals = [tuple(k[1]) if self.vec else (k[1],) for k in keys]
        self.ch = [self._fit([v[i] for v in vals]) for i in range(len(vals[0]))]

    def _fit(self, y):
        t, n = self.t, len(y)
        if n == 1: return y, [0.0]
        d = [(y[i + 1] - y[i]) / (t[i + 1] - t[i]) for i in range(n - 1)]
        m = [d[0]] + [0.0] * (n - 2) + [d[-1]]
        for i in range(1, n - 1):
            if d[i - 1] * d[i] > 0:
                h0, h1 = t[i] - t[i - 1], t[i + 1] - t[i]
                w1, w2 = 2 * h1 + h0, h1 + 2 * h0
                m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
        if self.hold: m[-1] = 0.0                                          # arrive softly and stop
        return y, m

    def _ev(self, y, m, x):
        t = self.t
        if x <= t[0]: return y[0]
        if x >= t[-1]: return y[-1]
        i = 0
        while x > t[i + 1]: i += 1
        h = t[i + 1] - t[i]; u = (x - t[i]) / h
        return ((1 + 2 * u) * (1 - u) ** 2 * y[i] + u * (1 - u) ** 2 * h * m[i]
                + u * u * (3 - 2 * u) * y[i + 1] + u * u * (u - 1) * h * m[i + 1])

    def __call__(self, x):
        r = [self._ev(y, m, x) for y, m in self.ch]
        return V(r) if self.vec else r[0]


class Path:
    """Catmull-Rom through points, walked by arc length in metres."""
    def __init__(self, pts, res=40):
        p = [V(q) for q in pts]
        p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
        self.q, self.marks = [], []
        for i in range(1, len(p) - 2):
            self.marks.append(len(self.q))
            for k in range(res):
                u = k / res
                a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
                self.q.append(0.5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u
                                     + (-a + 3 * b - 3 * c + d) * u ** 3))
        self.marks.append(len(self.q)); self.q.append(p[-2].copy())
        self.s = [0.0]
        for i in range(1, len(self.q)): self.s.append(self.s[-1] + (self.q[i] - self.q[i - 1]).length)
        self.length = self.s[-1]

    def at_point(self, i): return self.s[self.marks[i]]

    def pos(self, d):
        if d <= 0: return self.q[0] + (self.q[0] - self.q[1]).normalized() * -d
        if d >= self.length: return self.q[-1] + (self.q[-1] - self.q[-2]).normalized() * (d - self.length)
        lo, hi = 0, len(self.s) - 1
        while hi - lo > 1:
            m = (lo + hi) // 2
            if self.s[m] <= d: lo = m
            else: hi = m
        return self.q[lo].lerp(self.q[hi], (d - self.s[lo]) / max(1e-9, self.s[hi] - self.s[lo]))

    def dir(self, d, w=0.6): return (self.pos(d + w) - self.pos(d - w)).normalized()

    def yaw(self, d, w=0.6):
        v = self.dir(d, w); return math.atan2(-v.x, v.y)      # +Y is "front"

    def curv(self, d, w=3.0):
        a, b = self.dir(d - w, .5), self.dir(d + w, .5)
        return math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y) / (2 * w)


class Clock:
    """speed keys (screen second, multiplier) -> story time."""
    def __init__(self, total, *keys, sub=16):
        sp = Track(*keys) if keys else (lambda t: 1.0)
        self.total, self.sub, self.sp = total, sub, sp
        self.acc = [0.0]
        for i in range(int(total * FPS * sub) + 4 * sub):
            self.acc.append(self.acc[-1] + sp((i + .5) / (FPS * sub)) / (FPS * sub))

    def __call__(self, t):
        x = clamp(t * FPS * self.sub, 0, len(self.acc) - 1.001); i = int(x)
        return lerp(self.acc[i], self.acc[i + 1], x - i)

    def screen(self, s):
        lo, hi = 0.0, self.total
        for _ in range(40):
            m = (lo + hi) / 2
            if self(m) < s: lo = m
            else: hi = m
        return lo


def noise(x, seed=0):
    r = lambda i: random.Random(i * 7919 + seed * 104729).uniform(-1, 1)
    i = math.floor(x); return lerp(r(i), r(i + 1), smooth(x - i))


# ------------------------------------------------------------------ scene
def lin(h, a=1.0):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (a,)


class Scene:
    def __init__(self, name, total=8.0, sky="#BFD3E2", fog=(60, 400), sun=(50, 0, 35), sun_e=3.2, amb=.9,
                 lens=24, clip=(0.02, 3000), fill=()):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.name, self.total, self.sky, self.fog = name, total, sky, fog
        sc = self.sc = bpy.context.scene
        sc.name = name
        r = sc.render
        for e in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
            try: r.engine = e; break
            except TypeError: pass
        r.resolution_x, r.resolution_y, r.fps = 1920, 1080, FPS
        sc.frame_start, sc.frame_end = 1, int(round(total * FPS))
        sc.eevee.taa_render_samples = 16; sc.eevee.shadow_pool_size = '1024'; sc.eevee.shadow_resolution_scale = .5
        sc.view_settings.view_transform = 'Standard'
        for a, v in (('use_shadows', True), ('use_raytracing', False), ('use_fast_gi', True)):
            try: setattr(sc.eevee, a, v)
            except Exception: pass
        w = bpy.data.worlds.new("World"); sc.world = w; w.use_nodes = True
        bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
        out = w.node_tree.nodes.get('World Output') or w.node_tree.nodes.new('ShaderNodeOutputWorld')
        w.node_tree.links.new(bg.outputs[0], out.inputs[0])
        bg.inputs[0].default_value = lin(sky); bg.inputs[1].default_value = amb
        l = bpy.data.lights.new("Sun", 'SUN'); l.energy = sun_e; l.angle = math.radians(4)
        self.sun = self.link(bpy.data.objects.new("Sun", l))
        self.sun.rotation_euler = [math.radians(a) for a in sun]
        cd = bpy.data.cameras.new("Cam"); cd.lens = lens; cd.clip_start, cd.clip_end = clip
        self.cam = self.link(bpy.data.objects.new("Cam", cd)); sc.camera = self.cam
        self.cam.rotation_mode = 'QUATERNION'
        self._mat, self._mesh, self.solids, self.ground = {}, {}, [], set()
        for j, (rot, e, c) in enumerate(fill):                          # shadowless fill, keeps the dark side readable
            f = bpy.data.lights.new("Fill%d" % j, 'SUN'); f.energy = e; f.color = lin(c)[:3]; f.use_shadow = False
            self.link(bpy.data.objects.new("Fill%d" % j, f)).rotation_euler = [math.radians(a) for a in rot]
        self.amb = amb

    def link(self, ob): self.sc.collection.objects.link(ob); return ob

    # ---- materials: flat colour that fades into the sky with distance
    def mat(self, col, glow=0.0, alpha=1.0):
        key = (col, glow, alpha)
        if key in self._mat: return self._mat[key]
        m = bpy.data.materials.new(col + ("_glow" if glow else "")); m.use_nodes = True
        m.diffuse_color = lin(col, alpha)
        nt = m.node_tree; nt.nodes.clear(); N, L = nt.nodes.new, nt.links.new
        o = N('ShaderNodeOutputMaterial')
        if glow:
            b = N('ShaderNodeEmission'); b.inputs[0].default_value = lin(col); b.inputs[1].default_value = glow
        else:
            b = N('ShaderNodeBsdfDiffuse'); b.inputs[0].default_value = lin(col)
        e = N('ShaderNodeEmission'); e.inputs[0].default_value = lin(self.sky); e.inputs[1].default_value = self.amb
        cam = N('ShaderNodeCameraData'); mr = N('ShaderNodeMapRange')
        mr.inputs[1].default_value, mr.inputs[2].default_value = self.fog
        mr.inputs[4].default_value = .97
        L(cam.outputs['View Distance'], mr.inputs[0])
        mx = N('ShaderNodeMixShader'); L(mr.outputs[0], mx.inputs[0]); L(b.outputs[0], mx.inputs[1]); L(e.outputs[0], mx.inputs[2])
        last = mx
        if alpha < 1:
            tr = N('ShaderNodeBsdfTransparent'); m2 = N('ShaderNodeMixShader'); m2.inputs[0].default_value = alpha
            L(tr.outputs[0], m2.inputs[1]); L(mx.outputs[0], m2.inputs[2]); last = m2
            try: m.surface_render_method = 'BLENDED'
            except Exception: pass
        L(last.outputs[0], o.inputs[0])
        self._mat[key] = m; return m

    # ---- primitives (data API, cached meshes, real dimensions)
    def _add(self, key, build, col, loc, rot, parent, solid, glow, alpha, smooth_=False, name=None):
        me = self._mesh.get(key)
        if me is None:
            bm = bmesh.new(); build(bm)
            me = bpy.data.meshes.new(str(key[0])); bm.to_mesh(me); bm.free()
            me.materials.append(None)
            if smooth_: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
            self._mesh[key] = me
        ob = self.link(bpy.data.objects.new(name or key[0], me))
        ob.material_slots[0].link = 'OBJECT'; ob.material_slots[0].material = self.mat(col, glow, alpha)
        ob.parent = parent; ob.location = loc; ob.rotation_euler = rot
        if alpha < 1: ob.visible_shadow = False                            # rain, glass, wakes: their shadow is slow and ugly
        if solid: self.solids.append(ob)
        return ob

    def box(self, size, loc=(0, 0, 0), col="#999999", rot=(0, 0, 0), parent=None, bevel=None, solid=True, glow=0, alpha=1, name=None):
        sx, sy, sz = [round(x, 4) for x in size]
        bv = min(size) * .08 if bevel is None else bevel
        def b(bm):
            bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
            if bv > 0: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bv, segments=1, affect='EDGES')
        return self._add(('box', sx, sy, sz, round(bv, 5)), b, col, loc, rot, parent, solid, glow, alpha, name=name)

    def cyl(self, r, h, loc=(0, 0, 0), col="#999999", rot=(0, 0, 0), parent=None, r2=None, seg=24, solid=True, glow=0, alpha=1, name=None):
        r2 = r if r2 is None else r2
        def b(bm): bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r2, depth=h)
        return self._add(('cyl', round(r, 4), round(r2, 4), round(h, 4), seg), b, col, loc, rot, parent, solid, glow, alpha, name=name)

    def ball(self, r, loc=(0, 0, 0), col="#999999", scale=(1, 1, 1), rot=(0, 0, 0), parent=None, solid=True, glow=0, alpha=1, seg=20, name=None):
        def b(bm):
            bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r)
            bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
        return self._add(('ball', round(r, 4), tuple(scale), seg), b, col, loc, rot, parent, solid, glow, alpha, True, name=name)

    def rock(self, r, loc=(0, 0, 0), col="#8A8177", seed=0, scale=(1, 1, 1), rot=(0, 0, 0), parent=None, solid=True, rough=.28, sub=2, name=None):
        def b(bm):
            bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r); rn = random.Random(seed)
            for v in bm.verts: v.co *= 1 + rn.uniform(-rough, rough)
            bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
        return self._add(('rock', round(r, 4), seed, tuple(scale), sub, rough), b, col, loc, rot, parent, solid, 0, 1, name=name)

    def ring(self, R, r, loc=(0, 0, 0), col="#999999", rot=(0, 0, 0), parent=None, seg=48, n=10, solid=True, glow=0, name=None):
        def b(bm):
            rows = []
            for i in range(seg):
                a = TAU * i / seg
                rows.append([bm.verts.new(((R + r * math.cos(TAU * j / n)) * math.cos(a), (R + r * math.cos(TAU * j / n)) * math.sin(a), r * math.sin(TAU * j / n))) for j in range(n)])
            for i in range(seg):
                for j in range(n):
                    bm.faces.new((rows[i][j], rows[(i + 1) % seg][j], rows[(i + 1) % seg][(j + 1) % n], rows[i][(j + 1) % n]))
        return self._add(('ring', round(R, 4), round(r, 4), seg, n), b, col, loc, rot, parent, solid, glow, 1, True, name=name)

    def mesh(self, key, verts, faces, col, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, solid=True, smooth_=False, glow=0, alpha=1, name=None):
        def b(bm):
            vs = [bm.verts.new(v) for v in verts]
            for f in faces: bm.faces.new([vs[i] for i in f])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self._add((key,), b, col, loc, rot, parent, solid, glow, alpha, smooth_, name=name)

    def plate(self, key, outer, holes, h, col, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, **kw):
        """Flat plate of thickness h from an outer loop [(x, y)...] with hole loops cut out."""
        def b(bm):
            edges = []
            for lp in [outer] + list(holes):
                vs = [bm.verts.new((x, y, -h / 2)) for x, y in lp]
                edges += [bm.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
            g = bmesh.ops.triangle_fill(bm, use_beauty=True, edges=edges)
            fs = [f for f in g['geom'] if isinstance(f, bmesh.types.BMFace)]
            e = bmesh.ops.extrude_face_region(bm, geom=fs, use_keep_orig=True)
            bmesh.ops.translate(bm, vec=(0, 0, h), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self._add((key,), b, col, loc, rot, parent, kw.get('solid', True), kw.get('glow', 0), kw.get('alpha', 1), name=kw.get('name'))

    def gear(self, key, R, teeth, h, col, spokes=5, hub=.22, rim=.82, spoke=.09, **kw):
        out = []
        for i in range(teeth):
            for da, r in ((0, .93), (.22, .93), (.36, 1.04), (.64, 1.04), (.78, .93)):
                a = TAU * (i + da) / teeth; out.append((R * r * math.cos(a), R * r * math.sin(a)))
        holes = []
        for j in range(spokes):
            a0, a1 = TAU * j / spokes, TAU * (j + 1) / spokes; lp = []
            for r, rev in ((rim * R, False), (hub * R, True)):
                g = spoke * R / r; n = 10; seq = [lerp(a0 + g, a1 - g, i / n) for i in range(n + 1)]
                lp += [(r * math.cos(a), r * math.sin(a)) for a in (reversed(seq) if rev else seq)]
            holes.append(lp)
        return self.plate(key, out, holes, h, col, **kw)

    def ribbon(self, key, path, width, col, z=0.0, step=2.0, d0=0, d1=None, off=0.0, solid=False):
        """Flat road-like strip along a Path."""
        d1 = path.length if d1 is None else d1; n = max(2, int((d1 - d0) / step)); vs, fs = [], []
        for i in range(n + 1):
            d = lerp(d0, d1, i / n); p = path.pos(d); t = path.dir(d); s = V((t.y, -t.x, 0)).normalized()
            for k in (-.5, .5): q = p + s * (off + k * width); vs.append((q.x, q.y, q.z + z))
            if i: fs.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
        return self.mesh(key, vs, fs, col, solid=solid)

    def empty(self, name="e", loc=(0, 0, 0), parent=None, rot=(0, 0, 0)):
        e = self.link(bpy.data.objects.new(name, None)); e.empty_display_size = .2
        e.parent = parent; e.location = loc; e.rotation_euler = rot; return e

    # ---- camera + baking
    def bake(self, update, animated, clock=None, follow=None, smooth_cam=.30):
        """update(s, t) sets transforms and returns (cam_pos, look_at, roll, lens).
        s = story time (slowed by the Clock), t = screen time. `follow` = the object the camera travels with:
        the camera path is smoothed relative to it, so the shot stays glued to a fast subject.
        smooth_cam = strength of the smoothing in seconds (0 = off, .30 = film-like glide)."""
        clock = clock or (lambda t: t); sc = self.sc; n = sc.frame_end; self.animated = list(dict.fromkeys(animated))
        for ob in self.animated:
            if ob.name in self.ground: ob.visible_shadow = False            # moving water or terrain would redo every shadow on every frame
        P, Q, L, A = [], [], [], []
        for f in range(n):
            t = f / FPS; p, g, roll, lens = update(clock(t), t)
            q = g.copy() if isinstance(g, Quaternion) else look(p, g, roll or 0)
            if Q and Quaternion(Q[-1]).dot(q) < 0: q = -q
            if follow: bpy.context.view_layer.update(); A.append(tuple(follow.matrix_world.translation))
            else: A.append((0, 0, 0))
            P.append(tuple(p)); Q.append(tuple(q)); L.append((lens,))
        A = np.array(A); P = A + gauss(np.array(P) - A, smooth_cam); Q, L = gauss(Q, smooth_cam), gauss(L, smooth_cam)
        try: bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
        except Exception: pass
        cam, last, held = self.cam, {}, {}
        for f in range(n):
            fr = f + 1; t = f / FPS; update(clock(t), t)
            cam.location = P[f]; cam.rotation_quaternion = Quaternion(Q[f]).normalized(); cam.data.lens = L[f][0]
            cam.keyframe_insert('location', frame=fr); cam.keyframe_insert('rotation_quaternion', frame=fr); cam.data.keyframe_insert('lens', frame=fr)
            for ob in self.animated:
                r = ob.rotation_euler; o = last.get(ob.name)
                if o: ob.rotation_euler = [v - TAU * round((v - w) / TAU) for v, w in zip(r, o)]     # no 360 flips: they smear the motion blur
                last[ob.name] = tuple(ob.rotation_euler)
                for ch in ('location', 'rotation_euler', 'scale', 'hide_render'):
                    v = getattr(ob, ch); v = v if isinstance(v, bool) else tuple(v); k = (ob.name, ch); h = held.get(k)
                    if h and h[0] == v and fr < n: continue                                           # unchanged: no key needed
                    if h and h[1] < fr - 1:
                        setattr(ob, ch, h[0]); ob.keyframe_insert(ch, frame=fr - 1); setattr(ob, ch, v)
                    ob.keyframe_insert(ch, frame=fr); held[k] = (v, fr)
        self._P = P

    # ---- checks
    def check(self, subject=None, near=.15, ignore=()):
        """Problems worth fixing before a render: camera inside an object, turning too fast, subject out of frame or too small."""
        from bpy_extras.object_utils import world_to_camera_view as wcv
        ig = {o.name for o in ignore}; out, prev, trees = [], None, {}
        for f in range(1, self.sc.frame_end + 1, 2):
            self.sc.frame_set(f); c = self.cam.matrix_world.translation.copy(); best = (1e9, None)
            for ob in self.solids:
                if ob.name in ig or ob.hide_render: continue
                me = ob.data
                if me.name not in trees:
                    trees[me.name] = (BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons]), max((v.co.length for v in me.vertices), default=0))
                tr, rad = trees[me.name]; mw = ob.matrix_world; k = max(mw.to_scale())
                if k < 1e-4 or (mw.translation - c).length - rad * k > near * 3: continue
                h = tr.find_nearest(mw.inverted() @ c)
                if h[0] is not None and (mw @ h[0] - c).length < best[0]: best = ((mw @ h[0] - c).length, ob.name)
            if best[0] < near: out.append((f, 'camera is %.2f m from %s (inside or touching)' % best))
            q = self.cam.matrix_world.to_quaternion()
            if prev:
                a = math.degrees(q.rotation_difference(prev).angle); a = min(a, 360 - a) / 2
                if a > 6: out.append((f, 'camera turns %.1f degrees per frame, too fast' % a))
            prev = q
            if subject is not None:
                co = wcv(self.sc, self.cam, subject.matrix_world.translation)
                if not (0 < co.x < 1 and 0 < co.y < 1 and co.z > 0): out.append((f, 'subject is out of frame'))
        sp = np.linalg.norm(np.diff(self._P, axis=0), axis=1)
        runs = []                                                                                  # one line per problem, with its first and last second
        for f, m in out:
            key = 'turn' if m.startswith('camera turns') else m.split(' m from ')[-1]; r = next((r for r in runs if r[0] == key and f - r[2] <= 4), None)
            if r: r[2] = f
            else: runs.append([key, f, f, m])
        print('CHECK %s: %d problem(s). Camera top speed is %.1fx its average.' % (self.name, len(runs), sp.max() / max(1e-9, sp.mean())))
        for _, a, b, m in runs: print('  %.2f to %.2f s  %s' % ((a - 1) / FPS, (b - 1) / FPS, m))
        return runs

    # ---- output
    def finish(self, subject=None, near=.15, ignore=()):
        """sheet = contact sheet PNG, draft = quick small MP4, final = 1080p MP4 + .blend. Set by shot.py."""
        import time; sc, r, mode, out = self.sc, self.sc.render, MODE['mode'], MODE['out']
        os.makedirs(out, exist_ok=True); base = os.path.join(out, self.name); t0 = time.time()
        self.check(subject, near, ignore); f0, f1 = 1, sc.frame_end
        if MODE['part']:                                                    # one segment of a longer shot
            a, b = MODE['part']; f0, f1 = int(a * FPS) + 1, min(int(b * FPS), f1); base += '_%g-%gs' % (a, b)
        if mode == 'sheet':
            n, cols, w, h = MODE['frames'], 4, 480, 270; tmp = tempfile.mkdtemp(); frames = [f0 + round(i * (f1 - f0) / (n - 1)) for i in range(n)]
            r.resolution_x, r.resolution_y = w, h; sc.eevee.taa_render_samples = 4; r.image_settings.file_format = 'PNG'
            rows = -(-n // cols); big = np.ones((rows * h, cols * w, 4), np.float32)
            for i, f in enumerate(frames):
                sc.frame_set(f); r.filepath = os.path.join(tmp, '%03d.png' % i); bpy.ops.render.render(write_still=True)
                im = bpy.data.images.load(r.filepath); im.colorspace_settings.name = 'Non-Color'; px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px)
                px = px.reshape(h, w, 4); px[:2], px[-2:], px[:, :2], px[:, -2:] = 1, 1, 1, 1
                stamp(px, '%.1f' % ((f - 1) / FPS)); y = (rows - 1 - i // cols) * h; x = (i % cols) * w; big[y:y + h, x:x + w] = px
            im = bpy.data.images.new('sheet', cols * w, rows * h); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(big.ravel()); im.filepath_raw = base + '_sheet.png'; im.file_format = 'PNG'; im.save()
            shutil.rmtree(tmp, ignore_errors=True); done = base + '_sheet.png'
        else:
            final = mode == 'final'
            r.resolution_x, r.resolution_y = (1920, 1080) if final else (640, 360); sc.eevee.taa_render_samples = 8 if final else 4; r.use_persistent_data = True
            r.use_motion_blur = final; r.motion_blur_shutter = .4; sc.frame_start, sc.frame_end = f0, f1; sc.frame_set(f0)
            if final: bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(base + '.blend'))
            s = r.image_settings
            try: s.media_type = 'VIDEO'
            except Exception: pass
            s.file_format = 'FFMPEG'; s.color_mode = 'RGB'; F = r.ffmpeg
            F.format, F.codec, F.audio_codec, F.gopsize = 'MPEG4', 'H264', 'NONE', 24; F.constant_rate_factor = 'HIGH'; F.ffmpeg_preset = 'GOOD'
            done = base + ('_reference.mp4' if final else '_draft.mp4'); r.use_file_extension = False; r.filepath = done; bpy.ops.render.render(animation=True)
        print('DONE %s in %.0f s (%.1f MB)' % (os.path.abspath(done), time.time() - t0, os.path.getsize(done) / 1e6))


MODE = dict(mode='sheet', out='.', frames=16, part=None)
FONT = dict(zip('0123456789.', ('111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111', '000000000000010')))


def stamp(px, text, k=5):
    """burn the time into the top-left corner of a contact-sheet cell"""
    h = px.shape[0]; w = (4 * len(text) + 1) * k; px[h - 9 - 7 * k:h - 9, 9:9 + w] = (0, 0, 0, 1)
    for i, c in enumerate(text):
        for j, b in enumerate(FONT[c]):
            if b == '1': y = h - 9 - (j // 3 + 2) * k; x = 9 + (4 * i + 1 + j % 3) * k; px[y:y + k, x:x + k] = 1


def gauss(a, sec):
    """smooth along time; the ends are mirrored, so the first and last frame stay put"""
    a = np.asarray(a, float); s = sec * FPS; r = min(int(4 * s), len(a) - 1)
    if s <= 0 or r < 1: return a
    k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    pad = np.concatenate([2 * a[0] - a[r:0:-1], a, 2 * a[-1] - a[-2:-r - 2:-1]])
    return np.stack([np.convolve(pad[:, i], k, 'valid') for i in range(a.shape[1])], 1)


def circle(x, y, r, n=40): return [(x + r * math.cos(TAU * i / n), y + r * math.sin(TAU * i / n)) for i in range(n)]


def look(p, tgt, roll=0.0):
    q = (V(tgt) - V(p)).to_track_quat('-Z', 'Y')
    return q @ Quaternion((0, 0, 1), roll)


# ------------------------------------------------------------------ jointed figure
class Figure:
    """Blocky jointed body, height h (1.8 = person, 60 = giant). Faces +Y.
    pose() takes degrees; hips/knees/shoulders/elbows bend the natural way."""
    def __init__(self, S, name, h=1.8, col="#D9772B", limb=None, skin="#C99066", dark="#3A3A40", bulk=1.0, root=None, solid=True, head=True):
        k = h / 1.8; self.k = k; limb = limb or col; self.S = S
        E, B, C = S.empty, S.box, S.cyl
        self.root = root or E(name)
        self.hips = E(name + "_hips", (0, 0, .92 * k), self.root)
        kw = dict(solid=solid)
        B((.34 * k * bulk, .2 * k * bulk, .2 * k), (0, 0, 0), dark, parent=self.hips, **kw)
        self.chest = E(name + "_chest", (0, 0, .1 * k), self.hips)
        self.body = B((.42 * k * bulk, .25 * k * bulk, .5 * k), (0, 0, .25 * k), col, parent=self.chest, **kw)
        self.neck = E(name + "_neck", (0, 0, .52 * k), self.chest)
        if head == 'ball':
            self.head = S.ball(.15 * k, (0, .01 * k, .15 * k), skin, parent=self.neck, solid=solid, seg=28)
        elif head:
            self.head = B((.2 * k, .23 * k, .26 * k), (0, .01 * k, .17 * k), skin, parent=self.neck, bevel=.04 * k, **kw)
            B((.14 * k, .03 * k, .05 * k), (0, .125 * k, .2 * k), "#15171C", parent=self.neck, **kw)     # dark face strip = front
        self.j = {}
        for sd, sx in (('L', -1), ('R', 1)):
            sh = E(name + "_sh" + sd, (sx * (.21 * bulk + .07) * k, 0, .44 * k), self.chest)
            B((.12 * k * bulk, .13 * k * bulk, .32 * k), (0, 0, -.14 * k), limb, parent=sh, **kw)
            el = E(name + "_el" + sd, (0, 0, -.3 * k), sh)
            B((.1 * k * bulk, .11 * k * bulk, .28 * k), (0, 0, -.13 * k), limb, parent=el, **kw)
            hd = E(name + "_hd" + sd, (0, 0, -.28 * k), el)
            B((.1 * k * bulk, .12 * k * bulk, .13 * k), (0, 0, -.06 * k), skin, parent=hd, **kw)
            hp = E(name + "_hp" + sd, (sx * .1 * k * bulk, 0, -.04 * k), self.hips)
            B((.15 * k * bulk, .17 * k * bulk, .44 * k), (0, 0, -.2 * k), dark, parent=hp, **kw)
            kn = E(name + "_kn" + sd, (0, 0, -.42 * k), hp)
            B((.12 * k * bulk, .13 * k * bulk, .42 * k), (0, 0, -.2 * k), dark, parent=kn, **kw)
            ft = E(name + "_ft" + sd, (0, 0, -.42 * k), kn)
            B((.12 * k * bulk, .28 * k * bulk, .08 * k), (0, .06 * k, 0), "#22242A", parent=ft, **kw)
            self.j.update({'sh' + sd: sh, 'el' + sd: el, 'hd' + sd: hd, 'hp' + sd: hp, 'kn' + sd: kn, 'ft' + sd: ft})
        self.all = [self.root, self.hips, self.chest, self.neck] + list(self.j.values())

    def pose(self, **p):
        """shL=(fwd, out, twist) elL=bend hpL=(fwd, out) knL=bend ftL=up
        hips=(dx,dy,dz in units of height/1.8) lean=(fwd, side, twist) chest=(...) neck=(...)"""
        r = math.radians; k = self.k
        for sd, sx in (('L', -1), ('R', 1)):
            a = p.get('sh' + sd, (0, 6, 0)); a = tuple(a) + (0,) * (3 - len(a))
            self.j['sh' + sd].rotation_euler = (r(a[0]), r(-sx * a[1]), r(a[2]))
            self.j['el' + sd].rotation_euler = (r(p.get('el' + sd, 12)), 0, 0)
            self.j['hd' + sd].rotation_euler = (r(p.get('hd' + sd, 0)), 0, 0)
            a = p.get('hp' + sd, (0, 3)); a = tuple(a) + (0,) * (3 - len(a))
            self.j['hp' + sd].rotation_euler = (r(a[0]), r(-sx * a[1]), r(a[2]))
            self.j['kn' + sd].rotation_euler = (r(-p.get('kn' + sd, 4)), 0, 0)
            self.j['ft' + sd].rotation_euler = (r(p.get('ft' + sd, 0)), 0, 0)
        d = p.get('hips', (0, 0, 0)); self.hips.location = (d[0] * k, d[1] * k, (.92 + d[2]) * k)
        a = p.get('lean', (0, 0, 0)); self.hips.rotation_euler = (r(-a[0]), r(a[1]), r(a[2]))
        a = p.get('chest', (0, 0, 0)); self.chest.rotation_euler = (r(-a[0]), r(a[1]), r(a[2]))
        a = p.get('neck', (0, 0, 0)); self.neck.rotation_euler = (r(-a[0]), r(a[1]), r(a[2]))

    def leg(self, sd, y, z, hipz):
        """Two-bone IK. Ankle target y (forward) and z (height) from the root, in metres;
        hipz = hip pivot height. Returns pose keys."""
        a = .42 * self.k; dy, dz = y, z - hipz; d = clamp(math.hypot(dy, dz), .05 * a, 2 * a * .9995)
        kn = math.pi - math.acos(clamp((2 * a * a - d * d) / (2 * a * a), -1, 1)); base = math.atan2(dy, -dz)
        h = math.degrees(base + kn / 2); k = math.degrees(kn)
        return {'hp' + sd: (h, 2), 'kn' + sd: k, 'ft' + sd: k - h}

    def reach(self, sd, T, elbow=(0, -.5, -1)):
        """Put the palm on world point T (two-bone arm IK). Call after pose() and placing the root."""
        bpy.context.view_layer.update()
        k = self.k; a, b = .3 * k, .34 * k; sh = self.j['sh' + sd]
        v = self.chest.matrix_world.inverted() @ V(T) - V(sh.location); d = clamp(v.length, .1 * k, (a + b) * .999); v.normalize()
        be = math.pi - math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1)); g = math.atan2(b * math.sin(be), a + b * math.cos(be))
        X = v.cross(-V(elbow)).normalized(); Z = -v; Y = Z.cross(X)
        sh.rotation_euler = (Matrix((X, Y, Z)).transposed() @ Matrix.Rotation(-g, 3, 'X')).to_euler()
        self.j['el' + sd].rotation_euler = (be, 0, 0); self.j['hd' + sd].rotation_euler = (0, 0, 0)

    def run(self, ph, amp=1.0, lean=14, **extra):
        """Run cycle, ph in cycles."""
        s = math.sin(TAU * ph); c = math.cos(TAU * ph)
        p = dict(hpL=(10 + 46 * s * amp, 2), hpR=(10 - 46 * s * amp, 2),
                 knL=20 + 62 * amp * clamp(.5 + .5 * math.cos(TAU * ph + .5)), knR=20 + 62 * amp * clamp(.5 - .5 * math.cos(TAU * ph + .5)),
                 shL=(-44 * s * amp, 8), shR=(44 * s * amp, 8), elL=85, elR=85,
                 hips=(0, 0, -.06 + .05 * abs(c) * amp), lean=(lean, 0, 7 * s), chest=(0, 0, -14 * s))
        p.update(extra); self.pose(**p)


def blend(a, b, u):
    """Blend two pose dicts."""
    D = dict(shL=(0, 6, 0), shR=(0, 6, 0), elL=12, elR=12, hpL=(0, 3), hpR=(0, 3), knL=4, knR=4, ftL=0, ftR=0, hdL=0, hdR=0,
             hips=(0, 0, 0), lean=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0)); o = {}
    for k, d in D.items():
        x, y = a.get(k, d), b.get(k, d)
        if isinstance(d, tuple):
            n = max(len(x), len(y)); x = tuple(x) + (0,) * (n - len(x)); y = tuple(y) + (0,) * (n - len(y))
            o[k] = tuple(lerp(i, j, u) for i, j in zip(x, y))
        else: o[k] = lerp(x, y, u)
    return o


def poses(keys, s):
    """keys: [(time, pose dict)], smooth-stepped."""
    if s <= keys[0][0]: return blend(keys[0][1], keys[0][1], 0)
    for (a, p), (b, q) in zip(keys, keys[1:]):
        if s <= b: return blend(p, q, smooth((s - a) / (b - a)))
    return blend(keys[-1][1], keys[-1][1], 0)


# ------------------------------------------------------------------ car (front = +Y)
class Car:
    def __init__(self, S, name, col="#F26A1B", roof=None, L=4.4, W=1.95, H=1.3, wheel=.36, suv=False, solid=True, open_cabin=False):
        self.S, self.wr = S, wheel; E, B = S.empty, S.box; kw = dict(solid=solid)
        self.root = E(name); self.body = E(name + "_body", (0, 0, 0), self.root); b = self.body
        roof = roof or col; gl = "#26323E"
        low = .62 if not suv else .8; bz = wheel * .75
        B((W, L, low * .62), (0, 0, bz + low * .31), col, parent=b, bevel=.1, **kw)
        B((W * .96, L * .34, low * .16), (0, L * .31, bz + low * .66), col, parent=b, bevel=.05, **kw)
        cz = bz + low * .62; ch = H - low * .62 - bz + .1; cl = L * (.46 if not suv else .62); cy = -L * (.06 if not suv else .12)
        self.cab = (cy, cz, ch, cl)
        if open_cabin:
            for sx in (-1, 1):                                   # pillars only, so a camera can pass through
                for sy, rx in ((-1, .55), (1, -.6)):
                    B((.07, .07, ch * 1.15), (sx * W * .42, cy + sy * cl * .46, cz + ch * .48), roof, rot=(-rx, 0, 0), parent=b, **kw)
            B((W * .84, cl * .56, .06), (0, cy, cz + ch), roof, parent=b, **kw)
            for sx in (-.4, .4): B((.5, .16, .62), (sx, cy - .18, cz + .12), "#3A3F47", parent=b, **kw)
            B((W * .86, .3, .16), (0, cy + cl * .42, cz + .05), "#2B2F36", parent=b, **kw)
            S.ring(.17, .022, (-.4, cy + cl * .27, cz + .2), "#15171C", rot=(math.radians(70), 0, 0), parent=b, **kw)
        else:
            w2, t = W * .46, .8 if not suv else .9
            f0, f1 = cy + cl / 2, cy + cl / 2 * (.45 if not suv else .72); r0, r1 = cy - cl / 2, cy - cl / 2 * (.62 if not suv else .9)
            vs = [(-w2, r0, cz), (w2, r0, cz), (w2, f0, cz), (-w2, f0, cz), (-w2 * t, r1, cz + ch), (w2 * t, r1, cz + ch), (w2 * t, f1, cz + ch), (-w2 * t, f1, cz + ch)]
            S.mesh('cab%s%s' % (name, suv), vs, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (0, 3, 2, 1)], gl, parent=b, **kw)
            B((w2 * t * 2.02, (f1 - r1) * 1.02, .06), (0, (f1 + r1) / 2, cz + ch), roof, parent=b, **kw)
        B((W * .5, .05, .16), (0, L / 2 + .01, bz + low * .3), "#1C1F25", parent=b, **kw)
        B((W * .98, .16, .12), (0, L / 2 - .02, bz + .03), "#2A2E35", parent=b, **kw); B((W * .98, .16, .12), (0, -L / 2 + .02, bz + .03), "#2A2E35", parent=b, **kw)
        if open_cabin:
            for sy, tp in ((1, .4), (-1, .4)):
                y0_, y1_ = cy + sy * cl * .62, cy + sy * cl * .3; w = W * .4
                S.mesh('glass%s%d' % (name, sy), [(-w, y0_, cz), (w, y0_, cz), (w * .95, y1_, cz + ch), (-w * .95, y1_, cz + ch)], [(0, 1, 2, 3)], "#5C7C94", parent=b, solid=False, alpha=.28)
        for sx in (-1, 1):
            B((.42, .06, .13), (sx * W * .33, L / 2, bz + low * .42), "#FFF6D8", parent=b, glow=1.3, **kw)          # white = front
            B((.42, .06, .12), (sx * W * .33, -L / 2, bz + low * .44), "#E0202A", parent=b, glow=1.1, **kw)        # red = back
        self.steer, self.spin = [], []
        for sx in (-1, 1):
            for sy in (-1, 1):
                st = E(name + "_st", (sx * W * .46, sy * L * .31, wheel), self.root)
                sp = E(name + "_sp", (0, 0, 0), st); self.spin.append(sp)
                if sy > 0: self.steer.append(st)
                S.cyl(wheel, .26, (0, 0, 0), "#1B1C20", rot=(0, math.pi / 2, 0), parent=sp, **kw)
                S.cyl(wheel * .58, .28, (0, 0, 0), "#B9BEC6", rot=(0, math.pi / 2, 0), parent=sp, seg=6, **kw)
        self.all = [self.root, self.body] + self.steer + self.spin

    def set(self, pos, yaw, dist=0, steer=0, roll=0, pitch=0, rootrot=(0, 0)):
        self.root.location = pos; self.root.rotation_euler = (rootrot[0], rootrot[1], yaw)
        self.body.rotation_euler = (pitch, roll, 0)
        for w in self.steer: w.rotation_euler = (0, 0, steer)
        for w in self.spin: w.rotation_euler = (-(dist / self.wr) % TAU, 0, 0)


# ------------------------------------------------------------------ camera moves: all return a position for screen time t
def orbit(t, t0, t1, centre, r, a0, a1, h):
    """circle round a point. Angles in degrees: 0 = in front (+Y), 90 = right (+X), 180 = behind. r and h can be (start, end)."""
    u = smooth((t - t0) / (t1 - t0)); R = lerp(*r, u) if isinstance(r, tuple) else r; H = lerp(*h, u) if isinstance(h, tuple) else h
    a = math.radians(lerp(a0, a1, u)); return V(centre) + V((R * math.sin(a), R * math.cos(a), H))


def mix(a, b, u): return V(a).lerp(V(b), clamp(u))


def beside(ob_pos, yaw, right=0.0, ahead=0.0, up=0.0):
    """point next to a moving subject, in its own directions (metres)"""
    f = V((-math.sin(yaw), math.cos(yaw), 0)); return V(ob_pos) + V((f.y, -f.x, 0)) * right + f * ahead + V((0, 0, up))


# ------------------------------------------------------------------ people, round bodies, terrain
def rbox(S, size, loc=(0, 0, 0), col="#999999", rot=(0, 0, 0), parent=None, k=.36, **kw):
    """box with soft, rounded edges"""
    sx, sy, sz = [round(x, 4) for x in size]
    def b(bm):
        bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(size) * k, segments=3, affect='EDGES', profile=.6)
    return S._add(('rbox', sx, sy, sz, k), b, col, loc, rot, parent, kw.get('solid', True), kw.get('glow', 0), kw.get('alpha', 1), True)


class _Soft:
    def __init__(self, S): self.S = S
    def __getattr__(self, n): return getattr(self.S, n)
    def box(self, size, loc=(0, 0, 0), col="#999999", rot=(0, 0, 0), parent=None, bevel=None, solid=True, glow=0, alpha=1, name=None):
        if col == "#15171C" and size[1] < size[0] * .3:                     # face strip -> eyes and nose
            w = size[0]
            for q in (-1, 1): self.S.ball(w * .1, (q * w * .3, loc[1] - w * .04, loc[2]), "#1A1310", parent=parent, solid=False, seg=10)
            return self.S.ball(w * .12, (0, loc[1], loc[2] - w * .3), "#8F6140", parent=parent, solid=False, seg=10)
        return rbox(self.S, tuple(v * 1.08 for v in size), loc, col, rot, parent, solid=solid, glow=glow, alpha=alpha)


def Person(S, name, h=1.8, col="#D9772B", hair="#1B1714", child=False, **kw):
    """jointed person with rounded limbs and hair. child=True: bigger head, for heights of about .9 to 1.4"""
    f = Figure(_Soft(S), name, h, col, **kw); k = f.k
    if child: f.neck.scale = (1.5, 1.5, 1.5)
    if hair:
        S.ball(.135 * k, (0, -.02 * k, .22 * k), hair, parent=f.neck, scale=(.95, 1.02, .95), solid=False)
        rbox(S, (.36 * k, .22 * k, .16 * k), (0, 0, .43 * k), col, parent=f.chest, solid=False)          # shoulders
    return f


def loft(S, key, prof, y0, y1, n, col, parent=None, off=0.0, m=20, sx=1.0, sz=1.0, zc=lambda y: 0.0, solid=False, smooth_=True, glow=0):
    """round body along +Y; prof(y) = radius"""
    vs, f = [], []
    for i in range(n + 1):
        y = lerp(y0, y1, i / n); r = max(.001, prof(y))
        for j in range(m): a = TAU * j / m; vs.append((sx * r * math.cos(a), y - off, zc(y) + sz * r * math.sin(a)))
    for i in range(n):
        for j in range(m): f.append((i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j))
    f += [tuple(range(m)), tuple(reversed(range(n * m, n * m + m)))]
    return S.mesh(key, vs, f, col, parent=parent, solid=solid, smooth_=smooth_, glow=glow)


def lathe(S, key, pts, col, loc=(0, 0, 0), parent=None, m=32, solid=True, **kw):
    """turned shape from (radius, height) points"""
    vs, f = [], []
    for r, z in pts:
        for j in range(m): a = TAU * j / m; vs.append((max(.001, r) * math.cos(a), max(.001, r) * math.sin(a), z))
    for i in range(len(pts) - 1):
        for j in range(m): f.append((i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j))
    f += [tuple(range(m)), tuple(reversed(range((len(pts) - 1) * m, len(pts) * m)))]
    return S.mesh(key, vs, f, col, loc=loc, parent=parent, solid=solid, smooth_=kw.pop('smooth_', True), **kw)


def field(S, key, size, n, h, col, centre=(0, 0), smooth_=True):
    """ground from a height function h(x, y)"""
    nx, ny = (n, n) if isinstance(n, int) else n; wx, wy = (size, size) if not isinstance(size, tuple) else size
    vs, fs = [], []
    for i in range(nx + 1):
        for j in range(ny + 1):
            x, y = centre[0] + (i / nx - .5) * wx, centre[1] + (j / ny - .5) * wy; vs.append((x, y, h(x, y)))
    for i in range(nx):
        for j in range(ny): a = i * (ny + 1) + j; fs.append((a, a + ny + 1, a + ny + 2, a + 1))
    ob = S.mesh(key, vs, fs, col, solid=False, smooth_=smooth_); S.ground.add(ob.name); return ob


def onpath(path, d, off, w=4.0):
    """point at (right, ahead, up) metres from the spot d along a path"""
    p = path.pos(d + off[1]); f = path.dir(d + off[1], w); r = V((f.y, -f.x, 0)).normalized()
    return p + r * off[0] + V((0, 0, off[2]))


def n3(x, y, s, o=0.0): return mn.noise((x / s + o, y / s - o, o * 1.7))


def aimrot(v, up=(0, 0, 1)):
    """euler that points +Y along v"""
    return V(v).to_track_quat('Y', 'Z').to_euler()


def rain(S, eye, n=4000, fall=8.5, total=8, dry=None, col="#E8F1F5", seed=1):
    """One mesh of streaks. eye(t) = your camera position, so the rain is always around the lens.
    Bake the returned object and move it in update(): R.location = (0, 0, -fall * s). dry(p) -> True keeps a place dry."""
    rn = random.Random(seed); vs, fs = [], []
    for _ in range(n):
        ti = rn.uniform(-.2, total + .2); a = rn.uniform(0, TAU); d = rn.uniform(.9, 26)
        p = V(eye(clamp(ti, 0, total))) + V((d * math.cos(a), d * math.sin(a), rn.uniform(-.6, .6) * d))
        if dry and dry(p): continue
        p.z += fall * ti; w = .0022 * (1 + d * .28); h = .16 + .012 * d; k = len(vs)
        u = V((-math.sin(a), math.cos(a), 0)) * w; vs += [p - u, p + u, p + u + V((0, 0, h)), p - u + V((0, 0, h))]; fs.append((k, k + 1, k + 2, k + 3))
    return S.mesh('rain%d' % seed, vs, fs, col, solid=False, alpha=.55)


def city(S, x=(-230, 230), y=(-60, 480), street=12, h=(10, 26), towers=110, centre=(40, 280), skip=None, z=0.0, seed=1,
         colors=("#B9846A", "#C9A583", "#8A6F78", "#A7938A", "#7C8794", "#B56F58", "#D0B79A"), lit=.33):
    """City blocks on a grid with a straight main street along Y at x = 0. h = normal house heights, towers = extra height
    around centre. skip(x, y) -> True leaves a hole (square, river, park). Houses next to the street are solid."""
    rn = random.Random(seed); bags = {True: ([], []), False: ([], [])}; depth = 12.0; gap = 9.0
    def win(on, o, u, v): vs, fs = bags[on]; k = len(vs); vs += [o, o + u, o + u + v, o + v]; fs.append((k, k + 1, k + 2, k + 3))
    for side in (-1, 1):
        rx, row = street / 2 + depth / 2, 0
        while rx < max(abs(x[0]), abs(x[1])):
            cx = side * rx
            if x[0] <= cx <= x[1]:
                yy, run = float(y[0]), 0
                while yy < y[1]:
                    w = rn.uniform(9, 14); cy = yy + w / 2
                    if not (skip and skip(cx, cy)):
                        c = math.exp(-((cx - centre[0]) / 95) ** 2 - ((cy - centre[1]) / 100) ** 2); H = rn.uniform(*h) + towers * c * rn.uniform(.3, 1)
                        near = row == 0; S.box((depth - .4, w - .3, H), (cx, cy, z + H / 2), rn.choice(colors), bevel=.12, solid=near)
                        if near or H > 45: S.box((depth * .4, w * .4, 2.6), (cx, cy, z + H + 1.2), "#6E6A70", bevel=.1, solid=False)
                        fl, st = (3.3, 2.6) if near else (5.0, 4.5)
                        for o, u, L in ((V((cx - depth / 2 + .2, yy + .1, z)), V((1, 0, 0)), depth - .4), (V((cx - side * (depth / 2 - .15), yy + .15, z)), V((0, 1, 0)), w - .3)):
                            m = int((L - .8) / st); e = (L - m * st) / 2
                            for f in range(int((H - 2) / fl)):
                                for i in range(m):
                                    on = rn.random() < lit
                                    if on or near: win(on, o + u * (e + i * st + st * .22) + V((0, 0, f * fl + 1)), u * st * .56, V((0, 0, fl * .5)))
                    yy += w; run += 1
                    if run % 3 == 0: yy += gap                                # cross street
            row += 1; rx += depth if row % 2 else depth + gap
    S.mesh('win_lit%d' % seed, *bags[True], "#FFCE7A", solid=False, glow=1.15); S.mesh('win_dark%d' % seed, *bags[False], "#3D4853", solid=False)


class Animal:
    """Four-legged animal, front = +Y. h = shoulder height in metres: dog .55, horse 1.6, elephant 3.
    neck = how high the head sits, snout / ears / tail / leg = proportions. Move .root, animate with run() or stand(), bake .all"""
    def __init__(self, S, name, h=.55, col="#C9803F", belly=None, dark="#2A211B", neck=1.0, snout=1.0, ears=1.0, tail=1.0, bulk=1.0, leg=1.0):
        k = self.k = h / .55; E = S.empty; belly = belly or col; kw = dict(solid=False); self.lg = .36 * k * leg
        self.root = E(name); self.body = E(name + "_body", (0, 0, self.lg + .07 * k), self.root); b = self.body; w = .2 * k * bulk
        self.mesh = rbox(S, (w, .62 * k, .24 * k * bulk), (0, 0, .04 * k), col, parent=b, k=.4, **kw); rbox(S, (w * 1.12, .24 * k, .28 * k * bulk), (0, .2 * k, .04 * k), belly, parent=b, k=.4, **kw)
        self.neck = E(name + "_neck", (0, .28 * k, .1 * k), b); n = .2 * k * neck; a = math.atan2(.13 * k, n)
        S.cyl(.075 * k * bulk, math.hypot(n, .13 * k) * 1.25, (0, .065 * k, n * .5), col, rot=(-a, 0, 0), parent=self.neck, seg=14, **kw)
        self.head = E(name + "_head", (0, .13 * k, n), self.neck); H = self.head
        rbox(S, (.15 * k, .18 * k, .15 * k), (0, .03 * k, .02 * k), col, parent=H, k=.36, **kw); rbox(S, (.08 * k, .14 * k * snout, .075 * k), (0, .11 * k + .07 * k * snout, -.015 * k), belly, parent=H, k=.36, **kw)
        S.ball(.02 * k, (0, .115 * k + .14 * k * snout, .01 * k), dark, parent=H, **kw)
        for sx in (-1, 1):
            S.ball(.014 * k, (sx * .055 * k, .118 * k, .045 * k), dark, parent=H, **kw); rbox(S, (.03 * k, .06 * k, .11 * k * ears), (sx * .062 * k, -.02 * k, .1 * k + .03 * k * ears), col, parent=H, k=.4, **kw)
        self.tail = E(name + "_tail", (0, -.3 * k, .12 * k), b); S.cyl(.022 * k, .3 * k * tail, (0, -.1 * k * tail, .1 * k * tail), col, rot=(math.radians(45), 0, 0), r2=.012 * k, parent=self.tail, seg=8, **kw)
        self.legs = []
        for front in (1, 0):
            for sx in (-1, 1):
                hp = E(name + "_hip", (sx * w * .36, (.22 if front else -.23) * k, 0), b); kn = E(name + "_knee", (0, 0, -self.lg * .5), hp); L = self.lg * .5
                S.cyl(.045 * k, L * 1.25, (0, 0, -L * .45), col, parent=hp, seg=10, **kw); S.cyl(.032 * k, L * 1.05, (0, 0, -L * .42), belly, parent=kn, seg=10, **kw); rbox(S, (.065 * k, .09 * k, .045 * k), (0, .015 * k, -L * .97), belly, parent=kn, k=.36, **kw)
                self.legs.append((hp, kn, front, sx))
        self.all = [self.root, self.body, self.neck, self.head, self.tail] + [x for q in self.legs for x in q[:2]]

    def run(self, ph, amp=1.0):
        """gallop, ph in cycles: distance / (2.6 * h). amp=.4 and distance / (1.6 * h) = trot"""
        for hp, kn, front, sx in self.legs:
            a = TAU * (ph + (0 if front else .45) + (.06 if sx > 0 else 0)); s, c = math.sin(a), math.cos(a)
            hp.rotation_euler = (amp * (.85 * s + (.1 if front else -.1)), 0, 0); kn.rotation_euler = ((-1 if front else 1) * amp * (.25 + .6 * max(0, c)), 0, 0)
        a = TAU * ph; self.body.location.z = self.lg + .07 * self.k + .05 * self.k * amp * math.sin(a + 1); self.body.rotation_euler = (.10 * amp * math.sin(a), 0, 0)
        self.neck.rotation_euler = (-.12 * amp * math.sin(a) - .25 * amp, 0, 0); self.tail.rotation_euler = (-.5 * amp, 0, .3 * math.sin(a))

    def stand(self, t=0, wag=0.0, down=0.0):
        """still. wag = tail speed, down = 0..1 head towards the ground"""
        for hp, kn, _, _ in self.legs: hp.rotation_euler = kn.rotation_euler = (0, 0, 0)
        self.body.location.z = self.lg + .07 * self.k; self.body.rotation_euler = (0, 0, 0); self.neck.rotation_euler = (-1.3 * down, 0, 0); self.tail.rotation_euler = (0, 0, .5 * math.sin(t * wag) if wag else 0)
