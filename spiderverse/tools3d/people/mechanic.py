"""The mechanic: broad and heavy, in a boiler suit with rolled sleeves, braces, a wool hat and a beard."""
import numpy as np

import cloth
from dressing import Person, rgb
from people import PEOPLE

BLUE, LEATHER, RUST, STEEL = '#4f6a88', '#5c3722', '#d2552a', '#a9b2ba'


def dress():
    me = Person(PEOPLE['mechanic'])
    me.sneakers(size=1.24, colours={'brick': '#6b4028', 'wood': '#2c2320', 'paper': '#84512f', 'parchment': '#d0b084'})
    legs = me.trousers(top=0.10, bottom=0.125, loose=0.032, grow=0.09)
    top = me.jacket(hem=0.075, loose=0.016, full=0.022, sleeve=0.020, grow=0.09, cuff=0.175, hold=0.9)
    me.hem(legs, out=0.004)
    me.hem(top, width=0.045, out=0.006)
    me.add('trousers', legs, rgb(BLUE) * 0.92, 'cloth', 0.16, 'groups')
    me.add('shirt', top, rgb(BLUE), 'cloth', 0.10, 'groups')
    skin, low = cloth.tree(top), me.hip + 0.075
    y = lambda t: low + (me.neck - low) * t
    deep = rgb(BLUE) * 0.72
    me.add('flap', cloth.ribbon('flap', skin, [[0, y(t), 0.4] for t in np.linspace(0.04, 0.97, 14)], 0.030, 0.002, 0.003, stiff=12, plumb=True), deep, 'cloth', 0.12, top)
    for x in (0.115, -0.115):
        me.add('pocket', cloth.patch('pocket', skin, [x, y(0.60), 0.4], (0.095, 0.100)), rgb(BLUE) * 0.94, 'cloth', 0.13, top)
        me.add('pocket-flap', cloth.patch('pocket-flap', skin, [x, y(0.71), 0.4], (0.102, 0.034), 0.010), deep, 'cloth', 0.14, top)
    dressed = cloth.tree(top, *[p['item'] for p in me.parts if 'pocket' in p['name'] or p['name'] == 'flap'])
    for s in (1, -1):
        path = [[s * 0.105, y(0.0), 0.3], [s * 0.115, y(0.35), 0.3], [s * 0.120, y(0.7), 0.25], [s * 0.120, y(0.93), 0.10], [s * 0.118, y(0.98), -0.03], [s * 0.100, y(0.8), -0.25], [s * 0.060, y(0.4), -0.3], [s * 0.045, y(0.02), -0.3]]
        me.add('brace', cloth.ribbon('brace', dressed, path, 0.040, 0.010, 0.005, stiff=22), rgb(LEATHER), 'leather', 0.20, top)
        me.add('clip', cloth.patch('clip', cloth.tree(me.parts[-1]['item']), [s * 0.107, y(0.10), 0.4], (0.044, 0.030), 0.003, 0.004), rgb('#d9b45a'), 'metal', 0.25, top)
    me.belt([legs, top], 0.082, 0.050, LEATHER, '#d9b45a')
    me.skin(lambda p: (p[:, 1] < me.neck - 0.03) & ~((me.arm > 0.5) & (np.abs(p[:, 0]) > me.elbow[0] + 0.005)))
    me.eyes()
    me.brows(thick=0.0150, arch=0.004, slant=0.006, lift=0.0205)
    me.beanie(RUST)
    eye, mouth = me.eye, me.eye[1] - 0.090

    def side_hair(p):
        x, up, z = abs(p[0]), p[1] - eye[1], p[2]
        return up > 0.075 or up < -0.045 or z > 0.070 or (up < 0.028 and x > 0.082 and z > -0.004)
    me.hair(side_hair, lambda root, pick: {'way': [0, -1, -0.5], 'length': 0.022, 'width': 0.010, 'thick': 0.005, 'rise': 0.2, 'fall': 0.2}, 160, ('#2c1c18', '#6b4532'))

    def beard(p):
        x, up, z = abs(p[0]), p[1] - mouth, p[2] - eye[2]
        if z < -0.085 or up < -0.075:
            return False
        if abs(up) < 0.0125 and x < 0.030:
            return False                              # the lips
        line = -0.004 + 0.060 * (x / 0.075) ** 2 if x > 0.030 else 0.026
        return up < line and (x > 0.004 or up < 0.024)

    def comb(root, pick):
        return {'way': [root[0] * 5 + pick.normal(0, 0.15), -1, 0.25], 'length': 0.024 + 0.022 * pick.random() + 0.016 * (root[1] < mouth - 0.03), 'width': 0.011, 'thick': 0.006, 'rise': 0.55, 'fall': 0.5, 'stand': 0.005}
    me.beard(beard, comb, 420, ('#33211b', '#7a5038'))
    # A spanner in the right hand.
    at, bar, _ = me.grip('R')
    me.piece('spanner', cloth.rod('spanner', at - bar * 0.05, at + bar * 0.215, 0.0095, 0.012), STEEL, 'metal', 0.44, 'handR')
    side = np.cross(bar, [0, 0, 1.0])
    side /= np.linalg.norm(side)
    end = at + bar * 0.225
    me.piece('jaw', cloth.rod('jaw', end - np.cross(bar, side) * 0.009, end + np.cross(bar, side) * 0.009, 0.026), STEEL, 'metal', 0.44, 'handR')
    for s in (1, -1):
        me.piece('tooth', cloth.rod('tooth', end + side * s * 0.018, end + side * s * 0.021 + bar * 0.048, 0.012, 0.009), STEEL, 'metal', 0.44, 'handR')
    return me
