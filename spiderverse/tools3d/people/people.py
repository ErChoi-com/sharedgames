"""Who the people are, as sliders."""
from human import macro

def pairs(sliders):
    return {name.replace('*', side): amount for name, amount in sliders.items() for side in ('lr' if '*' in name else 'l')}


COURIER = {
    'sliders': {
        **macro('male', {'young': 0.76, 'child': 0.24}, {'asian': 0.55, 'caucasian': 0.25, 'african': 0.20}, muscle=0.05, weight=-0.55, height=0.35),
        **pairs({
            'eyes/*-eye-scale-incr': 1.25, 'eyes/*-eye-height2-incr': 0.55, 'cheek/*-cheek-bones-incr': 1.0, 'cheek/*-cheek-inner-decr': 0.3, 'cheek/*-cheek-volume-decr': 0.6,
            'chin/chin-width-decr': 0.25, 'chin/chin-prominent-incr': 0.5, 'nose/nose-scale-depth-incr': 0.45, 'nose/nose-scale-vert-incr': 0.25, 'eyebrows/eyebrows-trans-forward': 0.4, 'chin/chin-bones-incr': 0.6, 'head/head-fat-decr': 0.5, 'nose/nose-point-up': 0.4, 'nose/nose-width2-decr': 0.2,
            'mouth/mouth-scale-horiz-incr': 0.35, 'ears/*-ear-scale-incr': 0.3, 'ears/*-ear-wing-incr': 0.35, 'neck/neck-scale-horiz-decr': 0.35, 'torso/torso-vshape-incr': 0.15, 'torso/torso-scale-horiz-decr': 0.35,
        }),
    },
    'shape': {'head': 1.20, 'hands': 1.16, 'feet': 1.18, 'legs': 1.09, 'curl': (0.92, 0.35)},
    'look': {'skin': '#b4754d', 'lips': '#9c4f45', 'blush': '#d0573f', 'brows': '#1a1428', 'iris': '#2f8f86'},
}

PEOPLE = {'courier': COURIER}
