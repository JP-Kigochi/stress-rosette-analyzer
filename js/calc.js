/*!
 * calc.js — core mathematics for 2D stress and strain-rosette analysis
 * EMT 5203 Experimental Stress Analysis — Practical CAT
 *
 * Pure functions, no DOM access. Works in the browser (global `StressCalc`)
 * and in Node (`require('./calc.js')`), so the same code is used by the web
 * application and by the automated tests.
 *
 * Units: the module is unit-agnostic. Stresses come out in whatever unit the
 * inputs use (MPa, psi, ...). Strains are dimensionless (m/m); the UI converts
 * from microstrain. Angles in the public API are in DEGREES.
 *
 * Sign conventions (see README):
 *   - Tension positive, compression negative.
 *   - tau_xy positive when it acts in +y on the +x face (and in +x on the +y face).
 *   - theta is the counter-clockwise angle from the x-axis to the x'-axis
 *     (the outward normal of the plane being examined).
 *   - gamma_xy is the ENGINEERING shear strain (= 2 * tensor shear strain).
 *   - Gauge angles are measured counter-clockwise from gauge A, which defines x.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.StressCalc = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DEG = Math.PI / 180;
  var SQRT3 = Math.sqrt(3);

  function rad(d) { return d * DEG; }
  function deg(r) { return r / DEG; }

  /** Remove IEEE negative zero and sub-nanoscale noise so output prints cleanly. */
  function clean(x) {
    if (!isFinite(x)) { return x; }
    return Math.abs(x) < 1e-12 ? 0 : x;
  }

  /**
   * Wrap an angle (degrees) into the half-open interval (-90, 90].
   * Planes repeat every 180 degrees, so this is the natural canonical range.
   */
  function wrap90(a) {
    var r = ((a + 90) % 180 + 180) % 180 - 90; // [-90, 90)
    if (Math.abs(r + 90) < 1e-9) { r = 90; }
    return clean(r);
  }

  /** Relative size used to decide whether a state is isotropic (R == 0). */
  function isZero(value, scale) {
    return Math.abs(value) <= 1e-12 * Math.max(1, Math.abs(scale));
  }

  /* ------------------------------------------------------------------ */
  /* 1. Two-dimensional stress                                          */
  /* ------------------------------------------------------------------ */

  /**
   * Stress components on a plane whose outward normal (x') is rotated
   * `theta` degrees counter-clockwise from the x-axis.
   *
   *   sx' = (sx+sy)/2 + (sx-sy)/2 cos2t + txy sin2t
   *   sy' = (sx+sy)/2 - (sx-sy)/2 cos2t - txy sin2t
   *   tx'y' = -(sx-sy)/2 sin2t + txy cos2t
   */
  function transformStress(sx, sy, txy, theta) {
    var c = (sx + sy) / 2;
    var d = (sx - sy) / 2;
    var t2 = rad(2 * theta);
    var cos2 = Math.cos(t2);
    var sin2 = Math.sin(t2);
    return {
      sx: clean(c + d * cos2 + txy * sin2),
      sy: clean(c - d * cos2 - txy * sin2),
      txy: clean(-d * sin2 + txy * cos2)
    };
  }

  /**
   * Full 2D (plane-stress) analysis of a stress state.
   * @param {number} sx  normal stress in x
   * @param {number} sy  normal stress in y
   * @param {number} txy shear stress
   * @param {number} theta plane angle in degrees (counter-clockwise from x)
   */
  function analyzeStress(sx, sy, txy, theta) {
    var c = (sx + sy) / 2;       // centre of Mohr's circle = average normal stress
    var d = (sx - sy) / 2;       // half the normal-stress difference
    var R = Math.hypot(d, txy);  // radius = maximum in-plane shear stress
    var isotropic = isZero(R, Math.max(Math.abs(sx), Math.abs(sy)));

    var s1 = c + R;
    var s2 = c - R;

    // Direction of the sigma_1 plane normal: tan(2 thetap) = txy / d.
    // atan2 picks the correct quadrant (sin2tp = txy/R, cos2tp = d/R).
    var thetaP1 = isotropic ? 0 : wrap90(deg(Math.atan2(txy, d)) / 2);
    var thetaP2 = wrap90(thetaP1 + 90);

    // Plane of +tau_max: tx'y' = R sin(2 thetap - 2 theta) = +R at theta = thetap - 45.
    var thetaS1 = wrap90(thetaP1 - 45);   // tx'y' = +R
    var thetaS2 = wrap90(thetaP1 + 45);   // tx'y' = -R

    var sel = transformStress(sx, sy, txy, theta);

    // Plane-stress von Mises and absolute (3D) maximum shear with sigma_z = 0.
    var vm = Math.sqrt(Math.max(0, s1 * s1 - s1 * s2 + s2 * s2));
    var tauAbs = Math.max(Math.abs(s1 - s2), Math.abs(s1), Math.abs(s2)) / 2;

    return {
      input: { sx: sx, sy: sy, txy: txy, theta: theta },
      isotropic: isotropic,
      center: clean(c),
      radius: clean(R),
      s1: clean(s1),
      s2: clean(s2),
      thetaP1: thetaP1,
      thetaP2: thetaP2,
      tauMax: clean(R),
      thetaS1: thetaS1,
      thetaS2: thetaS2,
      sigmaAtShear: clean(c),
      selected: sel,
      selectedPerp: { // the orthogonal face (y' face) of the rotated element
        sx: sel.sy, sy: sel.sx, txy: clean(-sel.txy)
      },
      vonMises: clean(vm),
      tauAbsMax: clean(tauAbs),
      // Mohr's circle points (tau plotted positive DOWNWARD so that a counter-
      // clockwise element rotation theta is a counter-clockwise circle rotation 2*theta).
      mohr: {
        X: { s: sx, t: txy },
        Y: { s: sy, t: -txy },
        P: { s: sel.sx, t: sel.txy },
        Pperp: { s: sel.sy, t: -sel.txy },
        P1: { s: clean(s1), t: 0 },
        P2: { s: clean(s2), t: 0 },
        Smax: { s: clean(c), t: clean(R) },
        Smin: { s: clean(c), t: clean(-R) }
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /* 2. Strain rosettes                                                 */
  /* ------------------------------------------------------------------ */

  var ROSETTES = {
    rectangular: { label: 'Rectangular (0°, 45°, 90°)', angles: [0, 45, 90] },
    delta: { label: 'Delta (0°, 60°, 120°)', angles: [0, 60, 120] }
  };

  /**
   * Strain in the direction `theta` (degrees from x) for a plane-strain-tensor
   * described by ex, ey and engineering shear gxy:
   *   e(theta)   = ex cos^2 + ey sin^2 + gxy sin cos
   *   g(theta)/2 = -(ex-ey)/2 sin2t + (gxy/2) cos2t     (shear on the x'y' axes)
   */
  function strainAt(ex, ey, gxy, theta) {
    var t2 = rad(2 * theta);
    var c = (ex + ey) / 2;
    var d = (ex - ey) / 2;
    var e = c + d * Math.cos(t2) + (gxy / 2) * Math.sin(t2);
    var eperp = c - d * Math.cos(t2) - (gxy / 2) * Math.sin(t2);
    var gHalf = -d * Math.sin(t2) + (gxy / 2) * Math.cos(t2);
    return { e: clean(e), ePerp: clean(eperp), gHalf: clean(gHalf), g: clean(2 * gHalf) };
  }

  /**
   * Convert three gauge readings (dimensionless strain) to ex, ey, gxy.
   *   rectangular: ex = ea, ey = ec, gxy = 2 eb - ea - ec
   *   delta:       ex = ea, ey = (2(eb+ec) - ea)/3, gxy = 2(eb - ec)/sqrt(3)
   */
  function rosetteToStrain(type, readings) {
    var a = readings[0], b = readings[1], c = readings[2];
    if (type === 'rectangular') {
      return { ex: a, ey: c, gxy: 2 * b - a - c };
    }
    if (type === 'delta') {
      return { ex: a, ey: (2 * (b + c) - a) / 3, gxy: 2 * (b - c) / SQRT3 };
    }
    throw new Error('Unknown rosette type: ' + type);
  }

  /** Principal strains, directions and in-plane maximum shear strain. */
  function analyzeStrainTensor(ex, ey, gxy) {
    var c = (ex + ey) / 2;
    var d = (ex - ey) / 2;
    var R = Math.hypot(d, gxy / 2);
    var isotropic = isZero(R, Math.max(Math.abs(ex), Math.abs(ey)));
    var thetaP1 = isotropic ? 0 : wrap90(deg(Math.atan2(gxy / 2, d)) / 2);
    return {
      ex: ex, ey: ey, gxy: gxy,
      center: clean(c),
      radius: clean(R),
      e1: clean(c + R),
      e2: clean(c - R),
      thetaP1: thetaP1,
      thetaP2: wrap90(thetaP1 + 90),
      gammaMax: clean(2 * R),            // maximum in-plane engineering shear strain
      thetaS1: wrap90(thetaP1 - 45),
      isotropic: isotropic
    };
  }

  /**
   * Isotropic linear elastic plane stress (sigma_z = 0).
   *   sx  = E/(1-nu^2) (ex + nu ey)
   *   sy  = E/(1-nu^2) (ey + nu ex)
   *   txy = G gxy,  G = E / (2(1+nu))
   *   ez  = -nu/(1-nu) (ex + ey)
   */
  function strainToStress(ex, ey, gxy, E, nu) {
    var k = E / (1 - nu * nu);
    var G = E / (2 * (1 + nu));
    return {
      sx: clean(k * (ex + nu * ey)),
      sy: clean(k * (ey + nu * ex)),
      txy: clean(G * gxy),
      ez: clean(-nu / (1 - nu) * (ex + ey)),
      G: G
    };
  }

  /**
   * Complete rosette analysis.
   * @param {'rectangular'|'delta'} type
   * @param {number[]} readings gauge strains A, B, C (dimensionless, i.e. m/m)
   * @param {number} E Young's modulus (any stress unit)
   * @param {number} nu Poisson's ratio
   */
  function analyzeRosette(type, readings, E, nu) {
    var angles = ROSETTES[type].angles;
    var s = rosetteToStrain(type, readings);
    var st = analyzeStrainTensor(s.ex, s.ey, s.gxy);
    var k = E / (1 - nu * nu);

    // Principal stresses directly from principal strains (principal axes coincide).
    var p1 = k * (st.e1 + nu * st.e2);
    var p2 = k * (st.e2 + nu * st.e1);
    var comp = strainToStress(s.ex, s.ey, s.gxy, E, nu);
    var stress = analyzeStress(comp.sx, comp.sy, comp.txy, 0);

    // Out-of-plane principal strain and plane-stress von Mises.
    var ez = comp.ez;

    // Back-calculate each gauge from the solved state: quick consistency check.
    var back = angles.map(function (a) { return strainAt(s.ex, s.ey, s.gxy, a).e; });
    var residual = 0;
    for (var i = 0; i < 3; i++) { residual = Math.max(residual, Math.abs(back[i] - readings[i])); }

    return {
      type: type,
      angles: angles,
      readings: readings,
      strain: st,
      ez: ez,
      stress: {
        sx: comp.sx, sy: comp.sy, txy: comp.txy,
        s1: clean(p1), s2: clean(p2),
        thetaP1: st.thetaP1, thetaP2: st.thetaP2,
        tauMax: clean((p1 - p2) / 2),
        vonMises: clean(Math.sqrt(Math.max(0, p1 * p1 - p1 * p2 + p2 * p2))),
        G: comp.G
      },
      stressAnalysis: stress,
      gaugeBack: back,
      gaugeResidual: residual
    };
  }

  /**
   * Convenience wrapper used by the UI and the validation suite:
   * gauge strains in microstrain, E in GPa  ->  stresses in MPa.
   */
  function analyzeRosetteMicro(type, microReadings, E_GPa, nu) {
    var readings = microReadings.map(function (m) { return m * 1e-6; });
    return analyzeRosette(type, readings, E_GPa * 1000, nu);
  }

  /* ------------------------------------------------------------------ */
  /* Input validation (shared by UI and tests)                          */
  /* ------------------------------------------------------------------ */

  function allFinite() {
    for (var i = 0; i < arguments.length; i++) {
      if (typeof arguments[i] !== 'number' || !isFinite(arguments[i])) { return false; }
    }
    return true;
  }

  function validateStressInputs(sx, sy, txy, theta) {
    var errors = [];
    if (!allFinite(sx, sy, txy)) { errors.push('Enter numeric values for σx, σy and τxy.'); }
    if (!allFinite(theta)) { errors.push('Enter a numeric plane angle θ.'); }
    return errors;
  }

  function validateRosetteInputs(readings, E, nu) {
    var errors = [];
    var warnings = [];
    if (!allFinite(readings[0], readings[1], readings[2])) {
      errors.push('Enter numeric values for all three gauge strains.');
    }
    if (!allFinite(E) || E <= 0) { errors.push("Young's modulus E must be a positive number."); }
    if (!allFinite(nu)) {
      errors.push("Enter a numeric Poisson's ratio ν.");
    } else if (nu <= -1 || nu > 0.5) {
      // Isotropic linear elasticity requires -1 < nu <= 0.5 (0.5 = incompressible limit;
      // the plane-stress formulas remain finite there).
      errors.push('Poisson’s ratio must satisfy −1 < ν ≤ 0.5 for an isotropic linear-elastic solid.');
    } else if (nu < 0) {
      warnings.push('Negative Poisson’s ratio is unusual (auxetic material). Check the input.');
    }
    return { errors: errors, warnings: warnings };
  }

  return {
    ROSETTES: ROSETTES,
    rad: rad,
    deg: deg,
    wrap90: wrap90,
    transformStress: transformStress,
    analyzeStress: analyzeStress,
    strainAt: strainAt,
    rosetteToStrain: rosetteToStrain,
    analyzeStrainTensor: analyzeStrainTensor,
    strainToStress: strainToStress,
    analyzeRosette: analyzeRosette,
    analyzeRosetteMicro: analyzeRosetteMicro,
    validateStressInputs: validateStressInputs,
    validateRosetteInputs: validateRosetteInputs
  };
}));
