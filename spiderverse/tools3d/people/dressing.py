"""Puts one person together: body, face, hair, clothes and shoes as parts that export.py can write."""
import math
from pathlib import Path

import bpy
import numpy as np

import cloth
import export
import hair
import human

MODELS = Path(__file__).resolve().parents[2] / 'assets/models'
MIRROR = np.array([-1, 1, 1])


def rgb(text):
    return np.array([int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)])


class Person:
    def __init__(self, spec):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.spec = spec
        self.sole = 0.0      # how far wheels or heels reach below the shoe
        self.points = human.build(spec['sliders'], **spec['shape'])
        self.at = human.joints(self.points)
        self.groups = human.base()[2]
        self.weights, self.names = human.bone_weights()
        self.arm = self.share('upperarm', 'lowerarm', 'wrist', 'finger', 'meta')
        self.body = cloth.make('body', self.points, self.faces('body'), self.weights, self.names)
        self.face = cloth.tree(self.body)
        self.hip, self.neck, self.eye = self.joint('upperleg01.L')[1], self.joint('neck01')[1], self.joint('eye.L')
        self.wrist, self.elbow = self.joint('wrist.L'), self.joint('lowerarm01.L')
        self.parts = []
        self.stubble = []
        self.solid = [self.body]

    def joint(self, name):
        return self.at[f'{name}____head']

    def faces(self, *groups):
        return [corners for group in groups for corners, _ in self.groups[group]]

    def share(self, *starts):
        return self.weights[:, [i for i, n in enumerate(self.names) if n.startswith(starts)]].sum(axis=1)

    def add(self, name, item, colour, made, number, bind, **look):
        """bind: 'groups' (its own vertex groups), a joint's name, or the item whose nearest points it follows."""
        self.parts.append({'name': name, 'item': item, 'colour': colour, 'bind': bind, 'look': {'made': made, 'id': number, **look}})
        return item

    # ---- clothes
    def wear(self, item, held, **how):
        cloth.wear(item, self.body, held, **how)
        item.modifiers.new('solid', 'COLLISION')
        item.collision.thickness_outer = 0.004
        self.solid.append(item)

    def hem(self, item, width=0.028, out=0.004, thick=0.004):
        for modifier in list(item.modifiers):
            item.modifiers.remove(modifier)
        cloth.finer(item)
        cloth.band(item, cloth.rim_distance(item), width, out)
        cloth.turn_in(item, thick + out)

    def trousers(self, top=0.09, bottom=0.075, loose=0.024, grow=0.085, bend=0.3):
        waist = self.hip + top
        item = cloth.shell('trousers', self.points, lambda c, f: c[1] < waist + 0.05 and self.arm[f].mean() < 0.4,
                           lambda a: 0.006 + loose * human.smooth(self.hip - 0.02, 0.35, a[:, 1]),
                           [([0, waist, 0], [0, 1, 0]), ([0.2, bottom, 0], [0, -1, 0]), ([-0.2, bottom, 0], [0, -1, 0])])
        at = cloth.places(item)
        held = np.maximum(1 - human.smooth(0.01, 0.05, waist - at[:, 1]), 0.9 * (1 - human.smooth(0.005, 0.03, at[:, 1] - bottom)))
        self.wear(item, held, grow=grow, bend=bend)
        return item

    def jacket(self, hem=-0.055, loose=0.018, full=0.026, sleeve=0.016, grow=0.10, bend=0.12, cuff=0.015, hold=0.75, open_=0.0):
        low, wrist, elbow = self.hip + hem, self.wrist, self.elbow
        along = (wrist - elbow) / np.linalg.norm(wrist - elbow)
        smooth = human.smooth

        def width(a):
            x = np.abs(a[:, 0])
            t = np.clip((x - 0.18) / (abs(wrist[0]) - 0.18), 0, 1)
            return loose + sleeve * smooth(0.15, 0.6, t) * (1 - smooth(0.88, 1, t)) + full * smooth(self.neck - 0.12, self.hip + 0.10, a[:, 1]) * (x < 0.25)
        item = cloth.shell('jacket', self.points, lambda c, f: (c[1] > low - 0.06 or self.arm[f].mean() > 0.5), width,
                           [([0, low, 0], [0, -1, 0])] + [(wrist * side - along * side * cuff, along * side) for side in (np.ones(3), MIRROR)], open_=open_)
        at, rim = cloth.places(item), cloth.rim_distance(item)
        collar = (at[:, 1] > self.neck - 0.1) & (np.abs(at[:, 0]) < 0.12)
        held = np.where(collar, 1 - smooth(0.01, 0.05, rim), np.where(np.abs(at[:, 0]) > 0.4, 1 - smooth(0.012, 0.04, rim), hold * (1 - smooth(0, 0.035, rim))))
        self.wear(item, held, grow=grow, bend=bend)
        return item

    def skirt(self, top, bottom, loose=0.015, flare=0.05, grow=0.04, bend=0.15):
        """The lower half of a coat: one tube round both legs."""
        waist, low = self.hip + top, bottom
        item = cloth.shell('skirt', self.points, lambda c, f: low - 0.06 < c[1] < waist + 0.06, lambda a: loose + flare * human.smooth(waist, low, a[:, 1]),
                           [([0, waist, 0], [0, 1, 0]), ([0, low, 0], [0, -1, 0])], group='helper-skirt')
        at = cloth.places(item)
        self.wear(item, 1 - human.smooth(0.01, 0.05, waist - at[:, 1]), grow=grow, bend=bend)
        return item

    def tuck(self, item, hem):
        """Leaves out what hides under a coat that ends at height `hem`, so that a bent leg cannot come through it."""
        at, faces = cloth.places(item), [list(f.vertices) for f in item.data.polygons]
        cloth.keep_faces(item, [at[f][:, 1].min() < hem + 0.05 for f in faces])

    def cape(self, low=0.30, loose=0.045, grow=0.05, bend=0.2):
        """A short cape over shoulders and upper arms."""
        hem, elbow, shoulder = self.neck - low, self.elbow, self.joint('upperarm01.L')
        along = (elbow - shoulder) / np.linalg.norm(elbow - shoulder)
        end = shoulder + along * low * 0.75
        item = cloth.shell('cape', self.points, lambda c, f: c[1] > hem - 0.06 and abs(c[0]) < elbow[0], lambda a: loose * (0.35 + 0.65 * human.smooth(self.neck, self.neck - 0.15, a[:, 1])),
                           [([0, hem, 0], [0, -1, 0])] + [(end * side, along * side) for side in (np.ones(3), MIRROR)])
        at = cloth.places(item)
        self.wear(item, (1 - human.smooth(0.01, 0.06, cloth.rim_distance(item))) * ((at[:, 1] > self.neck - 0.08) & (np.abs(at[:, 0]) < 0.12)), grow=grow, bend=bend)
        return item

    def shirt(self, low=0.04, loose=0.003):
        """The front of a plain top, for under an open jacket; what the jacket hides is left out."""
        hem = self.hip + low
        return cloth.shell('shirt', self.points, lambda c, f: c[1] > hem - 0.05 and c[2] > 0.01 and abs(c[0]) < 0.088 and self.arm[f].mean() < 0.4, lambda a: np.full(len(a), loose), [([0, hem, 0], [0, -1, 0])])

    def belt(self, over, height, width, colour, buckle=None, number=0.21):
        """A belt round the waist, over the things it holds; height is metres above the hip joint."""
        around = [[math.sin(a) * 0.4, self.hip + height, math.cos(a) * 0.4] for a in np.linspace(0, 2 * math.pi, 24, endpoint=False)]
        surface = cloth.tree(*over)
        ring = []
        for p in around:                      # from outside straight in, so that it lies on the outermost cloth
            from mathutils import Vector
            hit = surface.ray_cast(Vector(cloth.up([p])[0]), Vector(cloth.up([[-p[0], 0, -p[2]]])[0]).normalized(), 0.5)[0]
            ring.append(cloth.down([hit])[0] if hit else np.array(p) * [0.4, 1, 0.3])
        item = cloth.ribbon('belt', surface, ring, width, 0.007, 0.006, closed=True, stiff=14)
        self.add('belt', item, rgb(colour), 'leather', number, 'hips')
        if buckle:
            self.add('buckle', cloth.patch('buckle', cloth.tree(item), [0, self.hip + height, 0.4], (width * 1.25, width * 1.2), 0.003, 0.006), rgb(buckle), 'metal', 0.25, 'hips')

    def skull(self, height, turn, tilt=0.0):
        """How far the head reaches from its upright axis, at a height above the eyes, in a direction round it (0 is the front)."""
        from mathutils import Vector
        way = np.array([math.sin(turn), 0, math.cos(turn)])
        axis = np.array([0, self.eye[1] + height + tilt * way[2], self.eye[2] - 0.085])
        hit = self.face.ray_cast(Vector(cloth.up([axis + way * 0.4])[0]), Vector(cloth.up([-way])[0]), 0.4)[0]
        return axis, way, np.linalg.norm(cloth.down([hit])[0] - axis) if hit else 0.0

    def beanie(self, colour, low=0.050, tilt=0.030, out=0.013, rise=0.026):
        turns, rows = np.linspace(0, 2 * math.pi, 96, endpoint=False), []
        top = max(self.points[human.body_rows()][:, 1]) - self.eye[1]
        # The turned-up edge first, then up over the skull.
        shape = [(0.0, 0.001), (-0.003, 0.006), (0.003, 0.010), (0.034, 0.011), (0.040, 0.007), (0.040, 0.001)] + [(0.041 + (top - low - 0.041) * t, 0) for t in np.linspace(0.06, 0.97, 13)]
        first = None
        for up_, extra in shape:
            row, radii = [], np.array([self.skull(low + up_, a, tilt * (1 - max(0, up_) / (top - low)))[2] for a in turns])
            for _ in range(5):
                radii = (np.roll(radii, 1) + 2 * radii + np.roll(radii, -1)) / 4
            t = max(0, up_ - 0.041) / (top - low - 0.041)
            first = radii if first is None else first
            radii = np.maximum(radii, first * math.sqrt(max(0, 1 - (0.96 * t) ** 2.4)))     # wool stays round where the skull slopes away
            for a, r in zip(turns, radii):
                axis, way, _ = self.skull(low + up_, a, tilt * (1 - max(0, up_) / (top - low)))
                rib = 0.0016 * math.cos(a * 48) * (1 - t)
                row.append(axis + way * (max(r, 0.02) + out * (1 - 0.3 * t) + extra + rib) + [0, rise * t, -0.012 * t])
            rows.append(np.array(row))
        crown = rows[-1].mean(axis=0) + [0, 0.004, 0]
        rows += [crown + (rows[-1] - crown) * s for s in (0.7, 0.35, 0.0)]
        self.add('hat', cloth.rings('hat', rows), rgb(colour), 'cloth', 0.62, 'head', head=1)

    def hat(self, colour, ribbon, low=0.062, tilt=-0.012, high=0.105, brim=0.085, pinch=0.022, curve=0.012):
        """A hat with a brim, a band and a pinched crown."""
        turns = np.linspace(0, 2 * math.pi, 64, endpoint=False)
        radii = np.array([self.skull(low, a, tilt)[2] for a in turns]) + 0.007
        for _ in range(8):
            radii = (np.roll(radii, 1) + 2 * radii + np.roll(radii, -1)) / 4

        def ring(out, up_, scale=1.0, wave=0.0, dent=0.0):
            row = []
            for a, r in zip(turns, radii):
                axis, way, _ = self.skull(low, a, tilt)
                row.append(axis + way * (r * scale + out) + [0, up_ - wave * math.cos(2 * a) - dent * max(0, math.cos(a)) ** 2, 0])
            return np.array(row)
        rows = [ring(0, 0.004), ring(brim * 0.5, -0.004, wave=curve * 0.4), ring(brim, 0, wave=curve), ring(brim + 0.003, 0.003, wave=curve), ring(brim, 0.006, wave=curve), ring(brim * 0.5, 0.003, wave=curve * 0.4), ring(0.004, 0.010),
                ring(0.002, 0.03), ring(0, high * 0.6, 0.97), ring(0, high * 0.9, 0.90, dent=0.006), ring(0, high, 0.84, dent=0.012), ring(0, high * 1.01, 0.74, dent=0.016), ring(0, high - pinch, 0.45, dent=0.014), ring(0, high - pinch * 1.2, 0.0)]
        self.add('hat', cloth.rings('hat', rows), rgb(colour), 'cloth', 0.62, 'head', head=1)
        self.add('hat-band', cloth.rings('hat-band', [ring(0.003, 0.010), ring(0.007, 0.011), ring(0.007, 0.034, 0.995), ring(0.001, 0.035, 0.99)]), rgb(ribbon), 'cloth', 0.64, 'head', head=1)

    def beard(self, on_face, comb, count, colours, seed=5, cap=0.0025):
        self.hair(lambda p: not on_face(p), comb, count, colours, seed, cap, name='beard', bind='face')

    def grip(self, side):
        """Where a closed hand holds a bar: the middle, the bar's direction (towards the thumb) and the way the fingers point."""
        wrist, index, little = (self.joint(f'{bone}.{side}') for bone in ('wrist', 'finger2-1', 'finger5-1'))
        s = 1 if side == 'L' else -1
        back = np.cross(index - wrist, little - wrist) * s
        fingers = (index + little) / 2 - wrist
        bar = index - little
        unit = lambda v: v / np.linalg.norm(v)
        return (index + little) / 2 - unit(back) * 0.034 + unit(fingers) * 0.012, unit(bar), unit(fingers)

    def piece(self, name, item, colour, made, number, bind, **look):
        self.add(name, item, rgb(colour), made, number, bind, **look)

    def sneakers(self, colours, size=1.09, out=9):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(MODELS / 'sneaker.glb'))
        new = [o for o in bpy.data.objects if o not in before]
        source = next(o for o in new if o.name.startswith('sneaker-near') and 'line' not in o.name)
        inks = [m.name.split('.')[0] for m in source.data.materials]
        for side, name in ((1, 'L'), (-1, 'R')):
            item = bpy.data.objects.new(f'shoe{name}', source.data.copy())
            bpy.context.collection.objects.link(item)
            item.data.transform(source.matrix_world)
            foot, a = self.joint('foot.L') * [side, 1, 1], side * math.radians(out)
            p = cloth.places(item) * [side, 1, 1] * size
            p = np.stack([p[:, 0] * math.cos(a) + p[:, 2] * math.sin(a), p[:, 1], -p[:, 0] * math.sin(a) + p[:, 2] * math.cos(a)], axis=1) + [foot[0] + side * 0.004, 0, 0.085]
            cloth.place(item, p)
            if side < 0:
                item.data.flip_normals()
            paint = np.zeros((len(p), 3))
            for polygon in item.data.polygons:
                paint[list(polygon.vertices)] = rgb(colours[inks[polygon.material_index]])
            self.add(f'shoe{name}', item, paint, 'leather', 0.24, f'foot{name}')
        for o in new:
            bpy.data.objects.remove(o)

    # ---- the head
    def skin(self, covered):
        """The skin that shows. covered(points) is true under clothes."""
        hidden = covered(self.points)
        faces = [f for f in self.faces('body') if not hidden[f].all()]
        item = cloth.make('skin', self.points, faces, self.weights, self.names)
        look, tone = self.spec['look'], rgb(self.spec['look']['skin'])
        paint = np.tile(tone, (len(self.points), 1))
        eye, p = self.eye, self.points
        for slider, strength in (('mouth/mouth-upperlip-volume-incr', 1.0), ('mouth/mouth-lowerlip-volume-incr', 0.85)):
            rows, moves = human.target(slider)
            size = np.linalg.norm(moves, axis=1)
            t = (human.smooth(0.25, 0.55, size / size.max()) * strength)[:, None]
            paint[rows] = paint[rows] * (1 - t) + rgb(look['lips']) * t
        blush = rgb(look['blush'])
        for x, y, z, r, amount in ((0.052, -0.042, None, 0.026, 0.13), (0, -0.040, None, 0.020, 0.20), (0.100, -0.02, None, 0.022, 0.35)):
            d = np.hypot(np.abs(p[:, 0]) - x, p[:, 1] - eye[1] - y)
            t = (1 - human.smooth(0.3, 1.0, d / r)) * amount * ((p[:, 2] > 0.09) | (x > 0.09))
            paint = paint * (1 - t[:, None]) + blush * t[:, None]
        self.add('skin', item, paint, 'skin', 0.40, 'groups', head=1, helped=0.35)

    def eyes(self):
        for side, group in (('L', 'helper-l-eye'), ('R', 'helper-r-eye')):
            item = cloth.make(f'eye{side}', self.points, self.faces(group))
            p = self.points[sorted({i for f in self.faces(group) for i in f})]
            centre = (p.max(axis=0) + p.min(axis=0)) / 2
            self.add(f'eye{side}', item, np.ones(3), 'paint', 0.45, 'head', head=1, helped=0.6, eye={'at': (centre - export.skeleton(self.points)[1]['hips']).round(5).tolist(), 'size': round(float(np.ptp(p[:, 0]) / 2), 5), 'iris': self.spec['look']['iris']})
        self.add('lashes', cloth.make('lashes', self.points, [f for g in self.lash_groups() for f in self.faces(g)]), rgb(self.spec['look']['brows']) * 0.5, 'hair', 0.47, 'face', head=1)

    def lash_groups(self):
        """Upper lashes for everyone, lower ones only for those who wear them heavy."""
        groups = sorted((g for g in self.groups if 'eyelashes' in g), key=lambda g: -self.points[[i for f in self.faces(g) for i in f], 1].mean())
        return groups if self.spec['look'].get('lashes') == 'full' else groups[:2]

    def brows(self, inner=0.0150, long_=0.050, lift=0.0225, arch=0.007, thick=0.0095, slant=0.010):
        for side, name in ((1, 'L'), (-1, 'R')):
            path = [[side * (inner + long_ * t), self.eye[1] + lift + slant * (t - 0.5) + arch * math.sin(math.pi * min(1, t * 1.05) * 0.8) - 0.004 * t * t, 0.2] for t in np.linspace(0, 1, 9)]
            item = cloth.ribbon(f'brow{name}', self.face, path, thick, 0.0006, 0.0016, across=3, steps=16, stiff=1, taper=[0.55, 0.95, 1, 0.9, 0.75, 0.5, 0.12])
            self.add(f'brow{name}', item, rgb(self.spec['look']['brows']), 'hair', 0.46, 'face', head=1)

    def hair(self, bare, comb, count, colours, seed=3, cap=0.004, name='hair', bind='head'):
        """Locks from a scalp that bare(point) leaves out, over a cap in the same colour, so that no skin shines through."""
        head = self.weights[:, [i for i, n in enumerate(self.names) if export.gather(n) == 'head']].sum(axis=1)
        faces = [f for f in self.faces('body') if head[f].mean() > 0.6 and self.points[f, 1].min() > self.neck and not bare(self.points[f].mean(axis=0))]
        # Only the inner part gets a cap; its coarse edge would show, so the skin itself darkens towards the hairline.
        uses = np.bincount([i for f in self.faces('body') for i in f], minlength=len(self.points))
        full = np.bincount([i for f in faces for i in f], minlength=len(self.points)) >= uses
        self.stubble.append((full, rgb(colours[0])))
        under = cloth.make('cap', self.points, [f for f in faces if full[f].all()] or faces)
        cloth.place(under, cloth.places(under) + cloth.normals(under) * cap)
        self.add(f'{name}-cap', under, rgb(colours[0]) * 0.8, 'hair', 0.60, bind, head=1)
        pick, area = np.random.default_rng(seed), []
        for f in faces:
            a, b, c = self.points[f[0]], self.points[f[1]], self.points[f[-1]]
            area.append(np.linalg.norm(np.cross(b - a, c - a)))
        roots = []
        for i in pick.choice(len(faces), count, p=np.array(area) / sum(area)):
            corners = self.points[faces[i]]
            roots.append(cloth.on(self.face, (corners * pick.dirichlet(np.ones(len(corners)))[:, None]).sum(axis=0)))
        points, faces, tints = hair.grow(self.face, roots, comb, seed)
        low, high = rgb(colours[0]), rgb(colours[1])
        paint = low * (0.8 + 0.4 * (tints * 7 % 1))[:, None]
        light = tints > 0.86
        paint[light] = low * 0.45 + high * 0.55
        self.add(name, cloth.make(name, points, faces), paint, 'hair', 0.60, bind, head=1)

    # ---- out
    def pack(self):
        """The parts as plain numbers for export.write."""
        sixteen, moves = export.weights16(), export.expression_moves(len(self.points))
        rows_of = lambda item: np.array([d.value for d in item.data.attributes['row'].data])
        packed = []
        for part in self.parts:
            item, points = part['item'], cloth.places(part['item'])
            normals = cloth.normals(item)
            depth = 1.15 if part['name'] == 'skin' else 1
            corner = np.zeros(len(points)) if part['name'] in ('hair', 'beard', 'eyeL', 'eyeR') else cloth.hollows(item) * depth
            bind = part['bind']
            shapes = {}
            if bind == 'groups':
                names = [g.name for g in item.vertex_groups]
                weights = np.zeros((len(points), len(export.JOINTS)))
                for i, vertex in enumerate(item.data.vertices):
                    for g in vertex.groups:
                        weights[i, export.JOINTS.index(export.gather(names[g.group]))] += g.weight
                weights /= np.maximum(weights.sum(axis=1, keepdims=True), 1e-9)
            elif bind == 'face':
                near = self.nearest(self.points[human.body_rows()], points)
                rows = human.body_rows()[near] if not part['name'] == 'lashes' else rows_of(item)
                weights = np.zeros((len(points), len(export.JOINTS)))
                weights[:, export.JOINTS.index('head')] = 1
                shapes = {name: move[rows] for name, move in moves.items()}
            elif isinstance(bind, str):
                weights = np.zeros((len(points), len(export.JOINTS)))
                weights[:, export.JOINTS.index(bind)] = 1
            else:
                source = next(p for p in packed if p['item'] is bind)
                weights = source['weights'][self.nearest(source['points'], points)]
            colours = np.asarray(part['colour'], float)
            if part['name'] == 'skin':
                rows = rows_of(item)
                for full, tone in self.stubble:
                    colours = np.where(full[:, None], tone, colours)
                colours, shapes = colours[rows], {name: move[rows] for name, move in moves.items()}
            if colours.ndim == 1:
                colours = np.tile(colours, (len(points), 1))
            packed.append({'name': part['name'], 'item': item, 'points': points, 'normals': normals, 'weights': weights, 'colours': colours, 'corner': corner, 'moves': shapes,
                           'faces': [list(p.vertices) for p in item.data.polygons], 'look': part['look']})
        return packed

    @staticmethod
    def nearest(cloud, points):
        from mathutils.kdtree import KDTree
        tree = KDTree(len(cloud))
        for i, p in enumerate(cloud):
            tree.insert(p, i)
        tree.balance()
        return np.array([tree.find(p)[1] for p in points])
