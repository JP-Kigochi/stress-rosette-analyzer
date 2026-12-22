/*!
 * validation.js — validation scenarios shared by the web app (Validation tab)
 * and the Node test runner (tests/run-tests.js).
 *
 * Every "expected" number below was obtained BY HAND (closed-form arithmetic, the
 * working is written out in `steps`) and was then confirmed with an independent
 * numerical method (tests/independent_check.py: eigen-decomposition, tensor
 * rotation Q S Q^T, and a 3x3 linear solve for the rosettes). The expected values
 * are typed in as constants; they are NOT computed by calc.js.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.StressValidation = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Helpers that pull a value out of a calc.js result. */
  var S = {
    s1: function (r) { return r.s1; },
    s2: function (r) { return r.s2; },
    thetaP1: function (r) { return r.thetaP1; },
    thetaP2: function (r) { return r.thetaP2; },
    tauMax: function (r) { return r.tauMax; },
    thetaS: function (r) { return r.thetaS1; },
    sigmaAvg: function (r) { return r.center; },
    sxSel: function (r) { return r.selected.sx; },
    sySel: function (r) { return r.selected.sy; },
    txySel: function (r) { return r.selected.txy; }
  };

  var TOL_STRESS = 0.001;  // MPa  (expected values are hand-rounded to 3 decimals)
  var TOL_ANGLE = 0.001;   // degrees
  var TOL_STRAIN = 0.001;  // microstrain

  function stressChecks(exp) {
    var list = [
      { label: 'σ₁ (max principal)', unit: 'MPa', expected: exp.s1, tol: TOL_STRESS, get: S.s1 },
      { label: 'σ₂ (min principal)', unit: 'MPa', expected: exp.s2, tol: TOL_STRESS, get: S.s2 },
      { label: 'σavg (centre of circle)', unit: 'MPa', expected: exp.sigmaAvg, tol: TOL_STRESS, get: S.sigmaAvg },
      { label: 'τmax (max in-plane shear)', unit: 'MPa', expected: exp.tauMax, tol: TOL_STRESS, get: S.tauMax }
    ];
    if (exp.thetaP1 !== undefined) {
      list.push({ label: 'θp1 (direction of σ₁)', unit: '°', expected: exp.thetaP1, tol: TOL_ANGLE, get: S.thetaP1 });
      list.push({ label: 'θp2 (direction of σ₂)', unit: '°', expected: exp.thetaP2, tol: TOL_ANGLE, get: S.thetaP2 });
    }
    if (exp.thetaS !== undefined) {
      list.push({ label: 'θs (plane of +τmax)', unit: '°', expected: exp.thetaS, tol: TOL_ANGLE, get: S.thetaS });
    }
    list.push({ label: "σx′ on selected plane", unit: 'MPa', expected: exp.sxSel, tol: TOL_STRESS, get: S.sxSel });
    list.push({ label: "σy′ on selected plane", unit: 'MPa', expected: exp.sySel, tol: TOL_STRESS, get: S.sySel });
    list.push({ label: "τx′y′ on selected plane", unit: 'MPa', expected: exp.txySel, tol: TOL_STRESS, get: S.txySel });
    return list;
  }

  function runStress(calc, c) {
    return calc.analyzeStress(c.inputs.sx, c.inputs.sy, c.inputs.txy, c.inputs.theta);
  }

  function runRosette(calc, c) {
    return calc.analyzeRosetteMicro(c.inputs.type, c.inputs.readings, c.inputs.E, c.inputs.nu);
  }

  function rosetteChecks(exp) {
    var u = 'με';
    return [
      { label: 'εx', unit: u, expected: exp.ex, tol: TOL_STRAIN, get: function (r) { return r.strain.ex * 1e6; } },
      { label: 'εy', unit: u, expected: exp.ey, tol: TOL_STRAIN, get: function (r) { return r.strain.ey * 1e6; } },
      { label: 'γxy (engineering)', unit: u, expected: exp.gxy, tol: TOL_STRAIN, get: function (r) { return r.strain.gxy * 1e6; } },
      { label: 'ε₁ (max principal)', unit: u, expected: exp.e1, tol: TOL_STRAIN, get: function (r) { return r.strain.e1 * 1e6; } },
      { label: 'ε₂ (min principal)', unit: u, expected: exp.e2, tol: TOL_STRAIN, get: function (r) { return r.strain.e2 * 1e6; } },
      { label: 'θp1 (direction of ε₁)', unit: '°', expected: exp.thetaP1, tol: TOL_ANGLE, get: function (r) { return r.strain.thetaP1; } },
      { label: 'γmax (in-plane)', unit: u, expected: exp.gammaMax, tol: TOL_STRAIN, get: function (r) { return r.strain.gammaMax * 1e6; } },
      { label: 'σx', unit: 'MPa', expected: exp.sx, tol: TOL_STRESS, get: function (r) { return r.stress.sx; } },
      { label: 'σy', unit: 'MPa', expected: exp.sy, tol: TOL_STRESS, get: function (r) { return r.stress.sy; } },
      { label: 'τxy', unit: 'MPa', expected: exp.txy, tol: TOL_STRESS, get: function (r) { return r.stress.txy; } },
      { label: 'σ₁ (principal)', unit: 'MPa', expected: exp.s1, tol: TOL_STRESS, get: function (r) { return r.stress.s1; } },
      { label: 'σ₂ (principal)', unit: 'MPa', expected: exp.s2, tol: TOL_STRESS, get: function (r) { return r.stress.s2; } }
    ];
  }

  var CASES = [
    /* ---------------------------- 2D stress ---------------------------- */
    {
      id: 'S1', group: 'stress',
      title: 'S1 — General biaxial + shear (3-4-5 triangle)',
      purpose: 'Typical textbook state with a clean radius, so every value can be done exactly by hand. Plane at θ = 30°.',
      inputs: { sx: 80, sy: 20, txy: 40, theta: 30 },
      steps: [
        'σavg = (80 + 20)/2 = 50 MPa;   (σx − σy)/2 = 30 MPa',
        'R = √(30² + 40²) = 50 MPa  →  τmax = 50 MPa',
        'σ₁ = 50 + 50 = 100 MPa;   σ₂ = 50 − 50 = 0 MPa',
        'tan 2θp = τxy / ((σx−σy)/2) = 40/30  →  2θp = 53.130°  →  θp1 = 26.565°, θp2 = 26.565° − 90° = −63.435°',
        'θs = θp1 − 45° = −18.435°  (plane on which τx′y′ = +τmax; normal stress there = σavg = 50 MPa)',
        'At θ = 30° (2θ = 60°):  σx′ = 50 + 30 cos60° + 40 sin60° = 50 + 15 + 34.641 = 99.641 MPa',
        'τx′y′ = −30 sin60° + 40 cos60° = −25.981 + 20 = −5.981 MPa;   σy′ = (80+20) − 99.641 = 0.359 MPa'
      ],
      run: runStress,
      checks: stressChecks({
        s1: 100, s2: 0, sigmaAvg: 50, tauMax: 50, thetaP1: 26.565, thetaP2: -63.435, thetaS: -18.435,
        sxSel: 99.641, sySel: 0.359, txySel: -5.981
      })
    },
    {
      id: 'S2', group: 'stress',
      title: 'S2 — Pure shear',
      purpose: 'σx = σy = 0: principal planes must be at ±45° and the circle must be centred on the origin. Plane at θ = 22.5°.',
      inputs: { sx: 0, sy: 0, txy: 50, theta: 22.5 },
      steps: [
        'σavg = 0;   (σx − σy)/2 = 0;   R = √(0² + 50²) = 50 MPa  →  τmax = 50 MPa',
        'σ₁ = +50 MPa, σ₂ = −50 MPa',
        'tan 2θp = 50/0 → ∞  →  2θp = 90°  →  θp1 = 45°, θp2 = −45°',
        'θs = θp1 − 45° = 0°   (τx′y′ = τxy = +50 MPa on the original x-face, as expected)',
        'At θ = 22.5° (2θ = 45°):  σx′ = 0 + 0 + 50 sin45° = 35.355 MPa',
        'τx′y′ = 0 + 50 cos45° = 35.355 MPa;   σy′ = 0 − 35.355 = −35.355 MPa'
      ],
      run: runStress,
      checks: stressChecks({
        s1: 50, s2: -50, sigmaAvg: 0, tauMax: 50, thetaP1: 45, thetaP2: -45, thetaS: 0,
        sxSel: 35.355, sySel: -35.355, txySel: 35.355
      })
    },
    {
      id: 'S3', group: 'stress',
      title: 'S3 — Mixed tension/compression with NEGATIVE shear',
      purpose: 'Exercises quadrant handling of the principal angle (atan2) and the sign of τ. Plane at θ = −20°.',
      inputs: { sx: -30, sy: 50, txy: -30, theta: -20 },
      steps: [
        'σavg = (−30 + 50)/2 = 10 MPa;   (σx − σy)/2 = −40 MPa',
        'R = √((−40)² + (−30)²) = 50 MPa  →  τmax = 50 MPa;   σ₁ = 60 MPa, σ₂ = −40 MPa',
        '2θp = atan2(τxy, (σx−σy)/2) = atan2(−30, −40) = −(180° − 36.870°) = −143.130°  (third quadrant)',
        'θp1 = −71.565° (verify: σx′ = 10 + (−40)cos(−143.13°) + (−30)sin(−143.13°) = 10 + 32 + 18 = 60 ✓),  θp2 = −71.565° + 90° = 18.435°',
        'θs = θp1 − 45° = −116.565° ≡ 63.435° (planes repeat every 180°)',
        'At θ = −20° (2θ = −40°; cos = 0.76604, sin = −0.64279):',
        'σx′ = 10 − 40(0.76604) − 30(−0.64279) = 10 − 30.642 + 19.284 = −1.358 MPa',
        'τx′y′ = −(−40)(−0.64279) + (−30)(0.76604) = −25.712 − 22.981 = −48.693 MPa;   σy′ = 20 − (−1.358) = 21.358 MPa'
      ],
      run: runStress,
      checks: stressChecks({
        s1: 60, s2: -40, sigmaAvg: 10, tauMax: 50, thetaP1: -71.565, thetaP2: 18.435, thetaS: 63.435,
        sxSel: -1.358, sySel: 21.358, txySel: -48.693
      })
    },
    {
      id: 'S4', group: 'stress',
      title: 'S4 — Uniaxial tension, plane at 45°',
      purpose: 'Classical check: the 45° plane of a uniaxial bar carries σ/2 normal and σ/2 shear.',
      inputs: { sx: 100, sy: 0, txy: 0, theta: 45 },
      steps: [
        'σavg = 50 MPa;   (σx − σy)/2 = 50 MPa;   R = 50 MPa  →  τmax = 50 MPa',
        'σ₁ = 100 MPa, σ₂ = 0;   tan 2θp = 0/50 = 0  →  θp1 = 0°, θp2 = 90°',
        'θs = 0° − 45° = −45°',
        'At θ = 45° (2θ = 90°):  σx′ = 50 + 50 cos90° + 0 = 50 MPa;   σy′ = 100 − 50 = 50 MPa',
        'τx′y′ = −50 sin90° + 0 = −50 MPa   (negative: the +x′ face of a 45° plane carries a clockwise-sense shear)'
      ],
      run: runStress,
      checks: stressChecks({
        s1: 100, s2: 0, sigmaAvg: 50, tauMax: 50, thetaP1: 0, thetaP2: 90, thetaS: -45,
        sxSel: 50, sySel: 50, txySel: -50
      })
    },
    {
      id: 'S5', group: 'stress',
      title: 'S5 — Hydrostatic (degenerate) state',
      purpose: 'σx = σy, τxy = 0: the Mohr circle collapses to a point. The app must not divide by zero; every plane is principal.',
      inputs: { sx: 50, sy: 50, txy: 0, theta: 30 },
      steps: [
        'R = √(0² + 0²) = 0 → the circle is a single point at σ = 50 MPa',
        'σ₁ = σ₂ = 50 MPa;   τmax = 0;   principal directions are indeterminate (every plane is principal)',
        'At any θ:  σx′ = σy′ = 50 MPa, τx′y′ = 0'
      ],
      run: runStress,
      checks: stressChecks({
        s1: 50, s2: 50, sigmaAvg: 50, tauMax: 0,
        sxSel: 50, sySel: 50, txySel: 0
      })
    },

    /* --------------------------- strain rosettes ---------------------------- */
    {
      id: 'R1', group: 'rosette',
      title: 'R1 — Rectangular rosette, general state',
      purpose: 'Rectangular rosette (0°, 45°, 90°) in steel with a 3-4-5 Mohr strain circle.',
      inputs: { type: 'rectangular', readings: [700, 600, -100], E: 210, nu: 0.30 },
      steps: [
        'εx = εa = 700 με;   εy = εc = −100 με;   γxy = 2εb − εa − εc = 2(600) − 700 + 100 = 600 με',
        'ε_avg = (700 − 100)/2 = 300 με;   (εx − εy)/2 = 400 με;   γxy/2 = 300 με',
        'R = √(400² + 300²) = 500 με  →  ε₁ = 300 + 500 = 800 με, ε₂ = 300 − 500 = −200 με;   γmax = 2R = 1000 με',
        'tan 2θp = γxy/(εx − εy) = 600/800  →  2θp = 36.870°  →  θp1 = 18.435°',
        'E/(1−ν²) = 210 000/(1 − 0.09) = 230 769.2 MPa;   G = E/(2(1+ν)) = 210 000/2.6 = 80 769.2 MPa',
        'σx = 230 769.2 (700 + 0.3(−100))×10⁻⁶ = 230 769.2 × 670×10⁻⁶ = 154.615 MPa',
        'σy = 230 769.2 (−100 + 0.3(700))×10⁻⁶ = 230 769.2 × 110×10⁻⁶ = 25.385 MPa;   τxy = G γxy = 80 769.2 × 600×10⁻⁶ = 48.462 MPa',
        'σ₁ = 230 769.2 (800 + 0.3(−200))×10⁻⁶ = 230 769.2 × 740×10⁻⁶ = 170.769 MPa',
        'σ₂ = 230 769.2 (−200 + 0.3(800))×10⁻⁶ = 230 769.2 × 40×10⁻⁶ = 9.231 MPa   (check: R_σ = √(64.615² + 48.462²) = 80.769 → 90 ± 80.769 ✓)'
      ],
      run: runRosette,
      checks: rosetteChecks({
        ex: 700, ey: -100, gxy: 600, e1: 800, e2: -200, thetaP1: 18.435, gammaMax: 1000,
        sx: 154.615, sy: 25.385, txy: 48.462, s1: 170.769, s2: 9.231
      })
    },
    {
      id: 'R2', group: 'rosette',
      title: 'R2 — Rectangular rosette, pure shear',
      purpose: 'Only the 45° gauge strains (εa = εc = 0): a pure-shear field. Principal strains must be ±γ/2 at 45°.',
      inputs: { type: 'rectangular', readings: [0, 250, 0], E: 200, nu: 0.30 },
      steps: [
        'εx = 0;   εy = 0;   γxy = 2(250) − 0 − 0 = 500 με',
        'ε_avg = 0;   R = γxy/2 = 250 με  →  ε₁ = +250 με, ε₂ = −250 με;   γmax = 500 με',
        'tan 2θp = 500/0 → ∞  →  θp1 = 45°',
        'G = 200 000/(2(1.3)) = 76 923.1 MPa;   τxy = G γxy = 76 923.1 × 500×10⁻⁶ = 38.462 MPa;   σx = σy = 0',
        'σ₁ = +τxy = 38.462 MPa;   σ₂ = −τxy = −38.462 MPa   (check via E/(1−ν²)(ε₁ + νε₂) = 219 780.2 × 175×10⁻⁶ = 38.462 ✓)'
      ],
      run: runRosette,
      checks: rosetteChecks({
        ex: 0, ey: 0, gxy: 500, e1: 250, e2: -250, thetaP1: 45, gammaMax: 500,
        sx: 0, sy: 0, txy: 38.462, s1: 38.462, s2: -38.462
      })
    },
    {
      id: 'D1', group: 'rosette',
      title: 'D1 — Delta rosette (aluminium)',
      purpose: 'Delta rosette (0°, 60°, 120°) with εc = 0 which gives γxy = 2εb/√3 and a 30° → 15° principal angle.',
      inputs: { type: 'delta', readings: [600, 300, 0], E: 70, nu: 0.33 },
      steps: [
        'εx = εa = 600 με;   εy = [2(εb + εc) − εa]/3 = [2(300 + 0) − 600]/3 = 0 με',
        'γxy = 2(εb − εc)/√3 = 2(300)/1.7320508 = 346.410 με',
        'ε_avg = 300 με;   (εx − εy)/2 = 300 με;   γxy/2 = 173.205 με;   R = √(300² + 173.205²) = 346.410 με',
        'ε₁ = 300 + 346.410 = 646.410 με;   ε₂ = 300 − 346.410 = −46.410 με;   γmax = 2R = 692.820 με',
        'tan 2θp = γxy/(εx − εy) = 346.410/600 = 0.57735  →  2θp = 30°  →  θp1 = 15°',
        'E/(1−ν²) = 70 000/(1 − 0.1089) = 78 555.0 MPa;   G = 70 000/(2(1.33)) = 26 315.8 MPa',
        'σx = 78 555.0 (600 + 0)×10⁻⁶ = 47.133 MPa;   σy = 78 555.0 (0 + 0.33(600))×10⁻⁶ = 15.554 MPa;   τxy = 26 315.8 × 346.410×10⁻⁶ = 9.116 MPa',
        'σ₁ = 78 555.0 (646.410 + 0.33(−46.410))×10⁻⁶ = 78 555.0 × 631.095×10⁻⁶ = 49.575 MPa',
        'σ₂ = 78 555.0 (−46.410 + 0.33(646.410))×10⁻⁶ = 78 555.0 × 166.905×10⁻⁶ = 13.111 MPa'
      ],
      run: runRosette,
      checks: rosetteChecks({
        ex: 600, ey: 0, gxy: 346.410, e1: 646.410, e2: -46.410, thetaP1: 15, gammaMax: 692.820,
        sx: 47.133, sy: 15.554, txy: 9.116, s1: 49.575, s2: 13.111
      })
    },
    {
      id: 'D2', group: 'rosette',
      title: 'D2 — Delta rosette, εx < 0 (principal angle > 45°)',
      purpose: 'Negative εx − εy forces the principal angle into the second quadrant (2θp = 150°, θp = 75°): tests atan2 handling for rosettes.',
      inputs: { type: 'delta', readings: [-200, 400, 100], E: 200, nu: 0.30 },
      steps: [
        'εx = εa = −200 με;   εy = [2(400 + 100) − (−200)]/3 = 1200/3 = 400 με',
        'γxy = 2(400 − 100)/√3 = 600/1.7320508 = 346.410 με',
        'ε_avg = 100 με;   (εx − εy)/2 = −300 με;   γxy/2 = 173.205 με;   R = √(300² + 173.205²) = 346.410 με',
        'ε₁ = 100 + 346.410 = 446.410 με;   ε₂ = 100 − 346.410 = −246.410 με;   γmax = 692.820 με',
        '2θp = atan2(γxy, εx − εy) = atan2(346.410, −600) = 150°  (second quadrant)  →  θp1 = 75°',
        'E/(1−ν²) = 200 000/0.91 = 219 780.2 MPa;   G = 200 000/2.6 = 76 923.1 MPa',
        'σx = 219 780.2 (−200 + 0.3(400))×10⁻⁶ = 219 780.2 × (−80×10⁻⁶) = −17.582 MPa',
        'σy = 219 780.2 (400 + 0.3(−200))×10⁻⁶ = 219 780.2 × 340×10⁻⁶ = 74.725 MPa;   τxy = 76 923.1 × 346.410×10⁻⁶ = 26.647 MPa',
        'σ₁ = 219 780.2 (446.410 + 0.3(−246.410))×10⁻⁶ = 219 780.2 × 372.487×10⁻⁶ = 81.865 MPa',
        'σ₂ = 219 780.2 (−246.410 + 0.3(446.410))×10⁻⁶ = 219 780.2 × (−112.487×10⁻⁶) = −24.722 MPa'
      ],
      run: runRosette,
      checks: rosetteChecks({
        ex: -200, ey: 400, gxy: 346.410, e1: 446.410, e2: -246.410, thetaP1: 75, gammaMax: 692.820,
        sx: -17.582, sy: 74.725, txy: 26.647, s1: 81.865, s2: -24.722
      })
    }
  ];

  /**
   * Run every check of a case.
   * @returns {{checks: Array, passed: number, total: number, ok: boolean}}
   */
  function evaluateCase(calc, c) {
    var result = c.run(calc, c);
    var rows = c.checks.map(function (chk) {
      var computed = chk.get(result);
      var diff = Math.abs(computed - chk.expected);
      return {
        label: chk.label, unit: chk.unit,
        expected: chk.expected, computed: computed,
        diff: diff, tol: chk.tol, ok: diff <= chk.tol
      };
    });
    var passed = rows.filter(function (r) { return r.ok; }).length;
    return { id: c.id, rows: rows, passed: passed, total: rows.length, ok: passed === rows.length, result: result };
  }

  function evaluateAll(calc) {
    return CASES.map(function (c) { return evaluateCase(calc, c); });
  }

  return { CASES: CASES, evaluateCase: evaluateCase, evaluateAll: evaluateAll };
}));
