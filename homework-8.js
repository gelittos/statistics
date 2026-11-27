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
  results.replaceChildren();
  statusBox.textContent = "Dataset changed. Fit the lines again.";
});

runRegression();
