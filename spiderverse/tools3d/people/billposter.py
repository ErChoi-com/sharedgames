"""The billposter: a lanky man in a paper-coloured coat with scraps of his own posters, a straw hat and a paste brush."""
import numpy as np

import cloth
from dressing import Person, rgb
from people import PEOPLE

NEWS, BLUE, TOMATO, WOOD = '#dccba4', '#46597e', '#cf3626', '#80593a'


def dress():
    me = Person(PEOPLE['billposter'])
    me.sneakers(size=1.20, colours={'brick': '#6d432b', 'wood': '#2a201c', 'paper': '#8c5c3a', 'parchment': '#d8bf92'})
    legs = me.trousers(top=0.06, bottom=0.150, loose=0.016, grow=0.08)
    coat = me.jacket(hem=0.075, loose=0.020, full=0.016, sleeve=0.022, grow=0.09, hold=0.95, cuff=0.03)
    skirt = me.skirt(0.115, me.joint('lowerleg01.L')[1] + 0.13, loose=0.018, flare=0.045)
    me.hem(legs, width=0.045, out=0.007)
    me.tuck(legs, me.joint('lowerleg01.L')[1] + 0.13)
    me.hem(coat, out=0.005)
    me.hem(skirt, out=0.004)
    me.add('trousers', legs, rgb(BLUE), 'cloth', 0.16, 'groups')
    me.add('coat', coat, rgb(NEWS), 'cloth', 0.10, 'groups')
    me.add('skirt', skirt, rgb(NEWS), 'cloth', 0.11, 'groups')
    body, lower = cloth.tree(coat), cloth.tree(skirt)
    bottom = me.joint('lowerleg01.L')[1] + 0.14
    me.add('flap', cloth.ribbon('flap', lower, [[0, t, 0.4] for t in np.linspace(bottom, me.hip + 0.10, 10)], 0.034, 0.002, 0.004, stiff=10, plumb=True), rgb(NEWS) * 0.86, 'cloth', 0.12, skirt)
    me.add('flap', cloth.ribbon('flap', body, [[0, t, 0.4] for t in np.linspace(me.hip + 0.12, me.neck - 0.02, 12)], 0.034, 0.002, 0.004, stiff=16, plumb=True), rgb(NEWS) * 0.86, 'cloth', 0.12, coat)
    # Old posters, pasted on.
    for surface, holder, at, size, turn, colour in (
        (lower, skirt, [0.145, me.hip - 0.10, 0.25], (0.15, 0.19), 0.15, TOMATO), (lower, skirt, [0.150, me.hip - 0.075, 0.25], (0.075, 0.075), 0.15, '#f3e3b8'), (lower, skirt, [-0.140, me.hip - 0.14, 0.25], (0.13, 0.12), -0.2, BLUE),
        (body, coat, [-0.105, me.neck - 0.20, 0.25], (0.12, 0.14), -0.12, BLUE), (body, coat, [-0.105, me.neck - 0.19, 0.25], (0.065, 0.040), -0.12, '#f3e3b8'), (body, coat, [0.0, me.neck - 0.22, -0.25], (0.22, 0.28), 0.08, TOMATO), (body, coat, [0.02, me.neck - 0.20, -0.25], (0.12, 0.10), 0.08, '#f3e3b8'),
    ):
        inner = min(size) < 0.08 or size == (0.12, 0.10)
        me.add('poster', cloth.patch('poster', surface, at, size, 0.010 if inner else 0.004, 0.002, turn=turn), rgb(colour), 'paper', 0.15 if inner else 0.14, holder)
    me.belt([coat, skirt], 0.095, 0.040, '#5a3a26', '#c9ccd2')
    n = me.joint('neck02')
    ring = [[np.sin(a) * 0.096, n[1] - 0.004 - 0.024 * np.cos(a), n[2] - 0.010 + np.cos(a) * (0.112 if np.cos(a) > 0 else 0.098)] for a in np.linspace(0, 2 * np.pi, 16, endpoint=False)]
    me.add('scarf', cloth.scarf('scarf', ring, wide=0.026, seed=4), rgb(TOMATO), 'cloth', 0.36, 'chest')
    knot = np.array([0.0, n[1] - 0.034, n[2] + 0.118])
    me.piece('knot', cloth.bag('knot', knot, (0.040, 0.034, 0.030), soft=0.7), TOMATO, 'cloth', 0.37, 'chest')
    for s in (1, -1):
        me.piece('tail', cloth.bag('tail', knot + [s * 0.020, -0.048, 0.006], (0.032, 0.090, 0.012), soft=0.4), TOMATO, 'cloth', 0.38, 'chest')
    me.skin(lambda p: (p[:, 1] < me.neck - 0.03) & ~((me.arm > 0.5) & (np.abs(p[:, 0]) > me.wrist[0] - 0.07)) & ~((p[:, 1] > 0.165) & (p[:, 1] < 0.24) & (me.arm < 0.5)))
    me.eyes()
    me.brows(thick=0.0100, arch=0.013, slant=-0.004)
    me.hat('#d9b365', TOMATO, brim=0.062, high=0.092, curve=0.014)
    eye = me.eye

    def bare(p):
        x, up, z = abs(p[0]), p[1] - eye[1], p[2]
        if z > 0.072:
            return True
        return up > 0.080 or up < -0.055 or (up < 0.028 and x > 0.080 and z > -0.004)

    def comb(root, pick):
        way = np.array([root[0] * 9, 0.1 + pick.normal(0, 0.4), (root[2] - eye[2] + 0.085) * 9 + pick.normal(0, 0.3)])
        return {'way': way + [0, -0.8, 0], 'length': 0.055 + 0.03 * pick.random(), 'width': 0.013, 'thick': 0.009, 'rise': 0.9, 'fall': 0.3, 'stand': 0.012, 'curl': (0.011, 1.3), 'steps': 13}
    me.hair(bare, comb, 330, ('#22141c', '#5f3a34'))
    at, bar, _ = me.grip('R')
    me.piece('handle', cloth.rod('handle', at - bar * 0.22, at + bar * 0.15, 0.010, 0.012), WOOD, 'wood', 0.44, 'handR')
    me.piece('ferrule', cloth.rod('ferrule', at + bar * 0.145, at + bar * 0.185, 0.026, 0.034), '#a9b2ba', 'metal', 0.45, 'handR')
    me.piece('bristles', cloth.rod('bristles', at + bar * 0.183, at + bar * 0.265, 0.033, 0.040), '#f1e8d6', 'hair', 0.46, 'handR')
    return me
