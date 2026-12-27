// A ducted hover engine for flying cars and platforms. Original design. Metres, z up, front towards -y.
// Inks used: navy violet yellow steel black pink lampCyan orange
// Each ink is exported on its own:  openscad -o pink.stl -D 'ink="pink"' hover-engine.scad
// Change the numbers below for other sizes, then run tools3d/build.py again.

ink = "all";
radius = 0.42;          // of the duct, outside
height = 0.46;
wall = 0.07;
blades = 9;
twist = 42;             // degrees from the root of a blade to its tip
fins = 4;
$fn = 28;

module painted(name) { if (ink == "all" || ink == name) children(); }

/** A closed side view [[radius, z], ...] turned about the middle. */
module turned(points) { rotate_extrude() polygon(points); }

module around(count, start = 0) { for (i = [0 : count - 1]) rotate(start + i * 360 / count) children(); }

module duct() {
    r = radius; i = radius - wall; h = height;
    turned([[i + 0.02, 0.05], [r - 0.05, 0.05], [r - 0.01, 0.16], [r - 0.01, h - 0.12], [r - 0.03, h - 0.07], [i, h - 0.07], [i - 0.01, 0.2]]);
}

module lips() {
    r = radius; i = radius - wall; h = height;
    turned([[i - 0.005, h - 0.075], [r + 0.015, h - 0.075], [r + 0.025, h - 0.045], [r - 0.005, h], [i + 0.03, h], [i - 0.005, h - 0.03]]);
    turned([[i + 0.005, 0.02], [r - 0.045, 0.02], [r - 0.03, 0.055], [r - 0.05, 0.08], [i + 0.005, 0.08]]);
}

module blade() {
    // Thick enough to print and to carry a drawn line.
    root = 0.085;           // just inside the hub, so that blades do not run into each other
    translate([root, 0, height - 0.17]) rotate([90, 0, 90])
        linear_extrude(height = radius - wall - 0.012 - root, twist = twist, slices = 6)
            rotate(35) translate([-0.055, -0.009]) polygon([[0, 0.004], [0.03, 0.018], [0.11, 0.011], [0.11, 0.004], [0.03, 0]]);
}

module hub() {
    turned([[0, height - 0.26], [0.085, height - 0.26], [0.095, height - 0.23], [0.095, height - 0.1], [0.075, height - 0.045], [0.035, height - 0.005], [0, height + 0.012]]);
}

module stator() {
    // Holds the motor in the middle of the duct.
    turned([[0, 0.06], [0.07, 0.06], [0.1, 0.1], [0.1, height - 0.265], [0, height - 0.265]]);
    around(5, 18) translate([0.05, -0.014, 0.1]) cube([radius - wall - 0.02, 0.028, 0.06]);
}

module fin() {
    translate([radius - 0.03, 0.03, 0]) rotate([90, 0, 0])
        linear_extrude(height = 0.06) polygon([[0, 0.12], [0.1, 0.0], [0.19, 0.0], [0.19, 0.045], [0.12, 0.2], [0.1, 0.33], [0, 0.36]]);
}

module foot() { translate([radius + 0.115, 0, 0.0]) cylinder(r = 0.062, h = 0.026, $fn = 16); }

module bolt() { translate([radius - 0.018, 0, height * 0.52]) rotate([0, 90, 0]) cylinder(r = 0.02, h = 0.03, $fn = 6); }

painted("navy") duct();
painted("violet") lips();
painted("steel") { around(blades) blade(); around(fins * 4, 45 / 2 + 11.25) bolt(); }
painted("yellow") hub();
painted("black") { stator(); around(fins, 45) foot(); }
painted("pink") around(fins, 45) fin();
painted("lampCyan") {
    turned([[radius - wall - 0.004, 0.1], [radius - wall + 0.03, 0.1], [radius - wall + 0.03, 0.13], [radius - wall - 0.004, 0.13]]);
    around(fins) translate([radius - 0.02, -0.07, height * 0.36]) cube([0.026, 0.14, 0.022]);
}
painted("orange") turned([[0.0905, height - 0.2], [0.1005, height - 0.2], [0.1005, height - 0.165], [0.0905, height - 0.165]]);
