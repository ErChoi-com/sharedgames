"""The skater: a roller-rink dancer in a short open jacket, with headphones and long legs on wheels."""
import numpy as np

import cloth
from dressing import Person, rgb
from people import PEOPLE

BRICK, PLUM, MUSTARD, CREAM = '#c8402c', '#33264a', '#f0ae2a', '#f1e8d6'
WHEEL = 0.031


def dress():
    me = Person(PEOPLE['skater'])
    me.sneakers(size=1.10, colours={'brick': PLUM, 'wood': '#5a5568', 'paper': CREAM, 'parchment': BRICK})
    legs = me.trousers(top=0.10, bottom=0.125, loose=0.006, grow=0.05, bend=0.2)
    shirt = me.shirt(low=0.085)
    jacket = me.jacket(hem=0.075, loose=0.020, full=0.022, sleeve=0.030, grow=0.10, hold=0.85, open_=0.055)
    me.hem(legs, out=0.002)
    me.hem(shirt, out=0.002)
    me.hem(jacket, width=0.040, out=0.004)
    me.add('leggings', legs, rgb(PLUM), 'cloth', 0.16, 'groups')
    me.add('shirt', shirt, rgb(CREAM), 'cloth', 0.09, 'groups')
    trim = (cloth.spread(jacket, cloth.rim_distance(jacket)) < 0.045)[:, None]
    me.add('jacket', jacket, np.where(trim, rgb(PLUM), rgb(BRICK)), 'cloth', 0.10, 'groups')
    skin = cloth.tree(jacket)
    for x, tilt in ((0.105, -0.35), (-0.105, 0.35)):
        me.add('pocket', cloth.patch('pocket', skin, [x, me.hip + 0.19, 0.3], (0.012, 0.085), 0.003, 0.003, turn=tilt), rgb(PLUM), 'cloth', 0.13, jacket)
    me.belt([legs, shirt], 0.082, 0.030, MUSTARD, '#d8d4c8')
    for side, s in (('L', 1), ('R', -1)):
        foot = me.joint('foot.L') * [s, 1, 1]
        plate = cloth.bag('plate', np.array([foot[0] + s * 0.012, -0.004, foot[2] + 0.075]), (0.050, 0.014, 0.215), turn=s * 0.157, soft=0.05)
        me.piece(f'plate{side}', plate, '#8d8a9c', 'metal', 0.28, f'foot{side}')
        for z in (-0.005, 0.150):
            for x in (-0.034, 0.034):
                turn = s * 0.157
                at = np.array([foot[0] + s * 0.012 + x * np.cos(turn) + z * np.sin(turn), -0.012 - WHEEL, foot[2] - x * np.sin(turn) + z * np.cos(turn)])
                half = np.array([np.cos(turn), 0, -np.sin(turn)]) * 0.014
                me.piece(f'wheel{side}', cloth.rod('wheel', at - half, at + half, WHEEL), MUSTARD, 'rubber', 0.30, f'foot{side}')
                me.piece(f'hub{side}', cloth.rod('hub', at - half * 1.15, at + half * 1.15, WHEEL * 0.4), PLUM, 'metal', 0.31, f'foot{side}')
    me.sole = 0.012 + 2 * WHEEL
    me.skin(lambda p: (p[:, 1] < me.neck - 0.07) & ~((me.arm > 0.5) & (np.abs(p[:, 0]) > me.wrist[0] - 0.05)))
    me.eyes()
    me.brows(thick=0.0080, arch=0.010, slant=0.014)

    def bare(p):
        x, up, z = abs(p[0]), p[1] - me.eye[1], p[2]
        if z > 0.030:
            return up < 0.074 - x * x * 3.5 - max(0, 0.075 - z) * 1.1
        return up < -0.030 or (up < 0.028 and x > 0.074 and z > -0.004)
    knot = np.array([0, me.eye[1] + 0.128, me.eye[2] - 0.190])

    def comb(root, pick):            # all pulled back tight to the ponytail
        away = knot - root
        return {'way': away, 'length': min(0.17, np.linalg.norm(away) * 1.05), 'width': 0.017, 'thick': 0.006, 'rise': 0.10, 'fall': 0.0, 'stand': 0.003}
    me.hair(bare, comb, 520, ('#14122c', '#3c4a86'), cap=0.005)
    tie = [knot + [0, 0.004, 0.012], knot + [0, 0.018, -0.022]]
    me.piece('tie', cloth.rod('tie', *tie, 0.030), BRICK, 'cloth', 0.61, 'head', head=1)
    # Headphones: a band over the skull, a cup on each ear.
    ear = me.eye[1] - 0.012
    band = []
    for t in np.linspace(0, np.pi, 17):
        reach = 0.112 if abs(np.cos(t)) > 0.9 else 0.115
        band.append([np.cos(t) * reach, ear + np.sin(t) * (max(me.points[:, 1]) - ear + 0.022), me.eye[2] - 0.095])
    band = np.array(band)
    rows = []
    for i, p in enumerate(band):
        way = np.gradient(band, axis=0)[i]
        out = np.cross(way / np.linalg.norm(way), [0, 0, 1])
        rows.append(np.array([p + out * a * 0.005 + np.array([0, 0, 1]) * b * 0.013 for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))]))
    me.piece('band', cloth.rings('band', rows), '#4b4660', 'metal', 0.66, 'head', head=1)
    for s in (1, -1):
        at = np.array([s * 0.100, ear, me.eye[2] - 0.095])
        me.piece('pad', cloth.rod('pad', at - [s * 0.012, 0, 0], at + [s * 0.012, 0, 0], 0.041, sides=24), '#2a2438', 'leather', 0.67, 'head', head=1)
        me.piece('cup', cloth.rod('cup', at + [s * 0.010, 0, 0], at + [s * 0.030, 0, 0], 0.036, 0.030, sides=24), MUSTARD, 'metal', 0.68, 'head', head=1)
        me.piece('dot', cloth.rod('dot', at + [s * 0.028, 0, 0], at + [s * 0.033, 0, 0], 0.017, sides=20), PLUM, 'metal', 0.69, 'head', head=1)
    return me
