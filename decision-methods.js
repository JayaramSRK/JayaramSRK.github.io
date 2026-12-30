const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });

export function scoreInitiatives(initiatives, weights) {
  const weightTotal = weights.fit + weights.value + weights.readiness;
  if (Math.abs(weightTotal - 100) > 1e-9) throw new RangeError("Scoring weights must total 100%.");
  for (const weight of Object.values(weights)) {
    if (!Number.isFinite(weight) || weight < 0 || weight > 100) throw new RangeError("Each scoring weight must be between 0 and 100%.");
  }
  return initiatives.map((initiative) => {
    for (const score of [initiative.fit, initiative.value, initiative.readiness]) {
      if (!Number.isFinite(score) || score < 1 || score > 5) throw new RangeError("Each score must be between 1 and 5.");
    }
    return {
      name: initiative.name,
      score: (initiative.fit * weights.fit + initiative.value * weights.value + initiative.readiness * weights.readiness) / 100
    };
  }).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

export function discountedNetValue(initialCost, annualBenefit, years, rate) {
  if (![initialCost, annualBenefit, years, rate].every(Number.isFinite) || initialCost < 0 || annualBenefit < 0 || !Number.isInteger(years) || years < 1 || rate < 0) {
    throw new RangeError("Provide non-negative cost, benefit, and rate with a whole-number period of at least one year.");
  }
  let value = -initialCost;
  for (let year = 1; year <= years; year += 1) value += annualBenefit / (1 + rate) ** year;
  return value;
}

export function triangularSample(minimum, mode, maximum, random) {
  if (![minimum, mode, maximum].every(Number.isFinite) || minimum < 0 || minimum > mode || mode > maximum) {
    throw new RangeError("Triangular inputs must satisfy 0 ≤ low ≤ most likely ≤ high.");
  }
  if (typeof random !== "function") throw new TypeError("A random-number generator is required.");
  if (minimum === maximum) return minimum;
  const split = (mode - minimum) / (maximum - minimum);
  const draw = random();
  if (!Number.isFinite(draw) || draw < 0 || draw >= 1) throw new RangeError("Random draws must be in [0, 1).");
  if (draw < split) return minimum + Math.sqrt(draw * (maximum - minimum) * (mode - minimum));
  return maximum - Math.sqrt((1 - draw) * (maximum - minimum) * (maximum - mode));
}

export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function simulateNetValue({ cost, benefit, years, rate, runs = 10000, seed = 0xC0FFEE }) {
  if (!Number.isInteger(runs) || runs < 1000 || runs > 50000) throw new RangeError("Simulation runs must be from 1,000 to 50,000.");
  const random = createSeededRandom(seed);
  const values = Array.from({ length: runs }, () => {
    const sampledCost = triangularSample(cost.low, cost.mode, cost.high, random);
    const sampledBenefit = triangularSample(benefit.low, benefit.mode, benefit.high, random);
    return discountedNetValue(sampledCost, sampledBenefit, years, rate);
  }).sort((a, b) => a - b);
  const percentile = (fraction) => values[Math.floor((values.length - 1) * fraction)];
  return {
    p10: percentile(0.1),
    median: percentile(0.5),
    p90: percentile(0.9),
    positiveProbability: values.filter((value) => value > 0).length / values.length,
    runs
  };
}

export function optimizePortfolio(items, budget) {
  if (!Number.isFinite(budget) || budget < 0) throw new RangeError("Budget must be non-negative.");
  if (items.length > 20) throw new RangeError("Exact search is limited to 20 items.");
  for (const item of items) {
    if (!item.name || !Number.isFinite(item.cost) || !Number.isFinite(item.value) || item.cost < 0 || item.value < 0) {
      throw new RangeError("Each workstream needs a name and non-negative cost and value.");
    }
  }
  let best = { items: [], totalCost: 0, totalValue: 0 };
  const combinations = 2 ** items.length;
  for (let mask = 0; mask < combinations; mask += 1) {
    const selected = [];
    let totalCost = 0;
    let totalValue = 0;
    items.forEach((item, index) => {
      if (mask & (1 << index)) {
        selected.push(item.name);
        totalCost += item.cost;
        totalValue += item.value;
      }
    });
    if (totalCost <= budget + 1e-9 && (totalValue > best.totalValue + 1e-9 || (Math.abs(totalValue - best.totalValue) <= 1e-9 && totalCost < best.totalCost))) {
      best = { items: selected, totalCost, totalValue };
    }
  }
  return best;
}

export function paretoAnalysis(items, threshold = 0.8) {
  if (!Array.isArray(items) || items.length === 0 || !Number.isFinite(threshold) || threshold <= 0 || threshold > 1) {
    throw new RangeError("Provide categories and a threshold greater than 0 and no greater than 1.");
  }
  for (const item of items) {
    if (!item.name || !Number.isFinite(item.value) || item.value < 0) {
      throw new RangeError("Each category needs a name and a non-negative value.");
    }
  }
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (total <= 0) throw new RangeError("The total category value must be greater than zero.");
  let cumulative = 0;
  return [...items].sort((a, b) => b.value - a.value || a.name.localeCompare(b.name)).map((item) => {
    const previousCumulative = cumulative;
    const share = item.value / total;
    cumulative += share;
    return {
      ...item,
      share,
      cumulative: Math.min(cumulative, 1),
      inVitalFew: previousCumulative < threshold
    };
  });
}

export function calculateCriticalPath(tasks) {
  if (!Array.isArray(tasks) || tasks.length === 0 || tasks.length > 100) {
    throw new RangeError("Provide between 1 and 100 tasks.");
  }
  const byId = new Map();
  for (const task of tasks) {
    if (!task.id || !task.name || byId.has(task.id) || !Number.isFinite(task.duration) || task.duration < 0 || !Array.isArray(task.predecessors)) {
      throw new RangeError("Each task needs a unique ID, name, non-negative duration, and predecessor list.");
    }
    if (new Set(task.predecessors).size !== task.predecessors.length || task.predecessors.includes(task.id)) {
      throw new RangeError("Predecessors must be unique and cannot include the task itself.");
    }
    byId.set(task.id, task);
  }

  const successors = new Map(tasks.map((task) => [task.id, []]));
  const indegree = new Map(tasks.map((task) => [task.id, 0]));
  for (const task of tasks) {
    for (const predecessor of task.predecessors) {
      if (!byId.has(predecessor)) throw new RangeError(`Task ${task.id} references unknown predecessor ${predecessor}.`);
      successors.get(predecessor).push(task.id);
      indegree.set(task.id, indegree.get(task.id) + 1);
    }
  }

  const queue = tasks.filter((task) => indegree.get(task.id) === 0).map((task) => task.id);
  const order = [];
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const id = queue[cursor];
    order.push(id);
    for (const successor of successors.get(id)) {
      indegree.set(successor, indegree.get(successor) - 1);
      if (indegree.get(successor) === 0) queue.push(successor);
    }
  }
  if (order.length !== tasks.length) throw new RangeError("The dependency graph contains a cycle.");

  const schedule = new Map();
  for (const id of order) {
    const task = byId.get(id);
    const earliestStart = task.predecessors.reduce((start, predecessor) => Math.max(start, schedule.get(predecessor).earliestFinish), 0);
    schedule.set(id, { ...task, earliestStart, earliestFinish: earliestStart + task.duration });
  }
  const projectDuration = Math.max(...[...schedule.values()].map((task) => task.earliestFinish));
  for (const id of [...order].reverse()) {
    const task = schedule.get(id);
    const nextTasks = successors.get(id);
    const latestFinish = nextTasks.length
      ? Math.min(...nextTasks.map((successor) => schedule.get(successor).latestStart))
      : projectDuration;
    const latestStart = latestFinish - task.duration;
    task.latestFinish = latestFinish;
    task.latestStart = latestStart;
    task.slack = latestStart - task.earliestStart;
    task.critical = Math.abs(task.slack) < 1e-9;
  }
  return { projectDuration, tasks: order.map((id) => schedule.get(id)) };
}

function numberFrom(id, minimum, maximum = Number.POSITIVE_INFINITY, integer = false) {
  const input = document.getElementById(id);
  const value = input.valueAsNumber;
  if (!Number.isFinite(value) || value < minimum || value > maximum || (integer && !Number.isInteger(value))) return null;
  return value;
}

function message(id, text, isError = false) {
  const element = document.getElementById(id);
  element.textContent = text;
  element.dataset.error = String(isError);
}

function formatMillions(value) {
  return `${money.format(value)}M`;
}

function updatePriorities() {
  const weights = {
    fit: numberFrom("weight-fit", 0, 100),
    value: numberFrom("weight-value", 0, 100),
    readiness: numberFrom("weight-readiness", 0, 100)
  };
  const rows = [...document.querySelectorAll("[data-priority]")].map((row) => {
    const scores = [...row.querySelectorAll("input")].map((input) => input.valueAsNumber);
    return { name: row.dataset.priority, fit: scores[0], value: scores[1], readiness: scores[2] };
  });
  const results = document.getElementById("priority-results");
  results.replaceChildren();
  try {
    const ranked = scoreInitiatives(rows, weights);
    for (const [index, initiative] of ranked.entries()) {
      const item = document.createElement("li");
      const head = document.createElement("div");
      head.className = "decision-result-head";
      const name = document.createElement("strong");
      name.textContent = `${index + 1}. ${initiative.name}`;
      const score = document.createElement("span");
      score.textContent = `${initiative.score.toFixed(2)} / 5`;
      const bar = document.createElement("div");
      bar.className = "decision-bar";
      const fill = document.createElement("i");
      fill.style.width = `${initiative.score / 5 * 100}%`;
      bar.append(fill);
      head.append(name, score);
      item.append(head, bar);
      results.append(item);
    }
    message("priority-message", "Weights total 100%. Change the inputs to test a different ranking.");
  } catch (error) {
    message("priority-message", error.message, true);
  }
}

function updateScenario() {
  const cost = numberFrom("case-cost", 0);
  const benefit = numberFrom("case-benefit", 0);
  const ratePercent = numberFrom("case-rate", 0, 100);
  const years = numberFrom("case-years", 1, 20, true);
  if ([cost, benefit, ratePercent, years].some((value) => value === null)) {
    message("scenario-message", "Enter valid non-negative cost/benefit, a 0–100% rate, and 1–20 whole years.", true);
    return;
  }
  const scenarios = [["Downside · 70% of benefit", 0.7], ["Base · stated benefit", 1], ["Upside · 125% of benefit", 1.25]];
  const output = document.getElementById("scenario-results");
  output.replaceChildren();
  for (const [label, multiplier] of scenarios) {
    const row = document.createElement("div");
    row.className = "decision-scenario";
    const name = document.createElement("span");
    name.textContent = label;
    const result = document.createElement("strong");
    result.textContent = formatMillions(discountedNetValue(cost, benefit * multiplier, years, ratePercent / 100));
    row.append(name, result);
    output.append(row);
  }
  let annuityFactor = 0;
  for (let year = 1; year <= years; year += 1) annuityFactor += 1 / (1 + ratePercent / 100) ** year;
  document.getElementById("break-even-result").textContent = `Break-even annual benefit: ${formatMillions(cost / annuityFactor)} · NPV assumes level annual net benefit at year-end.`;
  message("scenario-message", "Scenario multipliers are illustrative assumptions, not probability-weighted forecasts.");
}

function updateSimulation() {
  const benefit = {
    low: numberFrom("mc-benefit-low", 0),
    mode: numberFrom("mc-benefit-mode", 0),
    high: numberFrom("mc-benefit-high", 0)
  };
  const cost = {
    low: numberFrom("mc-cost-low", 0),
    mode: numberFrom("mc-cost-mode", 0),
    high: numberFrom("mc-cost-high", 0)
  };
  const ratePercent = numberFrom("mc-rate", 0, 100);
  const years = numberFrom("mc-years", 1, 20, true);
  if ([...Object.values(benefit), ...Object.values(cost), ratePercent, years].some((value) => value === null)) {
    message("simulation-message", "Enter non-negative low/mode/high values, a 0–100% rate, and 1–20 whole years.", true);
    return;
  }
  if (benefit.low > benefit.mode || benefit.mode > benefit.high || cost.low > cost.mode || cost.mode > cost.high) {
    message("simulation-message", "Each triangular input must follow low ≤ most likely ≤ high.", true);
    return;
  }
  const result = simulateNetValue({ cost, benefit, years, rate: ratePercent / 100 });
  document.getElementById("simulation-results").textContent = `NPV ($M) · P10 ${formatMillions(result.p10)} · median ${formatMillions(result.median)} · P90 ${formatMillions(result.p90)} · positive in ${(result.positiveProbability * 100).toFixed(1)}% of runs. ${result.runs.toLocaleString()} reproducible runs; triangular distributions are assumptions, not calibrated evidence.`;
  message("simulation-message", "Simulation complete. Edit the assumptions and run again.");
}

function updateOptimization() {
  const budget = numberFrom("portfolio-budget", 0);
  const items = [...document.querySelectorAll("[data-investment]")].map((row) => {
    const [costInput, valueInput] = row.querySelectorAll("input");
    return { name: row.dataset.investment, cost: costInput.valueAsNumber, value: valueInput.valueAsNumber };
  });
  if (budget === null || items.some((item) => !Number.isFinite(item.cost) || !Number.isFinite(item.value) || item.cost < 0 || item.value < 0)) {
    message("optimization-message", "Enter a non-negative budget, cost, and value for every workstream.", true);
    return;
  }
  const result = optimizePortfolio(items, budget);
  const chosen = result.items.length ? result.items.join(", ") : "No workstream fits the budget.";
  document.getElementById("optimization-results").textContent = `Selected: ${chosen} · total cost ${formatMillions(result.totalCost)} · illustrative value ${formatMillions(result.totalValue)}. The model assumes additive values and no dependencies or risk constraints.`;
  message("optimization-message", "Exact result for this small synthetic set; dependencies and mandatory constraints are not modeled.");
}

function updatePareto() {
  const items = [...document.querySelectorAll("[data-pareto]")].map((row) => ({
    name: row.dataset.pareto,
    value: row.querySelector("input").valueAsNumber
  }));
  const results = document.getElementById("pareto-results");
  results.replaceChildren();
  try {
    for (const item of paretoAnalysis(items)) {
      const entry = document.createElement("li");
      const head = document.createElement("div");
      head.className = "decision-result-head";
      const label = document.createElement("strong");
      label.textContent = item.name;
      const detail = document.createElement("span");
      detail.textContent = `${item.value} · ${(item.share * 100).toFixed(1)}% · cumulative ${(item.cumulative * 100).toFixed(1)}%${item.inVitalFew ? " · vital-few set" : ""}`;
      const bar = document.createElement("div");
      bar.className = "decision-bar";
      const fill = document.createElement("i");
      fill.style.width = `${item.cumulative * 100}%`;
      bar.append(fill);
      head.append(label, detail);
      entry.append(head, bar);
      results.append(entry);
    }
    message("pareto-message", "The 80% threshold is a prioritization aid; validate category quality, severity, and causes.");
  } catch (error) {
    message("pareto-message", error.message, true);
  }
}

function updateCriticalPath() {
  const tasks = [...document.querySelectorAll("[data-task]")].map((row) => ({
    id: row.dataset.task,
    name: row.dataset.taskName,
    duration: row.querySelector("[data-task-duration]").valueAsNumber,
    predecessors: row.querySelector("[data-task-predecessors]").value.split(",").map((id) => id.trim()).filter(Boolean)
  }));
  const output = document.getElementById("critical-path-results");
  output.replaceChildren();
  try {
    const result = calculateCriticalPath(tasks);
    const table = document.createElement("table");
    table.className = "decision-table";
    const head = document.createElement("thead");
    const headerRow = document.createElement("tr");
    for (const heading of ["Task", "Predecessors", "ES", "EF", "LS", "LF", "Float"]) {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = heading;
      headerRow.append(cell);
    }
    head.append(headerRow);
    const body = document.createElement("tbody");
    const display = (value) => Number.isInteger(value) ? String(value) : value.toFixed(1);
    for (const task of result.tasks) {
      const row = document.createElement("tr");
      if (task.critical) row.className = "critical-row";
      const values = [
        `${task.id} · ${task.name}${task.critical ? " · critical" : ""}`,
        task.predecessors.join(", ") || "—",
        display(task.earliestStart),
        display(task.earliestFinish),
        display(task.latestStart),
        display(task.latestFinish),
        display(task.slack)
      ];
      for (const value of values) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      body.append(row);
    }
    table.append(head, body);
    output.append(table);
    const criticalTasks = result.tasks.filter((task) => task.critical).map((task) => task.id);
    message("critical-path-message", `Modeled duration: ${result.projectDuration} weeks · zero-float tasks: ${criticalTasks.join(", ")}.`);
  } catch (error) {
    message("critical-path-message", error.message, true);
  }
}

function installDecisionTabs() {
  const grid = document.querySelector(".decision-grid");
  if (!grid) return;
  const panels = [...grid.children].filter((child) => child.classList.contains("decision-card"));
  if (panels.length < 2) return;

  const styles = document.createElement("style");
  styles.textContent = `
    .decision-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 18px;padding:8px;border:1px solid var(--line);border-radius:14px;background:var(--panel)}
    .decision-tabs [role=tab]{min-height:58px;padding:10px 14px;border:1px solid transparent;border-radius:9px;background:transparent;color:var(--muted);font:600 .84rem var(--sans);text-align:left;cursor:pointer;transition:background .18s ease,border-color .18s ease,color .18s ease,transform .18s ease}
    .decision-tabs [role=tab]:hover{background:rgba(232,236,244,.05);color:var(--platinum);transform:translateY(-1px)}
    .decision-tabs [aria-selected=true]{border-color:var(--gold);background:linear-gradient(135deg,rgba(201,162,75,.2),rgba(61,224,255,.08));color:var(--platinum);box-shadow:0 8px 24px rgba(0,0,0,.2)}
    .decision-tabs [role=tab]:focus-visible{outline:2px solid var(--cyan);outline-offset:3px}
    .decision-card[hidden]{display:none}
    .decision-table .critical-row{background:rgba(201,162,75,.08)}
    .decision-table .critical-row td:first-child{color:var(--gold)}
    @media(max-width:760px){.decision-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:430px){.decision-tabs{grid-template-columns:1fr}}
  `;
  document.head.append(styles);

  const tabList = document.createElement("div");
  tabList.className = "decision-tabs";
  tabList.setAttribute("role", "tablist");
  tabList.setAttribute("aria-label", "Decision method demos");
  const tabs = panels.map((panel, index) => {
    const title = panel.querySelector("h2").textContent.trim();
    const tab = document.createElement("button");
    tab.type = "button";
    tab.id = `decision-tab-${index + 1}`;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", `decision-panel-${index + 1}`);
    tab.setAttribute("aria-selected", String(index === 0));
    tab.tabIndex = index === 0 ? 0 : -1;
    tab.textContent = `${String(index + 1).padStart(2, "0")}  ${title}`;
    panel.id = `decision-panel-${index + 1}`;
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
    panel.hidden = index !== 0;
    tabList.append(tab);
    return tab;
  });

  const activate = (index, moveFocus = false) => {
    tabs.forEach((tab, tabIndex) => {
      const selected = tabIndex === index;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[tabIndex].hidden = !selected;
    });
    if (moveFocus) tabs[index].focus();
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activate(index));
    tab.addEventListener("keydown", (event) => {
      let nextIndex;
      if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
      if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
      if (event.key === "Home") nextIndex = 0;
      if (event.key === "End") nextIndex = tabs.length - 1;
      if (nextIndex !== undefined) {
        event.preventDefault();
        activate(nextIndex, true);
      }
    });
  });
  grid.before(tabList);
}

if (typeof document !== "undefined") {
  installDecisionTabs();
  document.querySelectorAll("[data-priority] input, #weight-fit, #weight-value, #weight-readiness").forEach((input) => input.addEventListener("input", updatePriorities));
  document.querySelectorAll("#case-cost, #case-benefit, #case-rate, #case-years").forEach((input) => input.addEventListener("input", updateScenario));
  document.getElementById("simulate-button").addEventListener("click", updateSimulation);
  document.querySelectorAll("#portfolio-budget, [data-investment] input").forEach((input) => input.addEventListener("input", updateOptimization));
  document.querySelectorAll("[data-pareto] input").forEach((input) => input.addEventListener("input", updatePareto));
  document.querySelectorAll("[data-task-duration], [data-task-predecessors]").forEach((input) => input.addEventListener("input", updateCriticalPath));
  updatePriorities();
  updateScenario();
  updateSimulation();
  updateOptimization();
  updatePareto();
  updateCriticalPath();
}
