"""Props made as exact solids with build123d. Original designs. Metres, z up, front towards -y, standing on z = 0.

Each function returns {ink name: solid or list of solids}. Usage: solids.py <folder out> writes <prop>/<ink>.stl.
"""
import math
import sys
from pathlib import Path

from build123d import (Align, Axis, Box, Compound, Cone, Cylinder, Edge, Plane, Polygon, Pos, RegularPolygon, Rot, Sphere, Torus,
                       chamfer, export_stl, extrude, revolve, sweep)

MISS = 0.05                 # how far a triangle edge may miss the true curve, as a share of the curve's own size
TURN = 0.45                 # most radians between two triangle edges along a curve

UPRIGHT = Rot(90, 0, 0)     # turns a shape made around z so that it goes around the y axis


def around(count, radius, shape, start=0.0, middle=(0, 0, 0)):
    """Copies of a shape on an upright circle, each turned with the circle. `shape` is made with x pointing outward."""
    return [Pos(*middle) * Rot(0, -(start + i * 360 / count), 0) * Pos(radius, 0, 0) * shape for i in range(count)]


def ring_housing(radius=1.9, sectors=12):
    """The housing of a dimension machine: a ring to walk through, with clamps, coils and a stepped foot."""
    middle_z = radius + 0.42
    middle = Pos(0, 0, middle_z)
    # The shell is a channel, open towards the middle, turned around the y axis.
    r = radius
    channel = Polygon((r - 0.22, -0.3), (r + 0.12, -0.3), (r + 0.24, -0.18), (r + 0.24, 0.18), (r + 0.12, 0.3), (r - 0.22, 0.3),
                      (r - 0.22, 0.17), (r + 0.02, 0.17), (r + 0.02, -0.17), (r - 0.22, -0.17), align=None)
    shell = middle * UPRIGHT * revolve(Plane.XZ * channel, Axis.Z)
    clamp = Box(0.6, 0.76, 0.34)
    clamp = chamfer(clamp.edges().filter_by(Axis.Y), 0.07)
    clamp -= Box(0.7, 0.36, 0.5)
    clamps = around(sectors, r, clamp, 360 / sectors / 2, (0, 0, middle_z))
    # Coils lie in the channel between the clamps, a heart of light behind them.
    winding = extrude(RegularPolygon(0.15, 10) - RegularPolygon(0.09, 10), 0.028, both=True)
    coil = [Pos(0, 0, offset) * winding for offset in (-0.1, 0, 0.1)]
    coils = [part for each in coil for part in around(sectors, r - 0.13, each, 0, (0, 0, middle_z))]
    light = middle * UPRIGHT * Torus(r - 0.06, 0.055)
    bolt = Rot(90, 0, 0) * extrude(RegularPolygon(0.045, 6), 0.42, both=True)
    bolts = around(sectors, r + 0.17, bolt, 360 / sectors / 2, (0, 0, middle_z))
    lamp = Box(0.09, 0.8, 0.16)
    lamps = around(sectors, r - 0.13, lamp, 360 / sectors / 2, (0, 0, middle_z))
    steps = [Pos(0, 0, 0.09) * chamfer(Box(3.3, 1.7, 0.18).edges().group_by(Axis.Z)[-1], 0.04),
             Pos(0, 0, 0.27) * chamfer(Box(2.7, 1.25, 0.18).edges().group_by(Axis.Z)[-1], 0.04)]
    cheek = extrude(Plane.XZ * Polygon((0.65, 0.3), (1.95, 0.1), (1.95, 0.75), (1.62, 1.12), (1.25, 0.8), align=None), 0.13, both=True)
    cheeks = [Pos(0, side * 0.36, 0) * Rot(0, 0, 180 * (turn > 0)) * cheek for side in (-1, 1) for turn in (0, 1)]
    stripes = [Pos(x, -0.86, 0.09) * Rot(0, 30, 0) * Box(0.1, 0.03, 0.15) for x in (-1.4, -1.1, -0.8, -0.5, -0.2, 0.1, 0.4, 0.7, 1.0, 1.3)]
    return {'navy': shell, 'pink': clamps, 'orange': coils, 'lampViolet': light, 'steel': bolts + [steps[1]], 'lampCyan': lamps,
            'violet': cheeks, 'black': steps[0], 'yellow': stripes + cables(middle_z)}


def cables(middle_z):
    """Two thick cables from the crown of the ring down to the floor behind it."""
    found = []
    for side in (-1, 1):
        path = Edge.make_spline([(side * 0.35, 0.28, middle_z + 1.98), (side * 0.75, 0.75, middle_z + 1.5), (side * 1.15, 0.95, middle_z - 0.4),
                                 (side * 0.95, 0.9, 0.06)])
        found.append(sweep(Plane(path @ 0, z_dir=path % 0) * RegularPolygon(0.055, 7), path=path))
    return found


def tower_valve(pipe=0.11, wheel=0.21, spokes=5):
    """The outlet valve of a water tower: a gate valve with a hand wheel and a pressure gauge. Pipe along x."""
    axis_z = 0.27
    along_x = Rot(0, 90, 0)
    body = Pos(0, 0, axis_z) * (Sphere(0.17) + along_x * Cylinder(pipe, 0.52) + Pos(0, 0, 0.14) * Cylinder(0.105, 0.2))
    flange = Cylinder(0.19, 0.045)
    flanges = [Pos(x, 0, axis_z) * along_x * chamfer(flange.edges(), 0.008) for x in (-0.27, 0.27)] + [Pos(0, 0, axis_z + 0.25) * Cylinder(0.145, 0.04)]
    bolts = [Pos(x, 0.152 * math.cos(a), axis_z + 0.152 * math.sin(a)) * along_x * extrude(RegularPolygon(0.02, 6), 0.045, both=True)
             for x in (-0.27, 0.27) for a in (math.radians(30 + 60 * i) for i in range(6))]
    bolts += [Pos(0.12 * math.cos(a), 0.12 * math.sin(a), axis_z + 0.25) * extrude(RegularPolygon(0.015, 6), 0.036, both=True)
              for a in (math.radians(60 * i) for i in range(6))]
    bonnet = Pos(0, 0, axis_z + 0.33) * Cone(0.1, 0.05, 0.14)
    wheel_z = axis_z + 0.53
    stem = Pos(0, 0, axis_z + 0.46) * Cylinder(0.018, 0.26)
    rim = Pos(0, 0, wheel_z) * Torus(wheel, 0.024)
    spoke = Pos(wheel / 2, 0, 0) * Box(wheel, 0.034, 0.022)
    wheel_parts = [rim, Pos(0, 0, wheel_z) * Cylinder(0.045, 0.045)] + [Pos(0, 0, wheel_z) * Rot(0, 0, 360 / spokes * i) * spoke for i in range(spokes)]
    # The gauge looks at the viewer, on a short pipe from the bonnet.
    facing = Pos(0.0, -0.235, axis_z + 0.1) * Rot(90, 0, 0)
    face = facing * Cylinder(0.058, 0.03)
    case = facing * (Cylinder(0.07, 0.04) - Pos(0, 0, 0.025) * Cylinder(0.058, 0.03))
    neck = Pos(0, -0.17, axis_z + 0.1) * Rot(90, 0, 0) * Cylinder(0.02, 0.12)
    needle = facing * Pos(0, 0, 0.018) * Rot(0, 0, -40) * Pos(0, 0.016, 0) * Box(0.011, 0.056, 0.01)
    foot = Pos(0, 0, 0) * Box(0.3, 0.24, 0.035, align=(Align.CENTER, Align.CENTER, Align.MIN)) + Cylinder(0.06, 0.14, align=(Align.CENTER, Align.CENTER, Align.MIN))
    return {'teal': body, 'navy': flanges + [foot], 'steel': bolts, 'yellow': bonnet, 'brass': [stem, neck, case], 'pink': wheel_parts, 'paper': face, 'lampRed': needle}


SOLIDS = {'ring-housing': ring_housing, 'tower-valve': tower_valve}


def main():
    out = Path(sys.argv[1])
    for name, make in SOLIDS.items():
        folder = out / name
        folder.mkdir(parents=True, exist_ok=True)
        shapes = {ink: Compound(children=shape) if isinstance(shape, list) else shape for ink, shape in make().items()}
        # No measuring here: bounding_box() makes a fine mesh first, which the export would then reuse.
        for ink, shape in shapes.items():
            if not shape.is_valid:
                raise ValueError(f'{name}, {ink}: not a valid solid')
            if not export_stl(shape, str(folder / f'{ink}.stl'), tolerance=MISS, angular_tolerance=TURN):
                raise OSError(f'{name}, {ink}: could not be written')
        print(f'{name}: written')


if __name__ == '__main__':
    main()
