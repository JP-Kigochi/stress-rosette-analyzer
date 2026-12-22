#!/usr/bin/env node
/**
 * Automated tests for the stress / strain-rosette calculation module.
 * No dependencies: only Node's built-in `assert` and `child_process`.
 *
 *   node tests/run-tests.js
 *
 * 1. Hand-calculated validation scenarios (js/validation.js)
 * 2. Cross-check against an independent numpy implementation (tests/independent_check.py)
 * 3. Randomised physical-invariant tests (deterministic seed)
 * 4. Edge cases and input validation
 */
'use strict';

var path = require('path');
var cp = require('child_process');
var calc = require(path.join(__dirname, '..', 'js', 'calc.js'));
var validation = require(path.join(__dirname, '..', 'js', 'validation.js'));

var passed = 0;
var failed = 0;

function check(name, cond, detail) {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.log('  FAIL  ' + name + (detail ? '  ->  ' + detail : ''));
  }
}

function near(a, b, tol) { return Math.abs(a - b) <= tol; }
function section(t) { console.log('\n' + t); }

/* Deterministic PRNG (mulberry32) so failures are reproducible. */
function rng(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
section('1. Hand-calculated validation scenarios');
var evals = validation.evaluateAll(calc);
evals.forEach(function (ev) {
  ev.rows.forEach(function (r) {
    check(ev.id + ' ' + r.label, r.ok,
      'expected ' + r.expected + ', computed ' + r.computed + ', |diff| ' + r.diff);
  });
  console.log('  ' + ev.id + ': ' + ev.passed + '/' + ev.total + (ev.ok ? ' ok' : ' FAILED'));
});

/* ------------------------------------------------------------------ */
section('2. Independent numpy cross-check (eigen-decomposition / linear solve)');
var py = null;
try {
  var out = cp.spawnSync('python3', ['-I', path.join(__dirname, 'independent_check.py'), '--json'], { encoding: 'utf8' });
  if (out.status === 0) { py = JSON.parse(out.stdout); }
} catch (e) { /* python not available */ }

if (!py) {
  console.log('  (skipped: python3 + numpy not available)');
} else {
  var stressIn = {
    S1: [80, 20, 40, 30], S2: [0, 0, 50, 22.5], S3: [-30, 50, -30, -20],
    S4: [100, 0, 0, 45], S5: [50, 50, 0, 30]
  };
  Object.keys(stressIn).forEach(function (k) {
    var a = stressIn[k];
    var r = calc.analyzeStress(a[0], a[1], a[2], a[3]);
    var p = py.stress[k];
    var tol = 1e-9;
    check(k + ' σ1', near(r.s1, p.s1, tol));
    check(k + ' σ2', near(r.s2, p.s2, tol));
    check(k + ' τmax', near(r.tauMax, p.tauMax, tol));
    check(k + " σx′", near(r.selected.sx, p.sx_sel, tol));
    check(k + " σy′", near(r.selected.sy, p.sy_sel, tol));
    check(k + " τx′y′", near(r.selected.txy, p.txy_sel, tol));
    if (!r.isotropic) {
      check(k + ' θp1', near(r.thetaP1, p.thetaP1, 1e-7), r.thetaP1 + ' vs ' + p.thetaP1);
      check(k + ' θs', near(r.thetaS1, p.thetaS, 1e-7), r.thetaS1 + ' vs ' + p.thetaS);
    }
  });
  var roIn = {
    R1: ['rectangular', [700, 600, -100], 210, 0.30], R2: ['rectangular', [0, 250, 0], 200, 0.30],
    D1: ['delta', [600, 300, 0], 70, 0.33], D2: ['delta', [-200, 400, 100], 200, 0.30]
  };
  Object.keys(roIn).forEach(function (k) {
    var a = roIn[k];
    var r = calc.analyzeRosetteMicro(a[0], a[1], a[2], a[3]);
    var p = py.rosette[k];
    check(k + ' εx', near(r.strain.ex, p.ex, 1e-12));
    check(k + ' εy', near(r.strain.ey, p.ey, 1e-12));
    check(k + ' γxy', near(r.strain.gxy, p.gxy, 1e-12));
    check(k + ' ε1', near(r.strain.e1, p.e1, 1e-12));
    check(k + ' ε2', near(r.strain.e2, p.e2, 1e-12));
    check(k + ' θp1', near(r.strain.thetaP1, p.thetaP1, 1e-7), r.strain.thetaP1 + ' vs ' + p.thetaP1);
    check(k + ' σx', near(r.stress.sx, p.sx, 1e-8));
    check(k + ' σy', near(r.stress.sy, p.sy, 1e-8));
    check(k + ' τxy', near(r.stress.txy, p.txy, 1e-8));
    check(k + ' σ1', near(r.stress.s1, p.s1, 1e-8));
    check(k + ' σ2', near(r.stress.s2, p.s2, 1e-8));
  });
  console.log('  numpy cross-check complete');
}

/* ------------------------------------------------------------------ */
section('3. Randomised invariant tests (1000 random states)');
var rand = rng(20262027);
function rv(scale) { return (rand() * 2 - 1) * scale; }

for (var i = 0; i < 1000; i++) {
  var sx = rv(300), sy = rv(300), txy = rv(200), th = rv(180);
  var A = calc.analyzeStress(sx, sy, txy, th);
  var tag = '[' + sx.toFixed(2) + ',' + sy.toFixed(2) + ',' + txy.toFixed(2) + ',' + th.toFixed(2) + '] ';

  // (a) first invariant
  check(tag + 'I1 invariant', near(A.selected.sx + A.selected.sy, sx + sy, 1e-9));
  // (b) second invariant: sx*sy - txy^2 is frame independent
  check(tag + 'I2 invariant', near(A.selected.sx * A.selected.sy - A.selected.txy * A.selected.txy,
    sx * sy - txy * txy, 1e-6));
  // (c) principal values satisfy s1 + s2 = sx + sy and s1*s2 = sx*sy - txy^2
  check(tag + 'sum of principals', near(A.s1 + A.s2, sx + sy, 1e-9));
  check(tag + 'product of principals', near(A.s1 * A.s2, sx * sy - txy * txy, 1e-6));
  // (d) on the principal plane tau = 0 and normal stresses are s1, s2
  var P = calc.transformStress(sx, sy, txy, A.thetaP1);
  check(tag + 'tau = 0 on principal plane', near(P.txy, 0, 1e-8), 'got ' + P.txy);
  check(tag + 'sx\' = s1 at thetaP1', near(P.sx, A.s1, 1e-8));
  check(tag + 'sy\' = s2 at thetaP1', near(P.sy, A.s2, 1e-8));
  // (e) shear plane: tau = +tauMax, normal = average
  var Sh = calc.transformStress(sx, sy, txy, A.thetaS1);
  check(tag + 'tau = +tauMax at thetaS', near(Sh.txy, A.tauMax, 1e-8));
  check(tag + 'sigma = avg at thetaS', near(Sh.sx, A.center, 1e-8));
  // (f) rotation by theta then by -theta recovers the original state
  var back = calc.transformStress(A.selected.sx, A.selected.sy, A.selected.txy, -th);
  check(tag + 'round trip', near(back.sx, sx, 1e-8) && near(back.sy, sy, 1e-8) && near(back.txy, txy, 1e-8));
  // (g) rotation is periodic with period 180 degrees
  var per = calc.transformStress(sx, sy, txy, th + 180);
  check(tag + '180° periodicity', near(per.sx, A.selected.sx, 1e-8) && near(per.txy, A.selected.txy, 1e-8));
  // (h) the selected point lies on Mohr's circle
  var dist = Math.hypot(A.mohr.P.s - A.center, A.mohr.P.t);
  check(tag + 'P on circle', near(dist, A.radius, 1e-8));
  // (i) angles are in (-90, 90]
  check(tag + 'angle range', A.thetaP1 > -90 && A.thetaP1 <= 90 && A.thetaP2 > -90 && A.thetaP2 <= 90);
}

// Rosette invariants
for (var j = 0; j < 500; j++) {
  var type = j % 2 === 0 ? 'rectangular' : 'delta';
  var E = 20 + rand() * 400;         // GPa
  var nu = 0.05 + rand() * 0.4;
  var rd = [rv(2000), rv(2000), rv(2000)]; // microstrain
  var R = calc.analyzeRosetteMicro(type, rd, E, nu);
  var rt = type + ' [' + rd.map(function (x) { return x.toFixed(1); }).join(',') + '] ';

  // (a) gauges reconstructed from (ex, ey, gxy) reproduce the readings
  check(rt + 'gauge reconstruction', R.gaugeResidual < 1e-12, 'residual ' + R.gaugeResidual);
  // (b) principal strains: sum and product
  check(rt + 'e1+e2 = ex+ey', near(R.strain.e1 + R.strain.e2, R.strain.ex + R.strain.ey, 1e-12));
  check(rt + 'e1*e2 = ex*ey - (g/2)^2',
    near(R.strain.e1 * R.strain.e2, R.strain.ex * R.strain.ey - Math.pow(R.strain.gxy / 2, 2), 1e-12));
  // (c) the strain along the principal axis is e1
  var se = calc.strainAt(R.strain.ex, R.strain.ey, R.strain.gxy, R.strain.thetaP1);
  check(rt + 'e(thetaP1) = e1', near(se.e, R.strain.e1, 1e-12));
  check(rt + 'g = 0 on principal axis', near(se.g, 0, 1e-12));
  // (d) principal stresses from principal strains equal the eigenvalues of the stress tensor
  check(rt + 's1 consistency', near(R.stress.s1, R.stressAnalysis.s1, 1e-7), R.stress.s1 + ' vs ' + R.stressAnalysis.s1);
  check(rt + 's2 consistency', near(R.stress.s2, R.stressAnalysis.s2, 1e-7));
  // (e) Hooke's law inverse: strains recovered from stresses (plane stress compliance)
  var exBack = (R.stress.sx - nu * R.stress.sy) / (E * 1000);
  var eyBack = (R.stress.sy - nu * R.stress.sx) / (E * 1000);
  var gBack = R.stress.txy / (R.stress.G);
  check(rt + 'Hooke inverse', near(exBack, R.strain.ex, 1e-12) && near(eyBack, R.strain.ey, 1e-12) && near(gBack, R.strain.gxy, 1e-12));
  // (f) out-of-plane strain from sigma_z = 0
  var ezBack = -nu * (R.stress.sx + R.stress.sy) / (E * 1000);
  check(rt + 'ez plane stress', near(ezBack, R.ez, 1e-12));
}
console.log('  1000 random stress states + 500 random rosette states checked');

/* ------------------------------------------------------------------ */
section('4. Edge cases and input validation');

check('wrap90(90)', calc.wrap90(90) === 90);
check('wrap90(-90)', calc.wrap90(-90) === 90);
check('wrap90(180)', calc.wrap90(180) === 0);
check('wrap90(135)', near(calc.wrap90(135), -45, 1e-12));
check('wrap90(-135)', near(calc.wrap90(-135), 45, 1e-12));
check('wrap90(540.5)', near(calc.wrap90(540.5), 0.5, 1e-9));

var iso = calc.analyzeStress(40, 40, 0, 17);
check('isotropic flag', iso.isotropic === true);
check('isotropic finite', [iso.s1, iso.s2, iso.thetaP1, iso.tauMax, iso.selected.sx, iso.selected.txy].every(isFinite));
var zero = calc.analyzeStress(0, 0, 0, 0);
check('all-zero state finite', zero.isotropic && isFinite(zero.thetaP1) && zero.s1 === 0);
var big = calc.analyzeStress(1e9, -1e9, 5e8, 33);
check('large values finite', isFinite(big.s1) && big.isotropic === false);
var tiny = calc.analyzeStress(1e-9, 0, 0, 0);
check('tiny uniaxial not flagged isotropic', tiny.isotropic === false || Math.abs(tiny.s1) < 1e-8);

check('no negative zero in output', Object.is(calc.analyzeStress(50, 50, 0, 30).selected.txy, 0));

// Rectangular rosette with equal strains -> hydrostatic strain, no shear
var eq = calc.analyzeRosetteMicro('rectangular', [500, 500, 500], 200, 0.3);
check('equal-biaxial rosette: gxy = 0', near(eq.strain.gxy, 0, 1e-15));
check('equal-biaxial rosette: isotropic', eq.strain.isotropic === true);
check('equal-biaxial rosette: s1 = s2', near(eq.stress.s1, eq.stress.s2, 1e-9));
// Delta rosette with equal strains
var eqd = calc.analyzeRosetteMicro('delta', [500, 500, 500], 200, 0.3);
check('delta equal strains: ex = ey = 500', near(eqd.strain.ex, 500e-6, 1e-15) && near(eqd.strain.ey, 500e-6, 1e-15));
check('delta equal strains: gxy = 0', near(eqd.strain.gxy, 0, 1e-15));
// Uniaxial stress state: ey = -nu ex  ->  s2 = 0
var uni = calc.analyzeRosetteMicro('rectangular', [800, 280, -240], 200, 0.3);
check('uniaxial: s1 = E*e1', near(uni.stress.s1, 200000 * 800e-6, 1e-9), String(uni.stress.s1));
check('uniaxial: s2 = 0', near(uni.stress.s2, 0, 1e-9), String(uni.stress.s2));
check('uniaxial: thetaP1 = 0', near(uni.strain.thetaP1, 0, 1e-9));

var threw = false;
try { calc.rosetteToStrain('hexagonal', [1, 2, 3]); } catch (e) { threw = true; }
check('unknown rosette type throws', threw);

check('stress input validation accepts numbers', calc.validateStressInputs(1, 2, 3, 4).length === 0);
check('stress input validation rejects NaN', calc.validateStressInputs(NaN, 2, 3, 4).length === 1);
check('stress input validation rejects Infinity theta', calc.validateStressInputs(1, 2, 3, Infinity).length === 1);
check('rosette validation accepts typical', calc.validateRosetteInputs([1, 2, 3], 200, 0.3).errors.length === 0);
check('rosette validation rejects E <= 0', calc.validateRosetteInputs([1, 2, 3], 0, 0.3).errors.length === 1);
check('rosette validation rejects nu = 0.6', calc.validateRosetteInputs([1, 2, 3], 200, 0.6).errors.length === 1);
check('rosette validation rejects nu = -1', calc.validateRosetteInputs([1, 2, 3], 200, -1).errors.length === 1);
check('rosette validation accepts nu = 0.5', calc.validateRosetteInputs([1, 2, 3], 200, 0.5).errors.length === 0);
check('rosette validation warns on negative nu', calc.validateRosetteInputs([1, 2, 3], 200, -0.2).warnings.length === 1);
check('rosette validation rejects NaN strain', calc.validateRosetteInputs([1, NaN, 3], 200, 0.3).errors.length === 1);

/* ------------------------------------------------------------------ */
console.log('\n' + (failed === 0 ? 'ALL TESTS PASSED' : 'TESTS FAILED') +
  ' — ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed === 0 ? 0 : 1);
