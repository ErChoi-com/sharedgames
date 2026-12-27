"""Straightens a dressed body into the pose the page's skeleton rests in, and writes it as a .glb with expressions.

Every part goes with the weights of its points; colours, material and part number travel along."""
import json
import struct

import numpy as np

import human

JOINTS = ['hips', 'spine', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR']
PARENTS = {'spine': 'hips', 'chest': 'spine', 'head': 'chest', 'hips': None,
           **{f'{a}{s}': (f'{b}{s}' if b not in ('chest', 'hips') else b) for s in 'LR' for a, b in [('arm', 'chest'), ('fore', 'arm'), ('hand', 'fore'), ('leg', 'hips'), ('shin', 'leg'), ('foot', 'shin')]}}

# MakeHuman's 163 bones, gathered into the page's 16.
GATHER = [('upperarm', 'arm'), ('lowerarm', 'fore'), ('wrist', 'hand'), ('finger', 'hand'), ('metacarpal', 'hand'), ('upperleg', 'leg'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'foot')]
TRUNK = {'root': 'hips', 'pelvis.L': 'hips', 'pelvis.R': 'hips', 'spine05': 'hips', 'spine04': 'spine', 'spine03': 'spine', 'spine02': 'chest', 'spine01': 'chest',
         'breast.L': 'chest', 'breast.R': 'chest', 'clavicle.L': 'chest', 'clavicle.R': 'chest', 'shoulder01.L': 'chest', 'shoulder01.R': 'chest'}

EXPRESSIONS = {
    'determined': {'eyebrows-*-down': 0.75, 'eye-*-slit': 0.45, 'mouth-compression': 0.5, 'nose-*-elevation': 0.3},
    'shout': {'mouth-open': 1.0, 'eyebrows-*-down': 0.45, 'nose-*-elevation': 0.6, 'mouth-retraction': 0.4, 'mouth-part-later': 0.4},
    'grin': {'mouth-corner-puller': 1.15, 'mouth-part-later': 0.55, 'eye-*-slit': 0.35, 'eyebrows-*-up': 0.25},
    'worried': {'eyebrows-*-inner-up': 1.1, 'mouth-depression': 0.6, 'eye-*-opened-up': 0.3},
    'startled': {'eyebrows-*-up': 1.1, 'mouth-open': 0.65, 'eye-*-opened-up': 1.0},
    'blink': {'eye-*-closure': 1.0},
}


def gather(name):
    if name in TRUNK:
        return TRUNK[name]
    for start, joint in GATHER:
        if name.startswith(start):
            return joint + name[-1]
    return 'head'


def weights16():
    table, names = human.bone_weights()
    result = np.zeros((len(table), len(JOINTS)))
    for column, name in enumerate(names):
        result[:, JOINTS.index(gather(name))] += table[:, column]
    return result


def frame(x, y):
    x = x / np.linalg.norm(x)
    y = y - x * np.dot(x, y)
    y = y / np.linalg.norm(y)
    return np.stack([x, y, np.cross(x, y)], axis=1)


def between(a, b):
    """The smallest turn that takes direction a to b."""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    v, c = np.cross(a, b), np.dot(a, b)
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


def turned(axis, angle):
    axis = axis / np.linalg.norm(axis)
    k = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
    return np.eye(3) + np.sin(angle) * k + (1 - np.cos(angle)) * k @ k


def skeleton(points):
    """For each joint: where it is in the worn pose, where it rests, and its turn from rest to worn."""
    at = human.joints(points)
    j = lambda name: at[f'{name}____head']
    worn = {'hips': (j('upperleg01.L') + j('upperleg01.R')) / 2, 'spine': j('spine04'), 'chest': j('spine02'), 'head': j('neck01')}
    rest, turn = dict(worn), {name: np.eye(3) for name in worn}
    for side, s in (('L', 1), ('R', -1)):
        shoulder, elbow, wrist = j(f'upperarm01.{side}'), j(f'lowerarm01.{side}'), j(f'wrist.{side}')
        x = np.array([s, 0, 0])
        index, little = j(f'finger2-1.{side}'), j(f'finger5-1.{side}')
        palm = np.cross(index - wrist, little - wrist) * s        # out of the back of the hand
        arm, fore = between(x, elbow - shoulder), between(x, wrist - elbow)
        full = frame((wrist - elbow) * s, palm)
        spin = fore.T @ full                                     # the roll that lays the palm down
        angle = np.arctan2(spin[2, 1], spin[1, 1])
        worn |= {f'arm{side}': shoulder, f'fore{side}': elbow, f'hand{side}': wrist}
        rest[f'arm{side}'] = shoulder
        rest[f'fore{side}'] = shoulder + x * np.linalg.norm(elbow - shoulder)
        rest[f'hand{side}'] = rest[f'fore{side}'] + x * np.linalg.norm(wrist - elbow)
        turn |= {f'arm{side}': arm @ turned(np.array([1., 0, 0]), angle * 0.25), f'fore{side}': fore @ turned(np.array([1., 0, 0]), angle * 0.7), f'hand{side}': full}
        hip, knee, ankle = j(f'upperleg01.{side}'), j(f'lowerleg01.{side}'), j(f'foot.{side}')
        low = np.array([0, -1, 0])
        worn |= {f'leg{side}': hip, f'shin{side}': knee, f'foot{side}': ankle}
        rest[f'leg{side}'] = hip
        rest[f'shin{side}'] = hip + low * np.linalg.norm(knee - hip)
        rest[f'foot{side}'] = rest[f'shin{side}'] + low * np.linalg.norm(ankle - knee)
        turn |= {f'leg{side}': between(low, knee - hip), f'shin{side}': between(low, ankle - knee), f'foot{side}': np.eye(3)}
    return worn, rest, turn


def straighten(points, normals, weights, bones, moves=()):
    """Undoes the worn pose, so that posing the page's skeleton the same way gives back exactly these points."""
    worn, rest, turn = bones
    turns = np.array([turn[name] for name in JOINTS])
    shifts = np.array([worn[name] - turn[name] @ rest[name] for name in JOINTS])
    mixed, shift = np.einsum('ij,jkl->ikl', weights, turns), weights @ shifts
    back = np.linalg.inv(mixed)
    flat = np.einsum('ikl,il->ik', back, points - shift)
    out = np.einsum('ilk,il->ik', mixed, normals)
    out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)
    return flat, out, [np.einsum('ikl,il->ik', back, move) for move in moves]


def expression_moves(count):
    """[expressions][points of the base mesh] how far each moves, in metres."""
    result = {}
    for name, sliders in EXPRESSIONS.items():
        moves = np.zeros((count, 3))
        for slider, amount in sliders.items():
            for side in ('left', 'right') if '*' in slider else ('',):
                rows, by = human.target('expression/units/caucasian/' + slider.replace('*', side))
                moves[rows] += by * amount * human.DECIMETRE
        result[name] = moves
    return result


class Glb:
    def __init__(self):
        self.data = bytearray()
        self.doc = {'asset': {'version': '2.0', 'generator': 'tools3d/people'}, 'accessors': [], 'bufferViews': [], 'meshes': [], 'nodes': [], 'skins': [], 'materials': [], 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization']}

    def put(self, values, kind, component, dtype, normalized=False, target=None, bounds=False):
        values = np.asarray(values, dtype=dtype)
        wide = {'VEC3': 3}.get(kind, 0)
        stored = values
        if wide and values.itemsize < 4:            # rows have to start at whole multiples of four bytes
            stored = np.c_[values, np.zeros(len(values), dtype=dtype)]
        self.data.extend(b'\0' * (-len(self.data) % 4))
        view = {'buffer': 0, 'byteOffset': len(self.data), 'byteLength': stored.nbytes}
        if stored is not values:
            view['byteStride'] = stored.shape[1] * stored.itemsize
        if target:
            view['target'] = target
        self.doc['bufferViews'].append(view)
        self.data.extend(stored.tobytes())
        accessor = {'bufferView': len(self.doc['bufferViews']) - 1, 'componentType': component, 'count': len(values), 'type': kind}
        if normalized:
            accessor['normalized'] = True
        if bounds:
            accessor |= {'min': values.min(axis=0).tolist(), 'max': values.max(axis=0).tolist()}
        self.doc['accessors'].append(accessor)
        return len(self.doc['accessors']) - 1

    def write(self, path):
        self.doc['buffers'] = [{'byteLength': len(self.data)}]
        text = json.dumps(self.doc, separators=(',', ':')).encode()
        text += b' ' * (-len(text) % 4)
        self.data.extend(b'\0' * (-len(self.data) % 4))
        with open(path, 'wb') as file:
            file.write(struct.pack('<III', 0x46546C67, 2, 28 + len(text) + len(self.data)))
            file.write(struct.pack('<II', len(text), 0x4E4F534A) + text)
            file.write(struct.pack('<II', len(self.data), 0x004E4942) + self.data)


def write(path, parts, bones, extras):
    """parts: [{name, points, normals, faces, weights, colours, moves, made, id, ...}], all in the worn pose."""
    glb, (worn, rest, turn) = Glb(), bones
    origin = rest['hips']
    for name in JOINTS:
        parent = PARENTS[name]
        place = rest[name] - (rest[parent] if parent else origin)
        glb.doc['nodes'].append({'name': name, 'translation': [round(float(x), 5) for x in place]})
    for i, name in enumerate(JOINTS):
        children = [k for k, other in enumerate(JOINTS) if PARENTS[other] == name]
        if children:
            glb.doc['nodes'][i]['children'] = children
    inverse = np.tile(np.eye(4), (len(JOINTS), 1, 1))
    for i, name in enumerate(JOINTS):
        inverse[i, 3, :3] = -(rest[name] - origin)
    glb.doc['skins'] = [{'joints': list(range(len(JOINTS))), 'inverseBindMatrices': glb.put(inverse.reshape(-1, 16), 'MAT4', 5126, 'f4')}]
    total = 0
    for part in parts:
        flat, normals, moves = straighten(part['points'], part['normals'], part['weights'], bones, part.get('moves', {}).values())
        order = np.argsort(-part['weights'], axis=1)[:, :4]
        strong = np.take_along_axis(part['weights'], order, axis=1)
        bytes_ = np.round(strong / strong.sum(axis=1, keepdims=True) * 255).astype(int)
        bytes_[:, 0] += 255 - bytes_.sum(axis=1)
        triangles = np.array([t for f in part['faces'] for t in ([f[0], f[k], f[k + 1]] for k in range(1, len(f) - 1))])
        total += len(triangles)
        primitive = {'attributes': {
            'POSITION': glb.put(flat - origin, 'VEC3', 5126, 'f4', target=34962, bounds=True), 'NORMAL': glb.put(np.round(normals * 127), 'VEC3', 5120, 'i1', normalized=True, target=34962),
            'COLOR_0': glb.put(np.c_[np.clip(part['colours'], 0, 1) * 255, 255 - np.clip(part['corner'], 0, 1) * 255], 'VEC4', 5121, 'u1', normalized=True, target=34962),
            'JOINTS_0': glb.put(order, 'VEC4', 5121, 'u1', target=34962), 'WEIGHTS_0': glb.put(bytes_, 'VEC4', 5121, 'u1', normalized=True, target=34962),
        }, 'indices': glb.put(triangles.ravel(), 'SCALAR', *((5123, 'u2') if len(flat) < 65535 else (5125, 'u4')), target=34963), 'material': len(glb.doc['materials'])}
        glb.doc['materials'].append({'name': part['name']})
        mesh = {'name': part['name'], 'primitives': [primitive], 'extras': part['look']}
        if moves:
            primitive['targets'] = [{'POSITION': glb.put(np.round(move * 32767), 'VEC3', 5122, 'i2', normalized=True, target=34962, bounds=True)} for move in moves]
            mesh['extras'] = {**part['look'], 'targetNames': list(part['moves'])}
        glb.doc['meshes'].append(mesh)
        glb.doc['nodes'].append({'name': part['name'], 'mesh': len(glb.doc['meshes']) - 1, 'skin': 0})
    glb.doc['scenes'] = [{'nodes': [0, *range(len(JOINTS), len(glb.doc['nodes']))], 'extras': extras}]
    glb.doc['scene'] = 0
    glb.write(path)
    return total
