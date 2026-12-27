"""A human body from MakeHuman's CC0 base mesh: shape sliders, comic proportions, a skeleton and its weights. Numbers only, no Blender.

Lengths are metres, y is up, z is the way the person looks, x is their left."""
import gzip
import json
import os
from functools import lru_cache
from pathlib import Path

import numpy as np

DATA = Path(os.environ.get('MAKEHUMAN_DATA', Path.home() / 'makehumancommunity/makehuman/makehuman/data'))
DECIMETRE = 0.1


@lru_cache(maxsize=1)
def base():
    """The base mesh: points, and the faces of each group with their texture places."""
    points, places, groups, group = [], [], {}, None
    for line in (DATA / '3dobjs/base.obj').read_text(encoding='utf-8').splitlines():
        kind, *rest = line.split() or ['']
        if kind == 'v':
            points.append([float(x) for x in rest[:3]])
        elif kind == 'vt':
            places.append([float(x) for x in rest[:2]])
        elif kind == 'g':
            group = groups.setdefault(rest[0], [])
        elif kind == 'f':
            corners = [c.split('/') for c in rest]
            group.append(([int(c[0]) - 1 for c in corners], [int(c[1]) - 1 for c in corners]))
    return np.array(points), np.array(places), groups


@lru_cache(maxsize=None)
def target(name):
    """One slider: which points move, and by how much."""
    path = DATA / 'targets' / f'{name}.target'
    text = path.read_text(encoding='utf-8') if path.exists() else gzip.open(f'{path}.gz', 'rt', encoding='utf-8').read()
    rows = [line.split() for line in text.splitlines() if line and line[0] != '#']
    return np.array([int(r[0]) for r in rows], dtype=int), np.array([[float(x) for x in r[1:4]] for r in rows]).reshape(-1, 3)


def slide(points, sliders):
    for name, amount in sliders.items():
        rows, moves = target(name)
        points[rows] += moves * amount
    return points


def macro(sex, ages, origins, muscle, weight, height=0.0, ideal=0.6):
    """The large sliders. ages and origins are shares that add up to 1; muscle, weight and height run from -1 to 1."""
    def shares(value, low, high, middle):
        return {low: max(-value, 0), high: max(value, 0), middle: 1 - abs(value)}
    sliders = {}
    for age, a in ages.items():
        for origin, o in origins.items():
            sliders[f'macrodetails/{origin}-{sex}-{age}'] = a * o
        for m, ms in shares(muscle, 'minmuscle', 'maxmuscle', 'averagemuscle').items():
            for w, ws in shares(weight, 'minweight', 'maxweight', 'averageweight').items():
                sliders[f'macrodetails/universal-{sex}-{age}-{m}-{w}'] = a * ms * ws
                sliders[f'macrodetails/proportions/{sex}-{age}-{m}-{w}-idealproportions'] = a * ms * ws * ideal
                if height:
                    sliders[f'macrodetails/height/{sex}-{age}-{m}-{w}-{"max" if height > 0 else "min"}height'] = a * ms * ws * abs(height)
    return {name: amount for name, amount in sliders.items() if amount > 1e-6}


@lru_cache(maxsize=1)
def rig():
    return json.loads((DATA / 'rigs/default.mhskel').read_text(encoding='utf-8'))


def joints(points):
    """Where every bone of MakeHuman's skeleton begins and ends in this body."""
    return {name: points[rows].mean(axis=0) for name, rows in rig()['joints'].items()}


@lru_cache(maxsize=1)
def bone_weights():
    """[points x bones], rows add up to 1, and the names of the bones."""
    names = list(rig()['bones'])
    table = np.zeros((len(base()[0]), len(names)))
    for bone, rows in json.loads((DATA / 'rigs/default_weights.mhw').read_text(encoding='utf-8'))['weights'].items():
        for row, share in rows:
            table[row, names.index(bone)] = share
    total = table.sum(axis=1, keepdims=True)
    table[total[:, 0] == 0, names.index('root')] = 1
    return table / np.where(total == 0, 1, total), names


def smooth(low, high, x):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def curl_fingers(points, side, amount, thumb):
    """Closes a hand: amount 0 is open, 1 a fist."""
    weights, names = bone_weights()
    at = joints(points)
    s = 1 if side == 'L' else -1
    wrist, index, little = at[f'wrist.{side}____head'], at[f'finger2-1.{side}____head'], at[f'finger5-1.{side}____head']
    back = np.cross(index - wrist, little - wrist) * s
    back /= np.linalg.norm(back)
    result = points.copy()
    for finger in range(1, 6):
        turn, shift = np.eye(3), np.zeros(3)
        for k, bend in enumerate((0.55, 0.50, 0.45) if finger == 1 else (1.25, 1.55, 1.05), start=1):
            bone = f'finger{finger}-{k}.{side}'
            start, end = at[f'{bone}____head'], at[f'{bone}____tail']
            way = (end - start) / np.linalg.norm(end - start)
            axis = np.cross(back, way)
            if finger == 1:                           # the thumb folds across the palm
                axis = axis * 0.4 + back * s * 0.9
            axis /= np.linalg.norm(axis)
            a = bend * (thumb if finger == 1 else amount * (1.0 + 0.06 * (finger - 3)))
            c = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
            own = np.eye(3) + np.sin(a) * c + (1 - np.cos(a)) * c @ c
            # This bone turns about its own start, after everything before it in the finger has turned.
            shift = turn @ (start - own @ start) + shift
            turn = turn @ own
            share = weights[:, names.index(bone)][:, None]
            result += share * (points @ turn.T + shift - points)
    points[:] = result


def build(sliders, head=1.0, hands=1.0, feet=1.0, legs=1.0, curl=(0.25, 0.25)):
    """The points of a body in metres, feet on the floor. head, hands and feet scale those parts, legs stretches the legs."""
    points = slide(base()[0].copy(), sliders) * DECIMETRE
    weights, names = bone_weights()
    at = joints(points)
    def children(root):
        found = {root}
        grown = True
        while grown:
            more = {n for n in names if rig()['bones'][n]['parent'] in found} - found
            grown = bool(more)
            found |= more
        return [names.index(n) for n in found]
    def scale(root, amount):
        share = weights[:, children(root)].sum(axis=1)[:, None]
        centre = at[f'{root}____head']
        points[:] += (points - centre) * (amount - 1) * share
    scale('head', head)
    for side in 'LR':
        scale(f'wrist.{side}', hands)
        scale(f'foot.{side}', feet)
    hip = at['upperleg01.L____head'][1]
    low = points[:, 1] < hip
    points[low, 1] = hip + (points[low, 1] - hip) * legs
    points[:, 1] -= points[body_rows()][:, 1].min()
    for side, amount in zip('LR', curl):
        curl_fingers(points, side, amount, min(1, amount * 1.1))
    return points


@lru_cache(maxsize=1)
def body_rows():
    return np.array(sorted({i for corners, _ in base()[2]['body'] for i in corners}))
