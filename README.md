# 2D Stress & Strain Rosette Analyzer

Interactive web application for **two-dimensional stress analysis (Mohr's circle)** and **strain rosette analysis**, built for the *EMT 5203 Experimental Stress Analysis* practical (BSc Mechatronic Engineering, Dedan Kimathi University of Technology, 2026/2027).

> **Live application:** `https://<github-username>.github.io/<repository-name>/` &nbsp;←&nbsp; replace with your GitHub Pages address after deploying (see [Deployment](#deployment))
>
> **Validation report:** [docs/VALIDATION.md](docs/VALIDATION.md) · **Source:** this repository

| 2D stress & Mohr's circle | Strain rosette | Live validation tab |
|---|---|---|
| ![Stress tab](docs/screenshots/stress-tab.png) | ![Rosette tab](docs/screenshots/rosette-tab.png) | ![Validation tab](docs/screenshots/validation-tab.png) |

No build step, no dependencies, no server: plain HTML + CSS + JavaScript. Everything runs in the browser and no data is sent anywhere.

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
9. [Explaining the implementation](#explaining-the-implementation)

---

## Features

**1. Two-dimensional stress analysis** (tab *2D Stress · Mohr's circle*)

- Inputs: σx, σy, τxy and an arbitrary plane angle θ (number box, slider, or by **dragging point P on Mohr's circle**). Selectable stress unit label (MPa, kPa, GPa, psi, ksi).
- Outputs: principal stresses σ₁, σ₂ and their directions θp1, θp2; maximum in-plane shear stress τmax, the plane it acts on and the normal stress there; σx′, σy′ and τx′y′ on the selected plane. Extras: absolute maximum shear (σz = 0) and von Mises stress.
- **Interactive Mohr's circle** with the points X, Y, P, the principal points and the shear-maximum points, the 2θ and 2θp arcs, labelled axes with units, and a live read-out.
- **Rotated stress element** drawn next to the original element: normal and shear arrows with magnitudes, the rotated axes x′–y′, and the angle θ. Arrow directions follow the sign of each stress.
- Shortcut buttons: set θ to θp1, θp2, θs (max-shear plane) or 0°. Five worked examples can be loaded with one click.

**2. Strain rosette analysis** (tab *Strain rosette*)

- **Rectangular (0°, 45°, 90°)** and **delta (0°, 60°, 120°)** rosettes. Inputs: three gauge strains (με), E (GPa), ν.
- Outputs: εx, εy, engineering shear strain γxy, out-of-plane strain εz, principal strains ε₁, ε₂ with direction θp, maximum in-plane shear strain γmax, **σx, σy, τxy and principal stresses σ₁, σ₂** (isotropic, linear-elastic, plane stress), plus τmax and von Mises.
- Rosette layout drawing (gauges to scale of their angles, principal axes, selected direction) and a **strain Mohr's circle** that also shows where each gauge sits on the circle (at twice its angle). The strain at any direction θ can be read by dragging P.
- Self-check: the three gauge readings are reconstructed from the solved strain state and compared with the inputs.
- Material presets (steel, aluminium, titanium, brass) and a button to send the computed stresses to the 2D tab.

**3. Validation** (tab *Validation*): nine scenarios (five 2D-stress, two rectangular, two delta), each with the hand calculation worked out, and the *expected*, *computed*, *difference* and *tolerance* for every quantity — recomputed live in the browser. The header badge shows the overall result.

**4. Theory & conventions** (tab): equations, assumptions and sign conventions inside the app.

Input errors (empty or non-numeric fields, E ≤ 0, ν outside −1 < ν ≤ 0.5) are reported on screen instead of producing NaN. The degenerate isotropic state (R = 0, e.g. σx = σy and τxy = 0) is handled explicitly: principal directions are shown as indeterminate.

Responsive layout for desktop and phone (the figures are driven by pointer events, so mouse and touch use the same code path), follows the system light/dark theme, supports keyboard navigation between tabs (arrow keys) and has a print stylesheet.

## Running it

**Just open `index.html`** in a browser — it works from the file system.

Or serve the folder locally:

```bash
python3 -m http.server 8000      # then open http://localhost:8000
```

Run the automated tests (Node ≥ 16; Python 3 + NumPy optional, used for the independent cross-check):

```bash
npm test                         # = node tests/run-tests.js
npm run report                   # regenerates docs/VALIDATION.md
```

---

## Theory and equations

Angles are in degrees in the interface; formulas below use radians where trigonometric functions appear.

### 2D stress transformation

For a plane whose outward normal $x'$ is rotated by $\theta$ counter-clockwise from the $x$-axis (plane stress, $\sigma_z=\tau_{xz}=\tau_{yz}=0$):

$$\sigma_{x'}=\frac{\sigma_x+\sigma_y}{2}+\frac{\sigma_x-\sigma_y}{2}\cos2\theta+\tau_{xy}\sin2\theta$$

$$\sigma_{y'}=\frac{\sigma_x+\sigma_y}{2}-\frac{\sigma_x-\sigma_y}{2}\cos2\theta-\tau_{xy}\sin2\theta$$

$$\tau_{x'y'}=-\frac{\sigma_x-\sigma_y}{2}\sin2\theta+\tau_{xy}\cos2\theta$$

### Mohr's circle, principal stresses and maximum shear

$$\sigma_{avg}=\frac{\sigma_x+\sigma_y}{2},\qquad R=\sqrt{\left(\frac{\sigma_x-\sigma_y}{2}\right)^2+\tau_{xy}^2}=\tau_{max}$$

$$\sigma_{1,2}=\sigma_{avg}\pm R$$

$$2\theta_{p1}=\operatorname{atan2}\!\left(\tau_{xy},\ \frac{\sigma_x-\sigma_y}{2}\right),\qquad \theta_{p2}=\theta_{p1}\pm90^\circ$$

`atan2` (not a plain `arctan`) is used so that $2\theta_{p1}$ lies in the correct quadrant. That makes $\theta_{p1}$ always the direction of the **larger** principal stress $\sigma_1$, for every combination of signs of $(\sigma_x-\sigma_y)$ and $\tau_{xy}$. Planes repeat every 180°, so all angles are reported in $(-90^\circ,90^\circ]$.

The plane carrying $+\tau_{max}$ is at $\theta_s=\theta_{p1}-45^\circ$ (the other, with $-\tau_{max}$, is at $\theta_{p1}+45^\circ$); the normal stress on both is $\sigma_{avg}$.

Additional plane-stress quantities:

$$\sigma_{vM}=\sqrt{\sigma_1^2-\sigma_1\sigma_2+\sigma_2^2},\qquad \tau_{abs,max}=\tfrac12\max\left(|\sigma_1-\sigma_2|,\ |\sigma_1|,\ |\sigma_2|\right)$$

The absolute maximum shear includes the out-of-plane planes (with $\sigma_3=\sigma_z=0$), and can be larger than the in-plane $\tau_{max}$ when $\sigma_1$ and $\sigma_2$ have the same sign.

### Strain at a direction

$$\varepsilon(\theta)=\varepsilon_x\cos^2\theta+\varepsilon_y\sin^2\theta+\gamma_{xy}\sin\theta\cos\theta$$

The strain transformation is identical to the stress transformation with $\sigma\to\varepsilon$ and $\tau\to\gamma/2$, which is why the strain Mohr's circle plots $\varepsilon$ against $\gamma/2$.

### Strain rosettes

Gauge A (0°) defines the $x$-axis. Applying $\varepsilon(\theta)$ at the three gauge angles and solving for $\varepsilon_x,\varepsilon_y,\gamma_{xy}$:

**Rectangular (0°, 45°, 90°)**

$$\varepsilon_x=\varepsilon_a,\qquad \varepsilon_y=\varepsilon_c,\qquad \gamma_{xy}=2\varepsilon_b-\varepsilon_a-\varepsilon_c$$

**Delta (0°, 60°, 120°)** — from $\varepsilon_b=\tfrac14\varepsilon_x+\tfrac34\varepsilon_y+\tfrac{\sqrt3}{4}\gamma_{xy}$ and $\varepsilon_c=\tfrac14\varepsilon_x+\tfrac34\varepsilon_y-\tfrac{\sqrt3}{4}\gamma_{xy}$:

$$\varepsilon_x=\varepsilon_a,\qquad \varepsilon_y=\frac{2(\varepsilon_b+\varepsilon_c)-\varepsilon_a}{3},\qquad \gamma_{xy}=\frac{2(\varepsilon_b-\varepsilon_c)}{\sqrt3}$$

**Principal strains** (same circle construction as for stress):

$$\varepsilon_{1,2}=\frac{\varepsilon_x+\varepsilon_y}{2}\pm\sqrt{\left(\frac{\varepsilon_x-\varepsilon_y}{2}\right)^2+\left(\frac{\gamma_{xy}}{2}\right)^2},\qquad 2\theta_{p1}=\operatorname{atan2}\!\left(\frac{\gamma_{xy}}{2},\ \frac{\varepsilon_x-\varepsilon_y}{2}\right),\qquad \gamma_{max}=\varepsilon_1-\varepsilon_2$$

### Stresses from strains (isotropic, linear elastic, plane stress)

$$\sigma_x=\frac{E}{1-\nu^2}(\varepsilon_x+\nu\varepsilon_y),\qquad \sigma_y=\frac{E}{1-\nu^2}(\varepsilon_y+\nu\varepsilon_x),\qquad \tau_{xy}=G\gamma_{xy},\quad G=\frac{E}{2(1+\nu)}$$

$$\sigma_1=\frac{E}{1-\nu^2}(\varepsilon_1+\nu\varepsilon_2),\qquad \sigma_2=\frac{E}{1-\nu^2}(\varepsilon_2+\nu\varepsilon_1),\qquad \varepsilon_z=-\frac{\nu}{1-\nu}(\varepsilon_x+\varepsilon_y)$$

For an isotropic material the principal axes of stress and strain coincide, so the principal stresses are computed directly from the principal strains with the same $\theta_p$. (The tests verify this equals the eigenvalues of the stress tensor built from $\sigma_x,\sigma_y,\tau_{xy}$.)

---

## Sign conventions

| Quantity | Convention |
|---|---|
| Normal stress / strain | Tension and elongation **positive**; compression and contraction negative. |
| Shear stress τxy | **Positive** when it acts in **+y on the +x face** (and in +x on the +y face), i.e. the standard "positive-face, positive-direction" convention. On the element drawing the arrows form the usual pinwheel. |
| Engineering shear strain γxy | γ = 2·εxy (tensor shear strain × 2). Positive when the angle between the +x and +y material lines **decreases**, consistent with positive τxy. |
| Plane angle θ | Counter-clockwise from the **x-axis to the outward normal x′** of the plane. Planes repeat every 180°. |
| Principal direction θp1 | Direction of the **larger** principal value (σ₁ or ε₁). θp2 = θp1 ± 90°. |
| Rosette angles | Measured **counter-clockwise from gauge A**, which defines the x-axis. |
| Mohr's circle axes | σ (or ε) to the right and τ (or γ/2) **positive downward**. With this layout a counter-clockwise rotation θ of the element is a counter-clockwise rotation 2θ on the circle. Point X = (σx, τxy), Y = (σy, −τxy), P = (σx′, τx′y′). |
| Units | 2D tab: the chosen unit is a label only (the mathematics is unit-agnostic). Rosette tab: strain in microstrain (με = 10⁻⁶), E in GPa, stresses in MPa. |

## Assumptions and limitations

- Plane stress on a free surface (σz = 0); strain gauges measure surface strain. The out-of-plane strain εz is computed but is not measured by a rosette.
- Homogeneous, isotropic, linear-elastic material; small strains; the same E and ν apply everywhere.
- The three gauges are treated as co-located (uniform strain over the rosette footprint) and perfectly aligned with the stated angles.
- Gauge readings are assumed to be **already corrected** (gauge factor, transverse sensitivity, temperature, lead-wire effects). The app performs no such corrections.
- Poisson's ratio must satisfy −1 < ν ≤ 0.5 and E > 0; a negative ν triggers a warning, not an error.
- Isotropic states (R = 0, within 10⁻¹² relative tolerance) have no unique principal directions; θp is shown as indeterminate. Values below 10⁻¹² are displayed as 0 so that results never show "−0".
- Yield or failure prediction is outside scope; von Mises and absolute maximum shear are provided for information only.

---

## Validation

The brief asks for at least two 2D-stress cases and one per rosette type, compared against independent hand calculations. This project has **nine scenarios** — five stress, two rectangular, two delta — each with the working written out.

| ID | Scenario | What it tests |
|---|---|---|
| S1 | σx=80, σy=20, τxy=40 MPa, θ=30° | General state with a 3-4-5 radius: exact hand arithmetic |
| S2 | σx=σy=0, τxy=50 MPa, θ=22.5° | Pure shear: principal planes at ±45°, circle centred at origin |
| S3 | σx=−30, σy=50, τxy=−30 MPa, θ=−20° | Negative shear, third-quadrant 2θp (atan2 correctness) |
| S4 | σx=100, σy=0, τxy=0 MPa, θ=45° | Uniaxial bar: σ/2 normal and σ/2 shear on the 45° plane |
| S5 | σx=σy=50, τxy=0 MPa | Hydrostatic / degenerate circle (R = 0, no division by zero) |
| R1 | Rectangular, 700/600/−100 με, E=210 GPa, ν=0.30 | General rosette with a 3-4-5 strain circle |
| R2 | Rectangular, 0/250/0 με, E=200 GPa, ν=0.30 | Pure shear field, θp = 45° |
| D1 | Delta, 600/300/0 με, E=70 GPa, ν=0.33 | Delta inversion formulas, θp = 15° |
| D2 | Delta, −200/400/100 με, E=200 GPa, ν=0.30 | θp = 75° (second-quadrant 2θp) |

How the validation works:

1. **Hand calculation.** Each scenario's expected values come from closed-form hand arithmetic (shown step by step in [docs/VALIDATION.md](docs/VALIDATION.md) and in the app's Validation tab). They are stored as constants in `js/validation.js`; the application never computes its own expected values.
2. **Comparison.** `js/calc.js` is run on the same inputs; every quantity is compared against the hand value (tolerance 0.001 MPa / 0.001° / 0.001 με, matching the 3-decimal rounding of the hand values). The report lists inputs, **expected**, **computed**, absolute difference and PASS/FAIL. All **95 checks pass**.
3. **Independent numerical confirmation.** `tests/independent_check.py` recomputes everything with different mathematics (eigen-decomposition of the tensors, rotation `Q S Qᵀ`, a 3×3 linear solve for the rosettes, the plane-stress stiffness matrix). `tests/run-tests.js` compares this to the JavaScript results (10⁻⁹ for stresses and strains, 10⁻⁷ for angles).
4. **Property tests.** 1 000 random stress states and 500 random rosette states are checked against invariants: σx+σy and σxσy−τxy² are unchanged by rotation; τ = 0 and σx′ = σ₁ on the principal plane; τ = +τmax and σ = σavg on the shear plane; rotation by θ then −θ returns the input; 180° periodicity; P lies on the circle; gauge readings are reconstructed from the solved state; Hooke's law inverts exactly; εz follows from σz = 0.
5. **Test sensitivity.** The suite was checked by hand-injecting bugs into `calc.js` (flipping the sign of the τ·sin2θ term, or of the delta γxy formula): thousands of checks then fail, and they pass again once the code is restored.

Run it any time with `npm test`; the app also re-runs the scenarios on every page load.

Example (S1 and R1, abridged — full tables in [docs/VALIDATION.md](docs/VALIDATION.md)):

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
js/calc.js                    All mathematics (pure functions; browser global + Node module)
js/validation.js              Validation scenarios: hand-calculated expected values and working
js/app.js                     User interface: inputs, results, SVG Mohr's circles, element and rosette drawings
tests/run-tests.js            Automated tests (hand cases, numpy cross-check, random invariants, edge cases)
tests/independent_check.py    Independent NumPy implementation used as a cross-check
tests/generate-validation-report.js   Builds docs/VALIDATION.md from js/validation.js
docs/VALIDATION.md            Full validation report (generated)
docs/screenshots/             Images used in this README
.github/workflows/pages.yml   CI: run tests, then deploy to GitHub Pages
package.json                  `npm test`, `npm run report`
```

The mathematics (`calc.js`) is deliberately separate from the interface (`app.js`): the same file is loaded by the browser and by the Node tests, so what is tested is exactly what runs on the page.

---

## Deployment

**GitHub Pages — option A (no Actions needed)**

1. Create a **public** repository and push this folder to the `main` branch.
2. Repository → *Settings* → *Pages* → *Build and deployment* → Source: **Deploy from a branch** → Branch: `main`, folder `/ (root)` → *Save*.
3. After a minute the site is live at `https://<github-username>.github.io/<repository-name>/`.

**GitHub Pages — option B (tests gate the deployment)**

1. Push the folder to `main`.
2. Repository → *Settings* → *Pages* → Source: **GitHub Actions**.
3. The included workflow `.github/workflows/pages.yml` runs `npm test`, checks the validation report is current, and only then deploys.

Equivalent platforms (Netlify Drop, Cloudflare Pages, Vercel) also work: it is a static site with `index.html` at the root and no build command.

Nothing in the repository contains personal data or credentials. Before submitting, put the live address in the *Live application* line at the top of this file.

---

## Explaining the implementation

A short guide for anyone who needs to walk through or defend the code.

**Architecture.** `calc.js` exports pure functions (`analyzeStress`, `analyzeRosette`, `strainAt`, …). `app.js` reads the inputs, calls them and renders; it never contains engineering formulas. `validation.js` holds the test scenarios used by both the in-page validation table and the Node tests.

**Key design decisions and why**

- **Mohr's circle with τ positive downward.** With τ up, a counter-clockwise element rotation would plot as clockwise on the circle. With τ down, the angle on the circle is +2θ in the same sense as the element rotation, so the drawn 2θ arc and the rotated element always agree. The consequence is that Y is plotted at (σy, −τxy).
- **`atan2` for the principal angle.** `tan 2θp = τ/((σx−σy)/2)` has two solutions 90° apart; `atan2(τ, (σx−σy)/2)` selects the one for which σx′ equals the *larger* principal stress. S3 and D2 exist specifically to test the quadrants where a naive `arctan` goes wrong.
- **Shear plane.** On the plane at θp1 − 45° the shear is +τmax, and at θp1 + 45° it is −τmax. This follows from τx′y′ = R·sin(2θp − 2θ).
- **Engineering vs tensor shear strain.** The rosette equations give γxy (engineering). The stress-strain relation uses τxy = Gγxy; the strain Mohr's circle uses γ/2 as its vertical axis. Mixing up these two factors of 2 is the most common error in rosette calculations; R2 (pure shear, ε₁ = γ/2) checks it.
- **Principal stresses from principal strains.** Because the material is isotropic, σ₁ = E/(1−ν²)·(ε₁ + νε₂). The tests confirm this equals the eigenvalues of the stress tensor built from σx, σy, τxy.
- **Degenerate states.** When R is zero the direction of the principal axes is mathematically undefined; the app flags it instead of reporting an arbitrary angle, and the circle is drawn as a point.

**Likely questions**

- *Why is the delta-rosette εy not simply εb or εc?* Because those gauges lie at 60° and 120°; each reads a mix of εx, εy and γxy. Adding εb + εc cancels γxy, giving εy = [2(εb+εc) − εa]/3.
- *Why can τabs,max exceed τmax?* If σ₁ and σ₂ have the same sign, the largest Mohr circle (using σ₃ = 0) is the one through σ₁ and 0, with radius |σ₁|/2.
- *Why plane stress for a strain-gauge analysis?* A rosette measures strain on a free surface where σz = 0; εz ≠ 0 but it is not needed to find σx, σy, τxy.
- *How do you know the program is right?* Hand-calculated scenarios (including adversarial sign cases), an independent NumPy implementation, thousands of random invariant checks, and manual bug-injection checks confirming that the tests fail when the maths is broken.
- *What would change for an anisotropic material?* The stress–strain matrix would no longer be the isotropic plane-stress one and the principal strain and stress axes would no longer coincide.

---

*EMT 5203 Experimental Stress Analysis — Practical CAT 2026/2027. AI-assisted development was used; the author is responsible for being able to explain every part of the implementation (see the section above).*
