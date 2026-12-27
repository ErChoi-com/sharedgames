"""The lamplighter: tall, old and gaunt, in a long green coat with a shoulder cape, a brimmed hat and a lantern."""
import numpy as np

import cloth
from dressing import Person, rgb
from people import PEOPLE

GREEN, BROWN, BRASS = '#235b49', '#4a2f22', '#d9a63c'


def dress():
    me = Person(PEOPLE['lamplighter'])
    me.sneakers(size=1.16, colours={'brick': '#3b2519', 'wood': '#1f1715', 'paper': '#563623', 'parchment': '#8a6440'})
    legs = me.trousers(top=0.06, bottom=0.125, loose=0.014, grow=0.07)
    coat = me.jacket(hem=0.075, loose=0.020, full=0.012, sleeve=0.016, grow=0.08, hold=0.95)
    skirt = me.skirt(0.115, me.joint('lowerleg01.L')[1] - 0.13, loose=0.020, flare=0.055)
    cape = me.cape()
    me.hem(legs)
    me.tuck(legs, me.joint('lowerleg01.L')[1] - 0.13)
    me.hem(coat, width=0.05, out=0.006)
    me.hem(skirt, width=0.03, out=0.004)
    me.hem(cape, width=0.022, out=0.004)
    me.add('trousers', legs, rgb(BROWN) * 0.8, 'cloth', 0.16, 'groups')
    me.add('coat', coat, rgb(GREEN), 'cloth', 0.10, 'groups')
    me.add('skirt', skirt, rgb(GREEN), 'cloth', 0.11, 'groups')
    me.add('cape', cape, rgb(GREEN) * 1.12, 'cloth', 0.13, 'groups')
    low = me.joint('lowerleg01.L')[1] - 0.12
    me.add('flap', cloth.ribbon('flap', cloth.tree(skirt), [[0.012, t, 0.4] for t in np.linspace(low, me.hip + 0.10, 14)], 0.038, 0.002, 0.004, stiff=10, plumb=True), rgb(GREEN) * 0.8, 'cloth', 0.12, skirt)
    front = cloth.tree(coat, cape)
    me.add('flap', cloth.ribbon('flap', front, [[0.012, t, 0.4] for t in np.linspace(me.hip + 0.13, me.neck - 0.02, 12)], 0.038, 0.002, 0.004, stiff=16, plumb=True), rgb(GREEN) * 0.8, 'cloth', 0.12, coat)
    for t in (0.28, 0.52, 0.76, 0.93):
        y = me.hip + 0.12 + (me.neck - me.hip - 0.14) * t
        at, out = cloth.on(front, [0.012, y, 0.2])
        me.piece('button', cloth.rod('button', at + out * 0.004, at + out * 0.013, 0.0105), BRASS, 'metal', 0.26, 'chest')
    for x in (0.125, -0.125):
        me.add('pocket-flap', cloth.patch('pocket-flap', cloth.tree(skirt), [x, me.hip - 0.06, 0.4], (0.125, 0.045), 0.006, 0.005), rgb(GREEN) * 0.8, 'cloth', 0.14, skirt)
    me.belt([coat, skirt], 0.095, 0.052, BROWN, BRASS)
    me.skin(lambda p: (p[:, 1] < me.neck - 0.03) & ~((me.arm > 0.5) & (np.abs(p[:, 0]) > me.wrist[0] - 0.05)))
    me.eyes()
    me.brows(thick=0.0140, arch=0.009, slant=0.004)
    me.hat(BROWN, '#241712', brim=0.095, high=0.115)
    eye, mouth = me.eye, me.eye[1] - 0.095

    def side_hair(p):
        x, up, z = abs(p[0]), p[1] - eye[1], p[2]
        return up > 0.078 or up < -0.070 or z > 0.068 or (up < 0.030 and x > 0.078 and z > -0.004)
    white = ('#9a9ca8', '#e2e3ea')
    me.hair(side_hair, lambda root, pick: {'way': [pick.normal(0, 0.1), -1, -0.6], 'length': 0.045 + 0.02 * pick.random(), 'width': 0.012, 'thick': 0.006, 'rise': 0.3, 'fall': 0.3, 'stand': 0.003}, 260, white)

    def beard(p):          # a moustache and a pointed tuft on the chin
        x, up, z = abs(p[0]), p[1] - mouth, p[2] - eye[2]
        return z > -0.05 and ((0.006 < up < 0.026 and x < 0.034) or (-0.075 < up < -0.022 and x < 0.024))

    def comb(root, pick):
        s = 1 if root[0] > 0 else -1
        if root[1] > mouth:
            return {'way': [s, -0.55 + pick.normal(0, 0.08), 0], 'length': 0.050 + 0.018 * pick.random(), 'width': 0.010, 'thick': 0.006, 'rise': 0.45, 'fall': 0.35, 'stand': 0.004}
        return {'way': [-root[0] * 14, -1, 0.35], 'length': 0.060 + 0.02 * pick.random(), 'width': 0.012, 'thick': 0.007, 'rise': 0.5, 'fall': 0.7, 'stand': 0.004}
    me.beard(beard, comb, 170, white)
    # The lantern hangs in line with the fingers, which point down in every stand.
    at, bar, down = me.grip('L')
    me.piece('ring', cloth.rod('ring', at - bar * 0.045, at + bar * 0.045, 0.005), '#2d2a30', 'metal', 0.44, 'handL')
    for s in (1, -1):
        me.piece('wire', cloth.rod('wire', at + bar * 0.045 * s, at + bar * 0.045 * s + down * 0.085, 0.003), '#2d2a30', 'metal', 0.44, 'handL')
    for start, end, r, r2, colour, made, glow in ((0.080, 0.098, 0.030, 0.056, '#2d2a30', 'metal', 0), (0.098, 0.106, 0.060, 0.060, BRASS, 'metal', 0), (0.106, 0.196, 0.043, 0.043, '#ffd070', 'glass', 1), (0.196, 0.206, 0.060, 0.060, BRASS, 'metal', 0), (0.206, 0.222, 0.054, 0.048, '#2d2a30', 'metal', 0)):
        me.piece('lantern', cloth.rod('lantern', at + down * start, at + down * end, r, r2, sides=20), colour, made, 0.42 + 0.01 * glow, 'handL', glow=glow)
    other = np.cross(bar, down)
    for a in np.linspace(0, 2 * np.pi, 5)[:4] + np.pi / 4:
        leg = (bar * np.cos(a) + other * np.sin(a)) * 0.052
        me.piece('post', cloth.rod('post', at + leg + down * 0.10, at + leg + down * 0.20, 0.0045), '#2d2a30', 'metal', 0.44, 'handL')
    return me
