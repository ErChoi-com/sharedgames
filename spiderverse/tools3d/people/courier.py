"""The courier: a lanky bike messenger in a yellow jacket that is one size too big."""
import numpy as np

import cloth
from dressing import Person, rgb
from human import smooth
from people import PEOPLE

OCHRE, NAVY, RED = '#e6a01f', '#262c4c', '#c22a28'


def dress():
    me = Person(PEOPLE['courier'])
    me.sneakers(size=1.20, colours={'brick': '#2b3158', 'wood': '#c79a5b', 'paper': '#f2ecdf', 'parchment': '#dcd2bd'})
    jeans = me.trousers(bottom=0.135, loose=0.030)
    jacket = me.jacket()
    me.hem(jeans, out=0.003)
    me.hem(jacket, out=0.0045)
    me.add('jeans', jeans, rgb(NAVY), 'cloth', 0.16, 'groups')
    me.add('jacket', jacket, rgb(OCHRE), 'cloth', 0.10, 'groups')
    skin, low = cloth.tree(jacket), me.hip - 0.055
    y = lambda t: low + (me.neck - low) * t
    front = lambda x, t: [x, y(t), 0.4]
    deep = rgb(OCHRE) * [0.84, 0.76, 0.6]
    me.add('flap', cloth.ribbon('flap', skin, [front(0, t) for t in np.linspace(0.02, 1.0, 14)], 0.034, 0.002, 0.004, stiff=12, plumb=True), deep * 1.06, 'cloth', 0.12, jacket)
    for x in (0.088, -0.088):
        me.add('pocket', cloth.patch('pocket', skin, front(x, 0.21), (0.105, 0.110)), rgb(OCHRE) * 0.96, 'cloth', 0.13, jacket)
        me.add('pocket-flap', cloth.patch('pocket-flap', skin, front(x, 0.31), (0.112, 0.038), 0.011), deep, 'cloth', 0.14, jacket)
    me.add('chest-pocket', cloth.patch('chest-pocket', skin, front(0.078, 0.70), (0.074, 0.080)), rgb(OCHRE) * 0.96, 'cloth', 0.13, jacket)
    strap = [[0.17, y(0.04), 0.06], [0.13, y(0.2), 0.16], [0.05, y(0.46), 0.17], [-0.05, y(0.72), 0.15], [-0.105, y(0.95), 0.06], [-0.108, y(1.0), 0], [-0.09, y(0.88), -0.09], [-0.01, y(0.6), -0.12], [0.09, y(0.3), -0.10], [0.165, y(0.08), -0.05]]
    dressed = cloth.tree(jacket, *[p['item'] for p in me.parts if p['name'] in ('flap', 'pocket', 'pocket-flap', 'chest-pocket')])
    me.add('strap', cloth.ribbon('strap', dressed, strap, 0.040, 0.009, 0.006, closed=True, stiff=30), rgb(NAVY), 'leather', 0.20, jacket)
    centre = np.array([0.225, y(-0.10), -0.015])
    me.add('bag', cloth.bag('bag', centre, (0.085, 0.200, 0.270), turn=0.10), rgb(NAVY) * 1.15, 'leather', 0.22, 'hips')
    side = cloth.tree(me.parts[-1]['item'])
    me.add('bag-flap', cloth.patch('bag-flap', side, centre + [0.2, 0.040, 0], (0.262, 0.120), 0.004, 0.006), rgb(NAVY) * 1.4, 'leather', 0.23, 'hips')
    me.add('buckle', cloth.patch('buckle', side, centre + [0.2, -0.022, 0.02], (0.026, 0.034), 0.012, 0.005), rgb('#d8d4c8'), 'metal', 0.25, 'hips')
    n = me.joint('neck02')
    ring = [[np.sin(a) * 0.090, n[1] - 0.006 - 0.026 * np.cos(a), n[2] - 0.010 + np.cos(a) * (0.108 if np.cos(a) > 0 else 0.095)] for a in np.linspace(0, 2 * np.pi, 16, endpoint=False)]
    me.add('scarf', cloth.scarf('scarf', ring), rgb(RED), 'cloth', 0.36, 'chest')
    me.skin(lambda p: (p[:, 1] < me.neck - 0.03) & ~((me.arm > 0.5) & (np.abs(p[:, 0]) > me.wrist[0] - 0.05)))
    me.eyes()
    me.brows()

    def bare(p):
        x, up, z = abs(p[0]), p[1] - me.eye[1], p[2]
        if z > 0.075:
            return up < 0.066 - x * x * 3.5
        if z > 0.030:
            return up < 0.066 - x * x * 3.5 - (0.075 - z) * 1.3
        return up < -0.050 or (up < 0.026 and x > 0.080 and z > -0.004)

    def comb(root, pick):
        top = smooth(0.050, 0.100, root[1] - me.eye[1])
        if top > 0.3:       # long on top, thrown forward and to one side
            return {'way': [-0.6 - root[0] * 3 + pick.normal(0, 0.28), 0, 0.75 + pick.normal(0, 0.32)], 'length': 0.070 + 0.050 * pick.random() + 0.015 * top, 'width': 0.018 + 0.010 * pick.random(),
                    'thick': 0.008, 'rise': 1.05, 'fall': 0.9, 'stand': 0.016 * top}
        return {'way': [pick.normal(0, 0.12), -1, -0.55 + pick.normal(0, 0.15)], 'length': 0.026 + 0.018 * pick.random(), 'width': 0.012, 'thick': 0.005, 'rise': 0.35, 'fall': 0.3, 'stand': 0.002}
    me.hair(bare, comb, 680, ('#1d1830', '#5a5178'))
    return me
