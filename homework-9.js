"use strict";

const byId = id => document.getElementById(id);
const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const format = value => Number.isFinite(value) ? String(+value.toPrecision(5)) : "Undefined";
const blue = "#205985";
const orange = "#a44723";

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function table(parent, caption, headings, rows) {
  const wrapper = element("div");
  wrapper.className = "table-scroll";
  const grid = element("table");
  grid.className = "results-table";
  grid.createCaption().textContent = caption;
  const header = grid.createTHead().insertRow();
  for (const heading of headings) {
    const cell = element("th", heading);
    cell.scope = "col";
    header.append(cell);
  }
  const body = grid.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const cell of row) tr.insertCell().textContent = cell;
  }
  wrapper.append(grid);
  parent.append(wrapper);
}

// Draw each empirical step at its actual sample time. Resize in CSS pixels
// and scale the backing bitmap for high-density screens.
const draws = new WeakMap();
const observer = new ResizeObserver(entries => {
  for (const {target} of entries) draws.get(target)?.();
});

function clearOutput(parent) {
  for (const canvas of parent.querySelectorAll("canvas")) observer.unobserve(canvas);
  parent.replaceChildren();
}

function plot(parent, caption, bounds, lines, points = []) {
  const figure = element("figure");
  const canvas = element("canvas");
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", caption);
  figure.append(canvas, element("figcaption", caption));
  parent.append(figure);
  const [xmin, xmax, ymin, ymax] = bounds;
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    const left = 56, right = w - 24, top = 14, bottom = h - 32;
    const X = x => left + (x - xmin) / (xmax - xmin) * (right - left);
    const Y = y => bottom - (y - ymin) / (ymax - ymin) * (bottom - top);
    ctx.font = "12px system-ui";
    ctx.fillStyle = "#192d36";
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      const x = xmin + (xmax - xmin) * t, y = ymin + (ymax - ymin) * t;
      ctx.strokeStyle = "#d1d6d3";
      ctx.beginPath();
      ctx.moveTo(left, Y(y)); ctx.lineTo(right, Y(y)); ctx.stroke();
      ctx.textAlign = "right";
      ctx.fillText(String(+y.toPrecision(3)), left - 6, Y(y) + 4);
      ctx.textAlign = "center";
      ctx.fillText(String(+x.toPrecision(3)), X(x), bottom + 21);
    }
    for (const {coords, color, dashed} of lines) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.setLineDash(dashed ? [7, 5] : []);
      ctx.beginPath();
      coords.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)));
      ctx.stroke();
    }
    ctx.fillStyle = "#192d36";
    for (const [x, y] of points) {
      ctx.beginPath(); ctx.arc(X(x), Y(y), 4, 0, 2 * Math.PI); ctx.fill();
    }
  }
  draws.set(canvas, draw);
  observer.observe(canvas);
}

function curve(lo, hi, fn) {
  return Array.from({length: 201}, (_, i) => {
    const x = lo + (hi - lo) * i / 200;
    return [x, fn(x)];
  });
}

function gammaCDF(t, rate, k) {
  const z = rate * t;
  if (k === 1) return -Math.expm1(-z);
  let term = 1, sum = 1;
  for (let j = 1; j < k; j++) {
    term *= z / j;
    sum += term;
  }
  return Math.max(0, 1 - Math.exp(-z) * sum);
}

function compareTimes(parent, values, rate, k, label) {
  values.sort((a, b) => a - b);
  const expected = k / rate;
  const maxTime = expected + 4 * Math.sqrt(k) / rate;
  const steps = [[0, 0]];
  let count = 0;
  for (const t of values) {
    if (t > maxTime) break;
    steps.push([t, count / values.length], [t, ++count / values.length]);
  }
  steps.push([maxTime, count / values.length]);
  parent.append(element("h3", label));
  plot(parent, "Time in minutes (horizontal) and cumulative probability (vertical). Solid blue steps show the sample. The dashed orange curve shows theory.",
    [0, maxTime, 0, 1], [
      {coords: steps, color: blue},
      {coords: curve(0, maxTime, t => gammaCDF(t, rate, k)), color: orange, dashed: true}
    ]);
  const rows = [0.5, 1, 2].map(factor => {
    const t = expected * factor;
    const fraction = values.filter(v => v <= t).length / values.length;
    return ["P(time ≤ " + format(t) + " min)", format(fraction), format(gammaCDF(t, rate, k))];
  });
  rows.push(["Mean (minutes)", format(mean(values)), format(expected)]);
  table(parent, label + " · numerical comparison", ["Quantity", "Empirical", "Theoretical"], rows);
}

function simulate() {
  const rate = byId("rate").valueAsNumber, k = byId("order").valueAsNumber;
  const n = byId("runs").valueAsNumber;
  let seed = byId("seed").valueAsNumber;
  const gaps = [], arrivals = [];
  for (let path = 0; path < n; path++) {
    let time = 0, gap = 0;
    for (let j = 0; j < k; j++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const u = (seed + 0.5) / 2 ** 32;
      gap = -Math.log1p(-u) / rate;
      time += gap;
    }
    gaps.push(gap);
    arrivals.push(time);
  }
  const out = byId("distributions");
  clearOutput(out);
  compareTimes(out, gaps, rate, 1, "Interarrival W" + k + " · exponential");
  compareTimes(out, arrivals, rate, k, "Arrival T" + k + " · Gamma");
  byId("simulation-status").textContent = n.toLocaleString("en-US") + " paths · λ = " + rate + " per minute · k = " + k + " · seed " + byId("seed").value;
}

function parsePairs(text) {
  return text.trim().split(/\r?\n/).map((line, i) => {
    const fields = line.split(",").map(s => s.trim());
    if (fields.length !== 2 || fields.some(s => !s || !Number.isFinite(Number(s)) || Math.abs(Number(s)) > 1e100)) {
      throw Error("Line " + (i + 1) + " needs two finite numbers, separated by a comma (magnitude ≤ 10¹⁰⁰).");
    }
    return fields.map(Number);
  });
}

function fitModels() {
  const out = byId("models"), status = byId("fit-status");
  clearOutput(out);
  try {
    const reverse = byId("direction").value === "x";
    const pairs = parsePairs(byId("pairs").value);
    const x = pairs.map(p => p[reverse ? 1 : 0]), y = pairs.map(p => p[reverse ? 0 : 1]);
    const distinct = new Set(x).size;
    if (distinct < 2) throw Error("Use at least two distinct predictor values to fit a line.");
    const lo = x.reduce((a,b) => Math.min(a,b)), hi = x.reduce((a,b) => Math.max(a,b));
    // Fit in a scaled basis. Orthogonalizing z² against 1 and z isolates
    // the improvement from adding curvature.
    const mid = lo + (hi - lo) / 2, scale = (hi - lo) / 2;
    const z = x.map(v => (v - mid) / scale), mz = mean(z), my = y.every(v => v === y[0]) ? y[0] : mean(y);
    const centered = z.map(v => v - mz), target = y.map(v => v - my);
    const zz = dot(centered, centered), total = dot(target, target);
    const slope = dot(centered, target) / zz;
    const sq = z.map(v => v * v), msq = mean(sq);
    const projection = dot(centered, sq) / zz;
    const residualSq = v => v*v - msq - projection*(v - mz);
    const q = z.map(residualSq), qq = dot(q,q);
    if (distinct >= 3 && qq <= 1e-27 * pairs.length) throw Error("Predictor values are too tightly clustered for a reliable quadratic fit.");
    const c = distinct >= 3 ? dot(q, target) / qq : 0;
    const line = v => my + slope * (v - mz);
    const quad = v => line(v) + c * residualSq(v);
    function stats(fn) {
      const fitted = z.map(fn), errors = fitted.map((v,i) => y[i] - v);
      const sse = dot(errors, errors);
      const deviations = fitted.map(v => v - my);
      function squaredCorrelation() {
        const explained = dot(deviations, deviations);
        if (!total || explained <= 1e-28 * total) return NaN;
        return (dot(target, deviations) / Math.sqrt(total) / Math.sqrt(explained)) ** 2;
      }
      return [format(sse), format(total ? 1 - sse / total : NaN), format(squaredCorrelation())];
    }
    const predictor = reverse ? "y" : "x", response = reverse ? "x" : "y";
    const r2 = total ? (dot(centered,target) / Math.sqrt(zz) / Math.sqrt(total)) ** 2 : NaN;
    status.textContent = pairs.length + " observations · Pearson r(" + predictor + ", " + response + ")² = " + format(r2)
      + (distinct === 2 ? ". Only two predictor values: both fits coincide; quadratic coefficients are not unique." : ".");
    table(out, "In-sample least squares", ["Fit", "SSE", "R²", "Corr(observed, fitted)²"],
      [["Line", ...stats(line)], ["Parabola", ...stats(quad)]]);
    if (distinct >= 3) {
      const b = slope - c * projection;
      const a = my - b * mz - c * msq;
      out.append(element("p", "With z = (" + predictor + " − (" + format(mid) + ")) / " + format(scale)
        + ", the fitted quadratic predicts " + response + " as (" + format(a) + ") + (" + format(b) + ")z + (" + format(c) + ")z²."));
    }
    const linearCurve = curve(lo, hi, v => line((v-mid)/scale));
    const quadraticCurve = curve(lo, hi, v => quad((v-mid)/scale));
    const points = x.map((v,i) => [v,y[i]]);
    let ymin = Infinity, ymax = -Infinity;
    for (const series of [points, linearCurve, quadraticCurve]) {
      for (const [,v] of series) { ymin = Math.min(ymin,v); ymax = Math.max(ymax,v); }
    }
    const pad = (ymax - ymin) * .08 || Math.max(1, Math.abs(ymin)*.05);
    plot(out, "Predicting " + response + " (vertical) from " + predictor + " (horizontal). Dots are observations, solid blue is the line and dashed orange is the parabola.",
      [lo, hi, ymin-pad, ymax+pad], [{coords: linearCurve, color: blue}, {coords: quadraticCurve, color: orange, dashed: true}], points);
  } catch (error) {
    status.textContent = error.message;
  }
}

const original = byId("pairs").defaultValue;
byId("simulation").addEventListener("submit", e => { e.preventDefault(); simulate(); });
byId("fit").addEventListener("submit", e => { e.preventDefault(); fitModels(); });
byId("direction").addEventListener("change", fitModels);
byId("pairs").addEventListener("input", () => {
  clearOutput(byId("models"));
  byId("fit-status").textContent = "Data changed. Select Fit models to update.";
});
for (const [id, data] of [["original", original], ["symmetric", "-2,4\n-1,1\n0,0\n1,1\n2,4"]]) {
  byId(id).addEventListener("click", () => {
    byId("pairs").value = data;
    byId("direction").value = "y";
    fitModels();
  });
}
simulate();
fitModels();
