# 2D Stress & Strain Rosette Analyzer

An interactive web application for **two-dimensional stress analysis (Mohr's circle)** and **strain rosette analysis**, built for the *EMT 5203 Experimental Stress Analysis* practical (BSc Mechatronic Engineering, Dedan Kimathi University of Technology, 2026/2027).

> **Live application:** https://jp-kigochi.github.io/stress-rosette-analyzer/
>
> **Source code:** https://github.com/JP-Kigochi/stress-rosette-analyzer
>
> **Validation report:** [docs/VALIDATION.md](docs/VALIDATION.md)

| 2D stress & Mohr's circle | Strain rosette | Live validation tab |
|---|---|---|
| ![Stress tab](docs/screenshots/stress-tab.png) | ![Rosette tab](docs/screenshots/rosette-tab.png) | ![Validation tab](docs/screenshots/validation-tab.png) |

The app has no build step and no dependencies: it is plain HTML, CSS and JavaScript. Everything runs in the browser and no data is sent anywhere.

---

## Contents

1. [Features](#features)
2. [Running it](#running-it)
3. [Theory and equations](#theory-and-equations)
4. [Sign conventions](#sign-conventions)
5. [Assumptions and limitations](#assumptions-and-limitations)
6. [Validation](#validation)
7. [Project structure](#project-structure)
8. [Deployment](#deployment)
9. [Design notes](#design-notes)

---

## Features

**1. Two-dimensional stress analysis** (tab *2D Stress · Mohr's circle*)

- Inputs: σx, σy, τxy and an arbitrary plane angle θ. The angle can be typed, set with a slider, or set by **dragging point P on Mohr's circle**. The stress unit label (MPa, kPa, GPa, psi, ksi) is selectable.
- Outputs: principal stresses σ₁ and σ₂ with their directions θp1 and θp2; the maximum in-plane shear stress τmax, the plane it acts on and the normal stress there; and σx′, σy′ and τx′y′ on the selected plane. I also added the absolute maximum shear (with σz = 0) and the von Mises stress.
- **Interactive Mohr's circle** showing the points X, Y and P, the principal points, the maximum-shear points, the 2θ and 2θp arcs, labelled axes with units, and a live read-out.
- **Rotated stress element** drawn beside the original element, with normal and shear arrows scaled by magnitude, the rotated axes x′–y′ and the angle θ. Arrow directions follow the sign of each stress.
- Shortcut buttons set θ to θp1, θp2, θs (the maximum-shear plane) or 0°, and five worked examples load with one click.

**2. Strain rosette analysis** (tab *Strain rosette*)

- **Rectangular (0°, 45°, 90°)** and **delta (0°, 60°, 120°)** rosettes. Inputs: the three gauge strains (με), E (GPa) and ν.
- Outputs: εx, εy, the engineering shear strain γxy, the out-of-plane strain εz, the principal strains ε₁ and ε₂ with direction θp, the maximum in-plane shear strain γmax, and **σx, σy, τxy and the principal stresses σ₁, σ₂** for an isotropic linear-elastic material in plane stress, plus τmax and von Mises.
- A drawing of the rosette layout (gauge angles, principal axes, selected direction) and a **strain Mohr's circle** that also marks where each gauge sits on the circle, at twice its angle. Dragging P reads the strain in any direction.
- A self-check reconstructs the three gauge readings from the solved strain state and compares them with the inputs.
- Material presets (steel, aluminium, titanium, brass) and a button that sends the computed stresses to the 2D tab.

**3. Validation** (tab *Validation*): nine scenarios (five 2D-stress, two rectangular, two delta). Each shows its hand calculation, and the expected value, computed value, difference and tolerance for every quantity, recomputed live in the browser. A badge in the header shows the overall result.

**4. Theory & conventions** (tab): the equations, assumptions and sign conventions, inside the app.

Bad input (empty or non-numeric fields, E ≤ 0, ν outside −1 < ν ≤ 0.5) is reported on screen instead of producing NaN. The degenerate isotropic state (R = 0, for example σx = σy and τxy = 0) is handled explicitly: the principal directions are shown as indeterminate.

The layout is responsive for desktop and phone. The figures are driven by pointer events, so mouse and touch use the same code. The app follows the system light/dark theme, supports arrow-key navigation between tabs, and has a print stylesheet.

## Running it

Open `index.html` in a browser; it works straight from the file system. Or serve the folder locally:

```bash
python3 -m http.server 8000      # then open http://localhost:8000
```

Run the automated tests (Node 16 or newer; Python 3 with NumPy is optional and is used for the independent cross-check):

```bash
npm test                         # = node tests/run-tests.js
npm run report                   # regenerates docs/VALIDATION.md
```

---

## Theory and equations

Angles are in degrees in the interface. The formulas below use radians wherever a trigonometric function appears.

### 2D stress transformation

Assume plane stress, $\sigma_z=\tau_{xz}=\tau_{yz}=0$. Two quantities are used throughout: the average normal stress, which is the centre of Mohr's circle, and half the normal-stress difference.

$$\sigma_{avg}=\frac{\sigma_x+\sigma_y}{2}$$

$$\sigma_d=\frac{\sigma_x-\sigma_y}{2}$$

For a plane whose outward normal $x'$ is rotated by $\theta$ counter-clockwise from the $x$-axis:

$$\sigma_{x'}=\sigma_{avg}+\sigma_d\cos2\theta+\tau_{xy}\sin2\theta$$

$$\sigma_{y'}=\sigma_{avg}-\sigma_d\cos2\theta-\tau_{xy}\sin2\theta$$

$$\tau_{x'y'}=-\sigma_d\sin2\theta+\tau_{xy}\cos2\theta$$

### Mohr's circle, principal stresses and maximum shear

The radius of Mohr's circle equals the maximum in-plane shear stress, $R=\tau_{max}$:

$$R=\sqrt{\sigma_d^2+\tau_{xy}^2}$$

The principal stresses are the two ends of the horizontal diameter:

$$\sigma_{1,2}=\sigma_{avg}\pm R$$

The direction of $\sigma_1$ and the direction of $\sigma_2$ are

$$2\theta_{p1}=\mathrm{atan2}\left(\tau_{xy},\,\sigma_d\right)$$

$$\theta_{p2}=\theta_{p1}+90^\circ$$

I use `atan2` rather than a plain `arctan` so that $2\theta_{p1}$ lands in the correct quadrant. That makes $\theta_{p1}$ always the direction of the **larger** principal stress $\sigma_1$, for every combination of signs of $\sigma_d$ and $\tau_{xy}$. Planes repeat every 180°, so all angles are reported in $(-90^\circ,\,90^\circ]$.

The plane carrying $+\tau_{max}$ is at

$$\theta_s=\theta_{p1}-45^\circ$$

and the plane carrying $-\tau_{max}$ is at $\theta_{p1}+45^\circ$. The normal stress on both is $\sigma_{avg}$.

Two further plane-stress quantities are reported:

$$\sigma_{vM}=\sqrt{\sigma_1^2-\sigma_1\sigma_2+\sigma_2^2}$$

$$\tau_{abs}=\tfrac12\max\bigl(|\sigma_1-\sigma_2|,\,|\sigma_1|,\,|\sigma_2|\bigr)$$

The absolute maximum shear $\tau_{abs}$ includes the out-of-plane planes (with $\sigma_3=\sigma_z=0$). It can be larger than the in-plane $\tau_{max}$ when $\sigma_1$ and $\sigma_2$ have the same sign.

### Strain in a given direction

The strain transformation has the same form as the stress transformation, with $\sigma\to\varepsilon$ and $\tau\to\gamma/2$. That is why the strain Mohr's circle plots $\varepsilon$ against $\gamma/2$.

$$\varepsilon_{avg}=\frac{\varepsilon_x+\varepsilon_y}{2}$$

$$\varepsilon_d=\frac{\varepsilon_x-\varepsilon_y}{2}$$

$$\varepsilon(\theta)=\varepsilon_{avg}+\varepsilon_d\cos2\theta+\frac{\gamma_{xy}}{2}\sin2\theta$$

This is the same as the familiar form `εx cos²θ + εy sin²θ + γxy sinθ cosθ`.

### Strain rosettes

Gauge A (0°) defines the $x$-axis. Evaluating $\varepsilon(\theta)$ at the three gauge angles and solving for $\varepsilon_x$, $\varepsilon_y$ and $\gamma_{xy}$ gives the following.

**Rectangular rosette (0°, 45°, 90°)**

$$\varepsilon_x=\varepsilon_a$$

$$\varepsilon_y=\varepsilon_c$$

$$\gamma_{xy}=2\varepsilon_b-\varepsilon_a-\varepsilon_c$$

**Delta rosette (0°, 60°, 120°).** Gauges B and C read

$$\varepsilon_b=\tfrac14\varepsilon_x+\tfrac34\varepsilon_y+\tfrac{\sqrt3}{4}\gamma_{xy}$$

$$\varepsilon_c=\tfrac14\varepsilon_x+\tfrac34\varepsilon_y-\tfrac{\sqrt3}{4}\gamma_{xy}$$

Adding them eliminates $\gamma_{xy}$ and subtracting them eliminates the normal terms, which gives

$$\varepsilon_x=\varepsilon_a$$

$$\varepsilon_y=\frac{2(\varepsilon_b+\varepsilon_c)-\varepsilon_a}{3}$$

$$\gamma_{xy}=\frac{2(\varepsilon_b-\varepsilon_c)}{\sqrt3}$$

**Principal strains** use the same circle construction as for stress:

$$R_\varepsilon=\sqrt{\varepsilon_d^2+\left(\frac{\gamma_{xy}}{2}\right)^2}$$

$$\varepsilon_{1,2}=\varepsilon_{avg}\pm R_\varepsilon$$

$$2\theta_{p1}=\mathrm{atan2}\left(\frac{\gamma_{xy}}{2},\,\varepsilon_d\right)$$

$$\gamma_{max}=\varepsilon_1-\varepsilon_2$$

### Stresses from strains (isotropic, linear elastic, plane stress)

$$\sigma_x=\frac{E}{1-\nu^2}\left(\varepsilon_x+\nu\varepsilon_y\right)$$

$$\sigma_y=\frac{E}{1-\nu^2}\left(\varepsilon_y+\nu\varepsilon_x\right)$$

$$\tau_{xy}=G\gamma_{xy}$$

$$G=\frac{E}{2(1+\nu)}$$

The principal stresses follow directly from the principal strains:

$$\sigma_1=\frac{E}{1-\nu^2}\left(\varepsilon_1+\nu\varepsilon_2\right)$$

$$\sigma_2=\frac{E}{1-\nu^2}\left(\varepsilon_2+\nu\varepsilon_1\right)$$

The out-of-plane strain, which a rosette does not measure but which follows from $\sigma_z=0$, is

$$\varepsilon_z=-\frac{\nu}{1-\nu}\left(\varepsilon_x+\varepsilon_y\right)$$

For an isotropic material the principal axes of stress and strain coincide, so the principal stresses use the same $\theta_p$ as the principal strains. The tests check that these principal stresses equal the eigenvalues of the stress tensor built from $\sigma_x$, $\sigma_y$ and $\tau_{xy}$.

---

## Sign conventions

| Quantity | Convention |
|---|---|
| Normal stress / strain | Tension and elongation **positive**; compression and contraction negative. |
| Shear stress τxy | **Positive** when it acts in **+y on the +x face** (and in +x on the +y face), the standard positive-face, positive-direction convention. On the element drawing the arrows form the usual pinwheel. |
| Engineering shear strain γxy | γ = 2·εxy (tensor shear strain × 2). Positive when the angle between the +x and +y material lines **decreases**, consistent with positive τxy. |
| Plane angle θ | Counter-clockwise from the **x-axis to the outward normal x′** of the plane. Planes repeat every 180°. |
| Principal direction θp1 | Direction of the **larger** principal value (σ₁ or ε₁). θp2 = θp1 + 90°. |
| Rosette angles | Measured **counter-clockwise from gauge A**, which defines the x-axis. |
| Mohr's circle axes | σ (or ε) to the right and τ (or γ/2) **positive downward**. With this layout a counter-clockwise rotation θ of the element is a counter-clockwise rotation 2θ on the circle. Point X = (σx, τxy), Y = (σy, −τxy), P = (σx′, τx′y′). |
| Units | 2D tab: the chosen unit is a label only (the mathematics is unit-agnostic). Rosette tab: strain in microstrain (με = 10⁻⁶), E in GPa, stresses in MPa. |

## Assumptions and limitations

- Plane stress on a free surface (σz = 0); strain gauges measure surface strain. The out-of-plane strain εz is computed but is not measured by a rosette.
- Homogeneous, isotropic, linear-elastic material, small strains, and the same E and ν everywhere.
- The three gauges are treated as co-located (uniform strain over the rosette footprint) and perfectly aligned with the stated angles.
- Gauge readings are assumed to be **already corrected** for gauge factor, transverse sensitivity, temperature and lead-wire effects. The app applies no such corrections.
- E must be positive and Poisson's ratio must satisfy −1 < ν ≤ 0.5. A negative ν triggers a warning, not an error.
- Isotropic states (R = 0, within a 10⁻¹² relative tolerance) have no unique principal directions, so θp is shown as indeterminate. Values below 10⁻¹² are displayed as 0 so that results never show "−0".
- Yield or failure prediction is out of scope. Von Mises and absolute maximum shear are provided for information only.

---

## Validation

The brief asks for at least two 2D-stress cases and one per rosette type, compared against independent hand calculations. I defined **nine scenarios**: five stress, two rectangular and two delta, each with its working written out.

| ID | Scenario | What it tests |
|---|---|---|
| S1 | σx=80, σy=20, τxy=40 MPa, θ=30° | General state with a 3-4-5 radius, so the hand arithmetic is exact |
| S2 | σx=σy=0, τxy=50 MPa, θ=22.5° | Pure shear: principal planes at ±45°, circle centred at the origin |
| S3 | σx=−30, σy=50, τxy=−30 MPa, θ=−20° | Negative shear and a third-quadrant 2θp (checks `atan2`) |
| S4 | σx=100, σy=0, τxy=0 MPa, θ=45° | Uniaxial bar: σ/2 normal and σ/2 shear on the 45° plane |
| S5 | σx=σy=50, τxy=0 MPa | Hydrostatic, degenerate circle (R = 0, no division by zero) |
| R1 | Rectangular, 700/600/−100 με, E=210 GPa, ν=0.30 | General rosette with a 3-4-5 strain circle |
| R2 | Rectangular, 0/250/0 με, E=200 GPa, ν=0.30 | Pure-shear field, θp = 45° |
| D1 | Delta, 600/300/0 με, E=70 GPa, ν=0.33 | Delta inversion formulas, θp = 15° |
| D2 | Delta, −200/400/100 με, E=200 GPa, ν=0.30 | θp = 75°, second-quadrant 2θp |

How the validation works:

1. **Hand calculation.** The expected values for each scenario come from closed-form arithmetic, shown step by step in [docs/VALIDATION.md](docs/VALIDATION.md) and in the app's Validation tab. They are stored as constants in `js/validation.js`; the application never computes its own expected values.
2. **Comparison.** `js/calc.js` is run on the same inputs and every quantity is compared with the hand value (tolerance 0.001 MPa, 0.001° or 0.001 με, matching the three-decimal rounding of the hand values). The report lists inputs, **expected**, **computed**, absolute difference and PASS/FAIL. All **95 checks pass**.
3. **Independent numerical check.** `tests/independent_check.py` recomputes everything with different mathematics: eigen-decomposition of the tensors, the rotation `Q S Qᵀ`, a 3×3 linear solve for the rosettes and the plane-stress stiffness matrix. `tests/run-tests.js` compares this with the JavaScript results (10⁻⁹ for stresses and strains, 10⁻⁷ for angles).
4. **Property tests.** 1 000 random stress states and 500 random rosette states are checked against invariants:
   - σx+σy and σxσy−τxy² do not change under rotation.
   - τ = 0 and σx′ = σ₁ on the principal plane.
   - τ = +τmax and σ = σavg on the shear plane.
   - Rotating by θ and then by −θ returns the input, and the result repeats every 180°.
   - P lies on the circle, and the gauge readings are reconstructed from the solved state.
   - Hooke's law inverts exactly, and εz follows from σz = 0.
5. **Test sensitivity.** The tests were checked by deliberately breaking `calc.js`: flipping the sign of the τ·sin2θ term, or of the delta γxy formula, makes thousands of checks fail, and they pass again once the code is restored.

Run it any time with `npm test`. The app also re-runs the scenarios on every page load.

A short extract (S1 and R1; the full tables are in [docs/VALIDATION.md](docs/VALIDATION.md)):

| Case | Quantity | Expected (hand) | Computed |
|---|---|---:|---:|
| S1 | σ₁ / σ₂ | 100.000 / 0.000 MPa | 100.000 / 0.000 MPa |
| S1 | θp1 | 26.565° | 26.565° |
| S1 | σx′, τx′y′ at θ=30° | 99.641, −5.981 MPa | 99.641, −5.981 MPa |
| R1 | εx, εy, γxy | 700, −100, 600 με | 700, −100, 600 με |
| R1 | ε₁ / ε₂, θp | 800 / −200 με, 18.435° | 800 / −200 με, 18.435° |
| R1 | σ₁ / σ₂ | 170.769 / 9.231 MPa | 170.769 / 9.231 MPa |

---

## Project structure

```
index.html                    Application shell (four tabs)
css/style.css                 Styles: light/dark themes, responsive layout, print
js/calc.js                    All the mathematics (pure functions; browser global + Node module)
js/validation.js              Validation scenarios: hand-calculated expected values and working
js/app.js                     User interface: inputs, results, SVG Mohr's circles, element and rosette drawings
tests/run-tests.js            Automated tests (hand cases, NumPy cross-check, random invariants, edge cases)
tests/independent_check.py    Independent NumPy implementation used as a cross-check
tests/generate-validation-report.js   Builds docs/VALIDATION.md from js/validation.js
docs/VALIDATION.md            Full validation report (generated)
docs/screenshots/             Images used in this README
.github/workflows/pages.yml   CI: run tests, then deploy to GitHub Pages
package.json                  `npm test`, `npm run report`
```

I kept the mathematics (`calc.js`) separate from the interface (`app.js`). The browser and the Node tests load the same `calc.js`, so what is tested is exactly what runs on the page.

---

## Deployment

The app is served by **GitHub Pages** directly from this repository: `index.html` sits at the root and there is no build step. The workflow in `.github/workflows/pages.yml` runs `npm test`, checks that the validation report is up to date, and then deploys to Pages.

To host your own copy:

1. Fork or clone the repository and push it to a public repository.
2. In *Settings → Pages*, set the source to **GitHub Actions** (tests gate the deployment) or to **Deploy from a branch** with `main` and `/ (root)`.
3. The site appears at `https://<github-username>.github.io/<repository-name>/` after a minute.

Any static host (Netlify, Cloudflare Pages, Vercel) also works, since there is nothing to build. The repository contains no personal data or credentials.

---

## Design notes

**Architecture.** `calc.js` exports pure functions (`analyzeStress`, `analyzeRosette`, `strainAt`, and so on). `app.js` reads the inputs, calls them and renders the results; it contains no engineering formulas. `validation.js` holds the scenarios used by both the in-page validation table and the Node tests.

**Decisions and the reasons for them**

- **Mohr's circle with τ positive downward.** With τ up, a counter-clockwise element rotation would plot as clockwise on the circle. With τ down, the angle on the circle is +2θ in the same sense as the element rotation, so the drawn 2θ arc and the rotated element always agree. The consequence is that Y is plotted at (σy, −τxy).
- **`atan2` for the principal angle.** `tan 2θp = τ/σd` has two solutions 90° apart. `atan2(τ, σd)` selects the one for which σx′ equals the *larger* principal stress. Scenarios S3 and D2 exist to test the quadrants where a plain `arctan` goes wrong.
- **Shear planes.** On the plane at θp1 − 45° the shear is +τmax, and at θp1 + 45° it is −τmax. This follows from τx′y′ = R·sin(2θp − 2θ).
- **Engineering versus tensor shear strain.** The rosette equations give γxy, the engineering shear strain. The stress–strain relation uses τxy = Gγxy, while the strain Mohr's circle uses γ/2 on its vertical axis. Mixing up these two factors of 2 is a common error in rosette calculations; scenario R2 (pure shear, ε₁ = γ/2) checks it.
- **Principal stresses from principal strains.** For an isotropic material σ₁ = E/(1−ν²)·(ε₁ + νε₂). The tests confirm this equals the eigenvalues of the stress tensor built from σx, σy and τxy.
- **Degenerate states.** When R is zero the direction of the principal axes is undefined. The app flags this instead of reporting an arbitrary angle, and draws the circle as a point.

**Notes on specific results**

- *Why isn't the delta-rosette εy simply εb or εc?* Those gauges lie at 60° and 120°, so each reads a mix of εx, εy and γxy. Adding εb and εc cancels γxy, which gives εy = [2(εb + εc) − εa]/3.
- *Why can the absolute maximum shear exceed τmax?* If σ₁ and σ₂ have the same sign, the largest of the three Mohr circles (using σ₃ = 0) is the one through σ₁ and 0, with radius |σ₁|/2.
- *Why plane stress for a strain-gauge analysis?* A rosette measures strain on a free surface, where σz = 0. The out-of-plane strain εz is not zero, but it is not needed to find σx, σy and τxy.
- *What would change for an anisotropic material?* The stress–strain matrix would no longer be the isotropic plane-stress one, and the principal axes of stress and strain would no longer coincide.

---

Author: [JP-Kigochi](https://github.com/JP-Kigochi) · EMT 5203 Experimental Stress Analysis, Practical CAT 2026/2027, Department of Mechatronic Engineering, Dedan Kimathi University of Technology.
