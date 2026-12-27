"""Clothes for a body: cut from the loose shell of the base mesh, then worn, by Blender's cloth simulation, until they fold by themselves.

Blender is z up and people face -y there; `up` and `down` turn points between that and ours."""
import bpy
import bmesh
import numpy as np

import human


def up(points):
    p = np.asarray(points)
    return np.stack([p[:, 0], -p[:, 2], p[:, 1]], axis=1)


def down(points):
    p = np.asarray(points)
    return np.stack([p[:, 0], p[:, 2], -p[:, 1]], axis=1)


def make(name, points, faces, weights=None, names=None):
    """A Blender object from our points and the faces that use them; rows of `weights` become vertex groups."""
    used = sorted({i for face in faces for i in face})
    number = {row: i for i, row in enumerate(used)}
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(up(points[used]).tolist(), [], [[number[i] for i in face] for face in faces])
    mesh.update()
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    item = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(item)
    row = mesh.attributes.new('row', 'INT', 'POINT')
    row.data.foreach_set('value', used)
    if weights is not None:
        for column, bone in enumerate(names):
            rows = [(number[row], weights[row, column]) for row in used if weights[row, column] > 1e-4]
            if rows:
                group = item.vertex_groups.new(name=bone)
                for vertex, share in rows:
                    group.add([vertex], float(share), 'REPLACE')
    return item


def select(item):
    bpy.ops.object.select_all(action='DESELECT')
    item.select_set(True)
    bpy.context.view_layer.objects.active = item


def apply(item):
    """Turns every modifier into plain mesh."""
    select(item)
    for modifier in list(item.modifiers):
        bpy.ops.object.modifier_apply(modifier=modifier.name)


def places(item):
    data = np.empty(len(item.data.vertices) * 3)
    item.data.vertices.foreach_get('co', data)
    return down(data.reshape(-1, 3))


def place(item, points):
    item.data.vertices.foreach_set('co', up(points).ravel())
    item.data.update()


def normals(item):
    data = np.empty(len(item.data.vertices) * 3)
    item.data.vertices.foreach_get('normal', data)
    return down(data.reshape(-1, 3))


def rim_distance(item, chosen=None):
    """How far every point is from the open edges, measured along the mesh, in metres. chosen(points) picks edges."""
    mesh = item.data
    points, count = places(item), {}
    for polygon in mesh.polygons:
        for key in polygon.edge_keys:
            count[key] = count.get(key, 0) + 1
    rim = {i for key, uses in count.items() if uses == 1 for i in key}
    if chosen:
        rim = {i for i in rim if chosen(points[i])}
    near = np.full(len(points), 9.0)
    near[list(rim)] = 0
    a, b = np.array(list(count)).T
    length = np.linalg.norm(points[a] - points[b], axis=1)
    for _ in range(60):
        before = near.copy()
        np.minimum.at(near, a, near[b] + length)
        np.minimum.at(near, b, near[a] + length)
        if np.allclose(before, near):
            break
    return near


def spread(item, values, rounds=6):
    """Evens out one number per point along the mesh."""
    a, b = np.array([e.vertices for e in item.data.edges]).T
    uses = np.maximum(np.bincount(np.r_[a, b], minlength=len(values)), 1)
    for _ in range(rounds):
        around = np.bincount(a, values[b], len(values)) + np.bincount(b, values[a], len(values))
        values = values * 0.4 + around / uses * 0.6
    return values


def wear(item, body, pinned, grow=0.06, frames=45, stiff=8, bend=0.25, thick=0.004, pressure=0.0):
    """Lets the cloth fall on the body. pinned 0..1 per point holds it; grow is how much more cloth there is than space."""
    group = item.vertex_groups.new(name='held')
    for i, amount in enumerate(pinned):
        if amount > 0.001:
            group.add([i], float(min(amount, 1)), 'REPLACE')
    if not any(m.type == 'COLLISION' for m in body.modifiers):
        body.modifiers.new('solid', 'COLLISION')
        body.collision.thickness_outer = 0.004
        body.collision.cloth_friction = 12
    modifier = item.modifiers.new('cloth', 'CLOTH')
    cloth = modifier.settings
    cloth.quality, cloth.mass = 7, 0.25
    cloth.tension_stiffness = cloth.compression_stiffness = stiff
    cloth.shear_stiffness, cloth.bending_stiffness = stiff * 0.6, bend
    cloth.air_damping = 3
    cloth.vertex_group_mass = 'held'
    cloth.pin_stiffness = 4
    cloth.shrink_min = -grow
    cloth.use_pressure, cloth.uniform_pressure_force = pressure > 0, pressure
    modifier.collision_settings.distance_min = thick
    modifier.collision_settings.use_self_collision = True
    modifier.collision_settings.self_distance_min = 0.004
    modifier.collision_settings.collision_quality = 3
    modifier.point_cache.frame_end = frames
    scene = bpy.context.scene
    for frame in range(1, frames + 1):
        scene.frame_set(frame)
    select(item)
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    item.vertex_groups.remove(item.vertex_groups['held'])
    scene.frame_set(1)


def shell(name, points, keep, loose, cuts=(), group='helper-tights', open_=0.0):
    """Cuts a garment out of the loose shell round the body. keep(a face's middle, its points) and loose(points) -> metres.
    cuts: planes (a point, the direction that is thrown away) for straight hems; a cut only takes points within reach of it."""
    weights, names = human.bone_weights()
    faces = [corners for corners, _ in human.base()[2][group]]
    faces = [f for f in faces if keep(points[f].mean(axis=0), f)]
    item = make(name, points, faces, weights, names)
    for through, away in cuts:
        cut(item, through, away)
    if open_:
        open_front(item, open_)
    grid = item.modifiers.new('finer', 'SUBSURF')
    grid.levels = 1
    apply(item)
    at = places(item)
    place(item, at + normals(item) * loose(at)[:, None])
    return item


def cut(item, through, away, reach=0.35):
    mesh = bmesh.new()
    mesh.from_mesh(item.data)
    through, away = up([through])[0], up([away])[0]
    near = [f for f in mesh.faces if np.linalg.norm(np.array(f.calc_center_median()) - through) < reach]
    geometry = list({e for f in near for e in (*f.verts, *f.edges, f)})
    bmesh.ops.bisect_plane(mesh, geom=geometry, plane_co=through, plane_no=away, clear_outer=True)
    bmesh.ops.delete(mesh, geom=[v for v in mesh.verts if not v.link_faces], context='VERTS')
    mesh.to_mesh(item.data)
    mesh.free()


def keep_faces(item, wanted):
    mesh = bmesh.new()
    mesh.from_mesh(item.data)
    mesh.faces.ensure_lookup_table()
    bmesh.ops.delete(mesh, geom=[f for f in mesh.faces if not wanted[f.index]], context='FACES')
    mesh.to_mesh(item.data)
    mesh.free()


def open_front(item, half):
    """Cuts a garment open down the front, `half` metres to each side of the middle."""
    mesh = bmesh.new()
    mesh.from_mesh(item.data)
    for x in (-half, half):
        bmesh.ops.bisect_plane(mesh, geom=[*mesh.verts, *mesh.edges, *mesh.faces], plane_co=(x, 0, 0), plane_no=(1, 0, 0))
    bmesh.ops.delete(mesh, geom=[f for f in mesh.faces if abs(f.calc_center_median().x) < half and f.calc_center_median().y < -0.02], context='FACES')
    mesh.to_mesh(item.data)
    mesh.free()


def rod(name, start, end, radius, end_radius=None, sides=16):
    """A round bar, closed at both ends, with edges that catch the light."""
    start, end = np.array(start, float), np.array(end, float)
    way = (end - start) / np.linalg.norm(end - start)
    side = np.cross(way, [0, 0, 1] if abs(way[2]) < 0.8 else [1, 0, 0])
    side /= np.linalg.norm(side)
    high, end_radius = np.cross(way, side), radius if end_radius is None else end_radius
    bevel = min(radius, end_radius, np.linalg.norm(end - start) / 2) * 0.18
    points = []
    for at, r in ((start, radius - bevel), (start + way * bevel, radius), (end - way * bevel, end_radius), (end, end_radius - bevel)):
        points += [at + (side * np.cos(a) + high * np.sin(a)) * r for a in np.linspace(0, 2 * np.pi, sides, endpoint=False)]
    faces = [[j * sides + (k + 1) % sides, j * sides + k, (j + 1) * sides + k, (j + 1) * sides + (k + 1) % sides] for j in range(3) for k in range(sides)]
    return make(name, np.array(points), [list(range(sides)), *faces, list(range(4 * sides - 1, 3 * sides - 1, -1))])


def rings(name, rows):
    """A surface through closed rings of points, all with the same number."""
    n = len(rows[0])
    faces = [[j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k] for j in range(len(rows) - 1) for k in range(n)]
    item = make(name, np.concatenate(rows), faces)
    mesh = bmesh.new()
    mesh.from_mesh(item.data)
    bmesh.ops.remove_doubles(mesh, verts=mesh.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(mesh, faces=mesh.faces)
    mesh.to_mesh(item.data)
    mesh.free()
    return item


def tree(*items):
    """The surface of some objects, for asking what is nearest."""
    from mathutils.bvhtree import BVHTree
    points, faces = [], []
    for item in items:
        start = len(points)
        points += [v.co.copy() for v in item.data.vertices]
        faces += [[start + i for i in p.vertices] for p in item.data.polygons]
    return BVHTree.FromPolygons(points, faces)


def on(surface, point, reach=0.3):
    """The nearest place on a surface and the way out of it, in our axes."""
    from mathutils import Vector
    place_, normal, _, _ = surface.find_nearest(Vector(up([point])[0]), reach)
    return down([place_])[0], down([normal])[0]


def ribbon(name, surface, path, width, lift=0.004, thick=0.004, closed=False, across=3, steps=None, stiff=6, taper=None, plumb=False):
    """A strap, zip or seam laid on a surface along a path of points."""
    path = np.array(path, float)
    if closed:
        path = np.vstack([path, path[:1]])
    lengths = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    count = steps or max(4, int(lengths[-1] / 0.012))
    along = np.linspace(0, lengths[-1], count + 1)
    line = np.stack([np.interp(along, lengths, path[:, k]) for k in range(3)], axis=1)
    for _ in range(4):                                  # round the corners of the path
        line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
    laid = [on(surface, p) for p in line]
    centre, out = np.array([a for a, _ in laid]), np.array([b for _, b in laid])
    ring = lambda v: np.vstack([v[-2:-1], v, v[1:2]]) if closed else np.vstack([v[:1], v, v[-1:]])
    # A strap is pulled tight: it runs straight and bridges the folds under it.
    for _ in range(stiff):
        centre = (ring(centre)[:-2] + 2 * centre + ring(centre)[2:]) / 4
        laid = [on(surface, p) for p in centre]
        near, out = np.array([a for a, _ in laid]), np.array([b for _, b in laid])
        under = np.einsum('ij,ij->i', centre - near, out) < 0
        centre[under] = near[under]
    if plumb:                       # a front edge runs straight down, whatever the folds do
        centre[:, 0] = np.interp(np.linspace(0, 1, len(centre)), np.linspace(0, 1, len(path)), path[:, 0])
        out[:, 0] = 0
    for _ in range(5):
        out = (ring(out)[:-2] + out + ring(out)[2:]) / 3
        out /= np.linalg.norm(out, axis=1, keepdims=True)
    way = np.gradient(centre, axis=0)
    side = np.cross(way, out)
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    narrow = np.ones(len(centre)) if taper is None else np.interp(np.linspace(0, 1, len(centre)), np.linspace(0, 1, len(taper)), taper)
    rows = []
    for k in range(across + 1):
        edge = centre + side * ((k / across - 0.5) * width * narrow)[:, None]
        rows.append([on(surface, p)[0] for p in edge])
    rows = np.array(rows)                               # [across, along, 3]
    # A strap is stiff: it bridges small folds instead of sinking into them.
    height = np.einsum('ijk,jk->ij', rows - centre, out)
    top = np.maximum(height.max(axis=0), 0)
    for _ in range(3):
        top[1:-1] = np.maximum(top[1:-1], (top[:-2] + top[2:]) / 2)
    points = np.concatenate([centre + side * ((k / across - 0.5) * width * narrow)[:, None] + out * (top + lift)[:, None] for k in range(across + 1)])
    n = count + 1
    faces = [[k * n + i, k * n + i + 1, (k + 1) * n + i + 1, (k + 1) * n + i] for k in range(across) for i in range(count)]
    item = make(name, points, faces)
    thicken(item, thick)
    return item


def patch(name, surface, centre, size, lift=0.005, thick=0.005, turn=0.0, grid=8):
    """A pocket, badge or flap: a rounded plate pressed onto a surface."""
    from mathutils import Vector
    middle, out = on(surface, centre)
    around = [on(surface, middle + np.array([x, y, 0]))[1] for x in (-0.03, 0, 0.03) for y in (-0.03, 0, 0.03)]
    out = np.mean(around, axis=0)
    out /= np.linalg.norm(out)
    right = np.cross([0, 1, 0], out)
    right /= np.linalg.norm(right)
    high = np.cross(out, right)
    right, high = right * np.cos(turn) + high * np.sin(turn), high * np.cos(turn) - right * np.sin(turn)
    flat, height = [], np.zeros((grid + 1, grid + 1))
    for j in range(grid + 1):
        for i in range(grid + 1):
            u, v = i / grid * 2 - 1, j / grid * 2 - 1
            round_ = 1 - 0.05 * (abs(u) * abs(v)) ** 4
            spot = middle + right * u * round_ * size[0] / 2 + high * v * round_ * size[1] / 2
            flat.append(spot)
            hit = surface.ray_cast(Vector(up([spot + out * 0.08])[0]), Vector(up([-out])[0]), 0.16)[0]
            height[j, i] = np.dot(down([hit])[0] - spot, out) if hit else 0
    raw = height.copy()
    for _ in range(10):
        p = np.pad(height, 1, mode='edge')
        height = np.maximum((p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4, raw)
    points = np.array(flat) + out * (height.ravel() + lift)[:, None]
    faces = [[j * (grid + 1) + i, j * (grid + 1) + i + 1, (j + 1) * (grid + 1) + i + 1, (j + 1) * (grid + 1) + i] for j in range(grid) for i in range(grid)]
    item = make(name, np.array(points), faces)
    thicken(item, thick)
    return item


def bag(name, centre, size, turn=0.0, soft=0.35):
    """A soft box: size is across, high and deep; turn is about the vertical axis."""
    mesh = bmesh.new()
    bmesh.ops.create_cube(mesh, size=1)
    bmesh.ops.subdivide_edges(mesh, edges=mesh.edges[:], cuts=5, use_grid_fill=True)
    points = down([v.co for v in mesh.verts])
    faces = [[v.index for v in f.verts] for f in mesh.faces]
    mesh.free()
    # Between a box and a ball, with the bottom a little fuller, as if something heavy lies in it.
    ball = points / np.linalg.norm(points, axis=1, keepdims=True) * 0.62
    points = points * (1 - soft) + ball * soft
    points *= np.array(size) * (1 + 0.10 * (points[:, 1:2] < 0) - 0.06 * (points[:, 1:2] > 0.3))
    points = points @ np.array([[np.cos(turn), 0, -np.sin(turn)], [0, 1, 0], [np.sin(turn), 0, np.cos(turn)]]) + centre
    item = make(name, points, faces)
    finer(item)
    return item


def scarf(name, points, wide=0.034, seed=2):
    """Cloth wound round a neck: a closed path of points, thick and lumpy, with folds that run along it."""
    path = np.array(points, float)
    n, m, pick = 72, 14, np.random.default_rng(seed)
    t = np.linspace(0, 1, n, endpoint=False)
    s = np.linspace(0, 1, len(path) + 1)
    line = np.stack([np.interp(t, s, np.r_[path[:, k], path[0, k]]) for k in range(3)], axis=1)
    for _ in range(12):
        line = (np.roll(line, 1, 0) + 2 * line + np.roll(line, -1, 0)) / 4
    way = np.roll(line, -1, 0) - np.roll(line, 1, 0)
    way /= np.linalg.norm(way, axis=1, keepdims=True)
    out = line - line.mean(axis=0)
    out[:, 1] = 0
    out -= way * np.einsum('ij,ij->i', out, way)[:, None]
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    high = np.cross(way, out)
    made = []
    for i in range(n):
        for k in range(m):
            a = 2 * np.pi * k / m
            fold = 1 + 0.16 * np.sin(3 * a + 5 * np.sin(2 * np.pi * t[i] * 2 + seed)) + 0.08 * np.sin(5 * a - 9 * 2 * np.pi * t[i])
            made.append(line[i] + (out[i] * np.cos(a) * 0.62 + high[i] * np.sin(a)) * wide * fold)
    faces = [[i * m + k, i * m + (k + 1) % m, (i + 1) % n * m + (k + 1) % m, (i + 1) % n * m + k] for i in range(n) for k in range(m)]
    item = make(name, np.array(made), faces)
    finer(item)
    return item


def band(item, distance, width, out):
    """A hem: the cloth within `width` of an edge lies double, `out` metres thicker, with a clear step."""
    at = places(item)
    step = human.smooth(width + 0.004, width, distance)
    place(item, at + normals(item) * (step * out)[:, None])


def thicken(item, metres):
    solid = item.modifiers.new('thick', 'SOLIDIFY')
    solid.thickness, solid.offset = metres, -1
    solid.use_rim = True
    apply(item)


def hollows(item):
    """0 on open cloth to 1 deep in a fold, from how far a point lies under the smoothed shape around it."""
    points, out = places(item), normals(item)
    pairs = np.array([e.vertices for e in item.data.edges])
    a, b = pairs.T
    uses = np.bincount(pairs.ravel(), minlength=len(points))[:, None]
    calm, total = points.copy(), np.zeros(len(points))
    for step in range(1, 25):
        around = np.zeros_like(calm)
        np.add.at(around, a, calm[b])
        np.add.at(around, b, calm[a])
        calm = calm * 0.3 + around / np.maximum(uses, 1) * 0.7
        if step in (3, 9, 24):
            total += np.clip(np.einsum('ij,ij->i', calm - points, out) / (0.0012 * step ** 0.6), 0, 1) / 3
    return total ** 0.8


def turn_in(item, metres=0.007):
    """Folds the open edges inwards, so that cloth looks thick without a second layer inside."""
    out = normals(item)
    mesh = bmesh.new()
    mesh.from_mesh(item.data)
    mesh.verts.ensure_lookup_table()
    edges = [e for e in mesh.edges if e.is_boundary]
    ways = {v.index: up([-out[v.index] * metres])[0] for e in edges for v in e.verts}
    start = {v.index: v.co.copy() for e in edges for v in e.verts}
    made = bmesh.ops.extrude_edge_only(mesh, edges=edges)
    from mathutils import Vector
    from mathutils.kdtree import KDTree
    tree_, keys = KDTree(len(start)), list(start)
    for i, k in enumerate(keys):
        tree_.insert(start[k], i)
    tree_.balance()
    for v in (g for g in made['geom'] if isinstance(g, bmesh.types.BMVert)):
        v.co += Vector(ways[keys[tree_.find(v.co)[1]]])
    mesh.to_mesh(item.data)
    mesh.free()
    item.data.polygons.foreach_set('use_smooth', [True] * len(item.data.polygons))


def finer(item, levels=1):
    modifier = item.modifiers.new('finer', 'SUBSURF')
    modifier.levels = levels
    apply(item)
