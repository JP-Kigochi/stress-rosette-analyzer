#!/usr/bin/env python3
"""
Independent verification of the validation scenarios.

This script deliberately uses DIFFERENT mathematics from js/calc.js:

  * 2D stress: build the stress tensor S, find principal values/directions by
    eigen-decomposition (numpy.linalg.eigh), and obtain the stresses on the
    selected plane by the tensor rotation  S' = Q S Q^T.
    (calc.js uses the closed-form transformation equations and atan2.)

  * Strain rosettes: solve the 3x3 linear system  e_i = [cos^2, sin^2, sin*cos] . [ex, ey, gxy]
    with numpy.linalg.solve, then eigen-decompose the strain tensor and apply the
    plane-stress constitutive MATRIX.
    (calc.js uses the closed-form rosette inversion formulas.)

Run:  python3 tests/independent_check.py            (prints a table)
      python3 tests/independent_check.py --json     (machine-readable)
"""
import json
import math
import sys

import numpy as np


def wrap90(a):
    """Wrap an angle in degrees to (-90, 90]."""
    r = (a + 90.0) % 180.0 - 90.0
    if abs(r + 90.0) < 1e-9:
        r = 90.0
    return 0.0 if abs(r) < 1e-12 else r


def rot(theta_deg):
    t = math.radians(theta_deg)
    c, s = math.cos(t), math.sin(t)
    return np.array([[c, s], [-s, c]])


def principal_direction(T, which):
    """Angle (deg, wrapped) of the eigenvector of the larger/smaller eigenvalue."""
    w, V = np.linalg.eigh(T)  # ascending
    v = V[:, 1] if which == "max" else V[:, 0]
    return wrap90(math.degrees(math.atan2(v[1], v[0])))


def stress_case(sx, sy, txy, theta):
    S = np.array([[sx, txy], [txy, sy]], dtype=float)
    w, _ = np.linalg.eigh(S)
    s2, s1 = w[0], w[1]
    thp1 = principal_direction(S, "max") if abs(s1 - s2) > 1e-12 else 0.0
    thp2 = wrap90(thp1 + 90.0)
    tau_max = 0.5 * (s1 - s2)

    # Plane with +tau_max: whichever of thp1 +/- 45 gives tau_x'y' = +tau_max.
    best = None
    for cand in (thp1 - 45.0, thp1 + 45.0):
        Q = rot(cand)
        Sp = Q @ S @ Q.T
        if best is None or Sp[0, 1] > best[1]:
            best = (wrap90(cand), Sp[0, 1])
    ths = best[0]

    Q = rot(theta)
    Sp = Q @ S @ Q.T
    return {
        "s1": s1, "s2": s2, "thetaP1": thp1, "thetaP2": thp2,
        "tauMax": tau_max, "thetaS": ths,
        "sigmaAvg": 0.5 * (sx + sy),
        "sx_sel": Sp[0, 0], "sy_sel": Sp[1, 1], "txy_sel": Sp[0, 1],
    }


def rosette_case(kind, readings, E, nu):
    angles = {"rectangular": [0, 45, 90], "delta": [0, 60, 120]}[kind]
    A = np.array([[math.cos(math.radians(a)) ** 2,
                   math.sin(math.radians(a)) ** 2,
                   math.sin(math.radians(a)) * math.cos(math.radians(a))] for a in angles])
    ex, ey, gxy = np.linalg.solve(A, np.array(readings, dtype=float))

    Eps = np.array([[ex, gxy / 2.0], [gxy / 2.0, ey]])
    w, _ = np.linalg.eigh(Eps)
    e2, e1 = w[0], w[1]
    thp1 = principal_direction(Eps, "max") if abs(e1 - e2) > 1e-15 else 0.0

    C = E / (1 - nu ** 2) * np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2.0]])
    sx, sy, txy = C @ np.array([ex, ey, gxy])
    S = np.array([[sx, txy], [txy, sy]])
    ws, _ = np.linalg.eigh(S)
    return {
        "ex": ex, "ey": ey, "gxy": gxy,
        "e1": e1, "e2": e2, "thetaP1": thp1, "gammaMax": e1 - e2,
        "sx": sx, "sy": sy, "txy": txy,
        "s1": ws[1], "s2": ws[0],
    }


STRESS_CASES = {
    "S1": (80, 20, 40, 30),
    "S2": (0, 0, 50, 22.5),
    "S3": (-30, 50, -30, -20),
    "S4": (100, 0, 0, 45),
    "S5": (50, 50, 0, 30),
}

# Gauge readings in microstrain; E in GPa
ROSETTE_CASES = {
    "R1": ("rectangular", [700e-6, 600e-6, -100e-6], 210e3, 0.30),
    "R2": ("rectangular", [0e-6, 250e-6, 0e-6], 200e3, 0.30),
    "D1": ("delta", [600e-6, 300e-6, 0e-6], 70e3, 0.33),
    "D2": ("delta", [-200e-6, 400e-6, 100e-6], 200e3, 0.30),
}


def main():
    out = {"stress": {}, "rosette": {}}
    for name, args in STRESS_CASES.items():
        out["stress"][name] = stress_case(*args)
    for name, (kind, rd, E, nu) in ROSETTE_CASES.items():
        out["rosette"][name] = rosette_case(kind, rd, E, nu)

    if "--json" in sys.argv:
        print(json.dumps(out, indent=2))
        return

    for group, cases in out.items():
        print("=" * 70)
        print(group.upper())
        for name, res in cases.items():
            print("-- " + name)
            for k, v in res.items():
                scale = 1e6 if group == "rosette" and k in ("ex", "ey", "gxy", "e1", "e2", "gammaMax") else 1
                unit = " ue" if scale != 1 else ""
                print("   %-9s = %14.6f%s" % (k, v * scale, unit))


if __name__ == "__main__":
    main()
