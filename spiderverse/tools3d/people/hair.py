"""Hair as many shaped locks that grow from the scalp, bend over the skull and end in points."""
import numpy as np

import cloth


def unit(v):
    return v / max(np.linalg.norm(v), 1e-9)


def grow(skull, roots, comb, seed=1, sides=5):
    """roots: list of (place, way out). comb(place, random) gives a lock: {way, length, width, thick, rise, fall, curl}.
    Returns points, faces and a number 0..1 per point that is the same all over one lock."""
    pick = np.random.default_rng(seed)
    points, faces, tints = [], [], []
    for root, out in roots:
        lock = comb(root, pick)
        if not lock:
            continue
        steps = lock.get('steps', 8)
        way, length = unit(np.array(lock['way'], float)), lock['length']
        at, step, path = root - out * 0.004, length / steps, []
        spin, turn = pick.uniform(0, 2 * np.pi), pick.choice([-1, 1])
        for i in range(steps + 1):
            t = i / steps
            path.append(at.copy())
            near, normal = cloth.on(skull, at)
            flat = unit(way - normal * np.dot(way, normal))
            # First up from the scalp, then over with the comb, and at last down by its own weight.
            head = unit(normal * lock['rise'] * (1 - t) ** 2 + flat * (0.35 + t) + np.array([0, -1, 0]) * lock['fall'] * t * t)
            at = at + head * step
            near, normal = cloth.on(skull, at)
            gap = np.dot(at - near, normal)
            least = 0.004 + lock.get('stand', 0.0) * np.sin(np.pi * min(1, t + 0.2))
            if gap < least:
                at = at + normal * (least - gap)
        path = np.array(path)
        if lock.get('curl'):
            size, turns = lock['curl']
            t = np.linspace(0, 1, steps + 1)
            ways = np.gradient(path, axis=0)
            a = np.array([unit(np.cross(w, out)) for w in ways])
            b = np.array([unit(np.cross(w, x)) for w, x in zip(ways, a)])
            angle = spin + turn * t * turns * 2 * np.pi
            path = path + (a * np.cos(angle)[:, None] + b * np.sin(angle)[:, None]) * (size * np.minimum(1, t * 3))[:, None]
        ways, first, tint = np.gradient(path, axis=0), len(points), pick.uniform()
        for i, (p, w) in enumerate(zip(path, ways)):
            t = i / steps
            normal = cloth.on(skull, p)[1]
            side = unit(np.cross(w, normal))
            high = unit(np.cross(side, w))
            full = (0.55 + 0.45 * np.sin(np.pi * min(1, t * 1.5))) * (1 - t ** 2.2) + 0.02
            for k in range(sides):
                a = 2 * np.pi * k / sides
                points.append(p + side * np.cos(a) * lock['width'] * full / 2 + high * np.sin(a) * lock['thick'] * full / 2)
                tints.append(tint)
                if i < steps:
                    n, m = first + i * sides + k, first + i * sides + (k + 1) % sides
                    faces.append([n, m, m + sides, n + sides])
    return np.array(points), faces, np.array(tints)
