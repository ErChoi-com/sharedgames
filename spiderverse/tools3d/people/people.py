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

SKATER = {
    'sliders': {
        **macro('female', {'young': 0.86, 'child': 0.14}, {'african': 0.80, 'asian': 0.10, 'caucasian': 0.10}, muscle=0.15, weight=-0.45, height=0.35, ideal=0.8),
        **pairs({
            'eyes/*-eye-scale-incr': 1.05, 'eyes/*-eye-height2-incr': 0.35, 'cheek/*-cheek-bones-incr': 0.9, 'chin/chin-width-decr': 0.3, 'chin/chin-prominent-incr': 0.3,
            'mouth/mouth-scale-horiz-incr': 0.4, 'mouth/mouth-upperlip-volume-incr': 0.3, 'mouth/mouth-lowerlip-volume-incr': 0.3, 'nose/nose-point-up': 0.4, 'neck/neck-scale-vert-incr': 0.4,
        }),
    },
    'shape': {'head': 1.17, 'hands': 1.12, 'feet': 1.12, 'legs': 1.16, 'curl': (0.35, 0.35)},
    'look': {'skin': '#7d4a33', 'lips': '#8a3038', 'blush': '#a03c2c', 'brows': '#120e1e', 'iris': '#a8691f', 'lashes': 'full'},
}

MECHANIC = {
    'sliders': {
        **macro('male', {'young': 0.65, 'old': 0.35}, {'caucasian': 0.75, 'asian': 0.10, 'african': 0.15}, muscle=0.70, weight=0.70, height=0.05, ideal=0.2),
        **pairs({
            'eyes/*-eye-scale-incr': 0.6, 'nose/nose-scale-horiz-incr': 0.6, 'nose/nose-scale-depth-incr': 0.5, 'nose/nose-volume-incr': 0.4, 'chin/chin-width-incr': 0.5, 'chin/chin-prominent-incr': 0.4,
            'ears/*-ear-scale-incr': 0.4, 'neck/neck-scale-horiz-incr': 0.4, 'torso/torso-vshape-incr': 0.3, 'eyebrows/eyebrows-trans-forward': 0.7, 'torso/torso-scale-horiz-incr': 0.35,
        }),
    },
    'shape': {'head': 1.12, 'hands': 1.24, 'feet': 1.18, 'legs': 0.98, 'curl': (0.35, 0.95)},
    'look': {'skin': '#c18a68', 'lips': '#a05c50', 'blush': '#cc5238', 'brows': '#3a2620', 'iris': '#4a6f94'},
}

LAMPLIGHTER = {
    'sliders': {
        **macro('male', {'old': 0.72, 'young': 0.28}, {'caucasian': 0.85, 'asian': 0.15}, muscle=-0.05, weight=-0.70, height=0.70, ideal=0.3),
        **pairs({
            'eyes/*-eye-scale-incr': 0.55, 'nose/nose-scale-depth-incr': 0.8, 'nose/nose-scale-vert-incr': 0.6, 'nose/nose-hump-incr': 0.6, 'cheek/*-cheek-bones-incr': 1.0, 'cheek/*-cheek-volume-decr': 0.8,
            'chin/chin-prominent-incr': 0.6, 'chin/chin-height-incr': 0.4, 'eyebrows/eyebrows-trans-forward': 0.7, 'ears/*-ear-scale-incr': 0.6, 'head/head-scale-vert-incr': 0.4,
        }),
    },
    'shape': {'head': 1.13, 'hands': 1.16, 'feet': 1.12, 'legs': 1.10, 'curl': (0.95, 0.35)},
    'look': {'skin': '#bd8a6c', 'lips': '#96564c', 'blush': '#c0503a', 'brows': '#8d8f98', 'iris': '#8a6a2a'},
}

BILLPOSTER = {
    'sliders': {
        **macro('male', {'young': 0.88, 'child': 0.12}, {'caucasian': 0.60, 'african': 0.30, 'asian': 0.10}, muscle=-0.05, weight=-0.80, height=0.55),
        **pairs({
            'eyes/*-eye-scale-incr': 1.0, 'eyes/*-eye-height2-incr': 0.4, 'nose/nose-scale-depth-incr': 0.9, 'nose/nose-scale-vert-incr': 0.4, 'nose/nose-point-up': 0.6, 'cheek/*-cheek-bones-incr': 0.7, 'cheek/*-cheek-volume-decr': 0.5,
            'chin/chin-width-decr': 0.5, 'chin/chin-prominent-incr': 0.4, 'mouth/mouth-scale-horiz-incr': 0.7, 'ears/*-ear-wing-incr': 0.8, 'ears/*-ear-scale-incr': 0.4, 'torso/torso-scale-horiz-decr': 0.3, 'neck/neck-scale-vert-incr': 0.5,
        }),
    },
    'shape': {'head': 1.18, 'hands': 1.16, 'feet': 1.18, 'legs': 1.12, 'curl': (0.35, 0.95)},
    'look': {'skin': '#c08058', 'lips': '#a1564a', 'blush': '#d0553a', 'brows': '#20141c', 'iris': '#6a4a24'},
}

PEOPLE = {'courier': COURIER, 'skater': SKATER, 'mechanic': MECHANIC, 'lamplighter': LAMPLIGHTER, 'billposter': BILLPOSTER}
