# JAYARAMSRK

Static, multi-page GitHub Pages site for “The business of what comes next.”

## Run locally

From the repository root, run `python3 -m http.server 8000` and open `http://localhost:8000`.

## Deploy

Push the `main` branch to `JayaramSRK/JayaramSRK.github.io`. GitHub Pages serves the root of `main`; no build step is required.

## Edit the data

Portfolio case studies are driven by `data/projects.json`. Each scenario includes a problem, constraints, approach, outputs, lesson, critical-thinking question and illustrative measures. Replace hypothetical examples with approved, verifiable case evidence before presenting them as actual work.

See [case-study evidence and decision methods](docs/case-study-evidence.md) for the evidence standard and practical analysis techniques used to frame scenarios. Pareto, sensitivity, scenario, and probabilistic methods are decision aids; their assumptions and limits should travel with every conclusion.

The interactive [decision methods lab](decision-lab.html) now presents six accessible tabs: weighted portfolio scoring, Pareto analysis, discounted scenario valuation and break-even sensitivity, seeded Monte Carlo risk analysis, critical-path scheduling, and exact 0/1 knapsack selection. Inputs are synthetic; simulation distributions are not calibrated forecasts, and the optimization assumes additive value without dependencies. The pure methods are in `decision-methods.js` and run in the browser without third-party packages.

The learning and credentials page is driven by `data/credentials.json`. It separates courses, introductory learning, training series, simulations, accreditations, and credentials by type, and organizes 39 unique records across 12 capability areas. Completion titles are published as supplied by the profile owner; issuer icons are visual identifiers, not independent verification. Market relevance, lessons, business impact, and ROI sections describe learning context and potential measures, not claimed results.

The home-page introduction uses browser speech synthesis only after a visitor presses play; the accompanying transcript is always available. The voice depends on the visitor's device and browser.

The home page opens with an interactive portfolio dashboard and page directory. Its guide is a local scripted tour, not a connected AI agent; dashboard charts describe site inventory and conceptual methods, not live performance data.

## Visual inspiration

The cinematic opening and scene-based storytelling were informed by [Gireesh Kumar Reddy's cinematic portfolio](https://github.com/gireeshkumarreddy/cinematic-portofilo). This site uses its own original copy, styling, diagrams and assets; the reference project's code, footage and artwork are not included.

The framework page summarizes common PMBOK-aligned practices for education and does not claim a PMP credential, PMI endorsement or substitute for official PMI materials. The site uses static HTML, CSS and JavaScript so it can be edited directly in GitHub.

## Supply before final publication

- Real photo or logo
- Verified credentials and badge URLs
- Verified case-study data and source permissions
- LinkedIn, email and calendar URLs
- Executive profile PDF and vCard details
