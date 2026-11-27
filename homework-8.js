"use strict";

const form = document.querySelector("#regression-form");
const input = document.querySelector("#regression-data");
const results = document.querySelector("#regression-results");
const statusBox = document.querySelector("#regression-status");

function readPairs(text) {
  const lines = text.trim().split(/\r?\n/).filter(line => line.trim());

  if (lines.length < 2) {
    throw new Error("Enter at least two paired observations.");
  }

  return lines.map((line, i) => {
    const fields = line.split(",").map(field => field.trim());

    if (fields.length !== 2 || fields.some(field => field === "")) {
      throw new Error(`Observation ${i + 1}: enter two values, x,y.`);
    }

    const pair = fields.map(Number);

    if (!pair.every(Number.isFinite)) {
      throw new Error(`Observation ${i + 1}: both values must be finite numbers.`);
    }

    return pair;
  });
}

function addResult(label, value) {
  const row = results.insertRow();
  const heading = document.createElement("th");
  heading.scope = "row";
  heading.textContent = label;
  row.append(heading);
  row.insertCell().textContent = value;
}

function equation(output, intercept, slope, predictor) {
  const sign = slope < 0 ? "−" : "+";
  return `${output} = ${intercept.toFixed(4)} ${sign} ` +
         `${Math.abs(slope).toFixed(4)} · ${predictor}`;
}
function drawRegressionPlot(pairs, meanX, meanY, slopeYX, slopeXY) {
  const drawing = document.querySelector("#regression-drawing");
  const description = document.querySelector("#regression-svg-description");
  drawing.replaceChildren();

  const ns = "http://www.w3.org/2000/svg";

  function add(tag, attributes, parent = drawing, label = "") {
    const element = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) {
      element.setAttribute(key, value);
    }
    if (label) element.textContent = label;
    parent.append(element);
    return element;
  }

  // Aggiunge spazio ai bordi; funziona anche per una variabile costante.
  function range(column) {
    let min = pairs[0][column];
    let max = min;
    for (const pair of pairs) {
      min = Math.min(min, pair[column]);
      max = Math.max(max, pair[column]);
    }
    const pad = max > min ? (max - min) * 0.12 : 1;
    return [min - pad, max + pad];
  }

  const [xmin, xmax] = range(0);
  const [ymin, ymax] = range(1);
  const left = 74, right = 614, top = 18, bottom = 306;

  const px = x => left + (x - xmin) / (xmax - xmin) * (right - left);
  const py = y => bottom - (y - ymin) / (ymax - ymin) * (bottom - top);

  // Ritaglia le rette entro il riquadro, senza coprire le etichette.
  const defs = add("defs", {});
  const clip = add("clipPath", { id: "hw8-plot-clip" }, defs);
  add("rect", {
    x: left, y: top, width: right - left, height: bottom - top
  }, clip);

  add("rect", {
    x: left, y: top, width: right - left, height: bottom - top,
    fill: "none", stroke: "currentColor", opacity: 0.4
  });

  function label(x, y, text, anchor = "middle") {
    add("text", {
      x, y, "text-anchor": anchor, "font-size": 12, fill: "currentColor"
    }, drawing, text);
  }

  for (let i = 0; i <= 4; i++) {
    const x = xmin + (xmax - xmin) * i / 4;
    const y = ymin + (ymax - ymin) * i / 4;
    label(px(x), bottom + 20, String(Number(x.toPrecision(4))));
    label(left - 8, py(y) + 4, String(Number(y.toPrecision(4))), "end");
  }

  label((left + right) / 2, bottom + 43, "X");
  label(13, (top + bottom) / 2, "Y");

  const layer = add("g", { "clip-path": "url(#hw8-plot-clip)" });

  if (slopeYX !== null) {
    const predictY = x => meanY + slopeYX * (x - meanX);
    add("line", {
      x1: px(xmin), y1: py(predictY(xmin)),
      x2: px(xmax), y2: py(predictY(xmax)),
      stroke: "#2876bf", "stroke-width": 3
    }, layer);
  }

  if (slopeXY !== null) {
    const predictX = y => meanX + slopeXY * (y - meanY);
    add("line", {
      x1: px(predictX(ymin)), y1: py(ymin),
      x2: px(predictX(ymax)), y2: py(ymax),
      stroke: "#c46018", "stroke-width": 3, "stroke-dasharray": "8 5"
    }, layer);
  }

  for (const [x, y] of pairs) {
    const dot = add("circle", {
      cx: px(x), cy: py(y), r: 4.5, fill: "currentColor"
    }, layer);
    add("title", {}, dot, `(${x}, ${y})`);
  }

  const cx = px(meanX), cy = py(meanY);
  add("path", {
    d: `M ${cx} ${cy - 8} l 8 8 l -8 8 l -8 -8 Z`,
    fill: "none", stroke: "currentColor", "stroke-width": 2
  }, layer);

  description.textContent =
    `${pairs.length} observations. The diamond marks the point of means ` +
    `(${meanX.toFixed(3)}, ${meanY.toFixed(3)}). ` +
    `The fitted equations are given in the results table.`;
}
function runRegression() {
  results.replaceChildren();

  try {
    const pairs = readPairs(input.value);
    const n = pairs.length;
    const meanX = pairs.reduce((sum, [x]) => sum + x, 0) / n;
    const meanY = pairs.reduce((sum, [, y]) => sum + y, 0) / n;

    let sxx = 0;
    let syy = 0;
    let sxy = 0;

    for (const [x, y] of pairs) {
      const dx = x - meanX;
      const dy = y - meanY;
      sxx += dx * dx;
      syy += dy * dy;
      sxy += dx * dy;
    }

    // Una variabile costante non può fungere da predittore
    // per stimare una pendenza univoca.
    const variesX = pairs.some(([x]) => x !== pairs[0][0]);
    const variesY = pairs.some(([, y]) => y !== pairs[0][1]);

    addResult("Point of means", `(${meanX.toFixed(4)}, ${meanY.toFixed(4)})`);

    const slopeYX = variesX ? sxy / sxx : null;
    const slopeXY = variesY ? sxy / syy : null;

    addResult("Predict Y from X", variesX
      ? equation("ŷ", meanY - slopeYX * meanX, slopeYX, "x")
      : "No unique slope: X is constant.");

    addResult("Predict X from Y", variesY
      ? equation("x̂", meanX - slopeXY * meanY, slopeXY, "y")
      : "No unique slope: Y is constant.");

    if (variesX && variesY) {
      const r = sxy / (Math.sqrt(sxx) * Math.sqrt(syy));
      const product = slopeYX * slopeXY;

      addResult("Pearson r", r.toFixed(6));
      addResult("Product of slopes", product.toFixed(6));
      addResult("r²", (r * r).toFixed(6));
      addResult("Geometric mean of slopes (by product)", Math.sqrt(product).toFixed(6));
      addResult("Signed square root of product",
        (Math.sign(sxy) * Math.sqrt(product)).toFixed(6));
    } else {
      addResult("Pearson r", "Undefined: both variables must have positive variance.");
    }
    drawRegressionPlot(pairs, meanX, meanY, slopeYX, slopeXY);

    statusBox.textContent = `Completed using ${n} paired observations.`;
  } catch (error) {
    statusBox.textContent = error.message;
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  runRegression();
});

input.addEventListener("input", () => {
  document.querySelector("#regression-drawing").replaceChildren();
  document.querySelector("#regression-svg-description").textContent = "";
  results.replaceChildren();
  statusBox.textContent = "Dataset changed. Fit the lines again.";
});

runRegression();
