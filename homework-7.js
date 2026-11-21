"use strict";

const convergenceForm = document.querySelector("#convergence-form");
const convergenceModel = document.querySelector("#convergence-model");
const convergenceStatus = document.querySelector("#convergence-status");
const llnBody = document.querySelector("#convergence-lln");
const cltBody = document.querySelector("#convergence-clt");

const checkpoints = [10, 50, 100, 500, 1000];
const trajectoryCount = 2000;
const tolerance = 0.1;
const cdfThresholds = [-1, 0, 1];

const models = {
  rademacher: {
    name: "Rademacher",
    mean: 0,
    variance: 1,
    draw: () => Math.random() < 0.5 ? -1 : 1
  },
  bernoulli: {
    name: "Bernoulli (p = 0.3)",
    mean: 0.3,
    variance: 0.3 * (1 - 0.3),
    draw: () => Math.random() < 0.3 ? 1 : 0
  }
};

function simulateConvergence(model) {
  const results = checkpoints.map(n => ({
    n,
    outsideTolerance: 0,
    squaredErrors: 0,
    pathMeans: [],
    cdfCounts: cdfThresholds.map(() => 0)
  }));

  for (let path = 0; path < trajectoryCount; path++) {
    let sum = 0;
    let previousN = 0;

    for (const result of results) {
      // Estende la stessa traiettoria fino al checkpoint successivo.
      for (let i = previousN; i < result.n; i++) {
        sum += model.draw();
      }
      previousN = result.n;

      const sampleMean = sum / result.n;
      const error = sampleMean - model.mean;

      if (path < 3) {
        result.pathMeans.push(sampleMean);
      }

      // La tolleranza aggiuntiva evita di contare come esterni
      // i valori sul bordo per il solo arrotondamento numerico.
      if (Math.abs(error) > tolerance + 1e-12) {
        result.outsideTolerance++;
      }

      result.squaredErrors += error ** 2;

      const z = Math.sqrt(result.n / model.variance) * error;

      for (const [index, threshold] of cdfThresholds.entries()) {
        if (z <= threshold + 1e-12) {
          result.cdfCounts[index]++;
        }
      }
    }
  }

  return results;
}

function appendConvergenceRow(body, values) {
  const row = document.createElement("tr");

  for (const [index, value] of values.entries()) {
    const cell = document.createElement(index === 0 ? "th" : "td");

    if (index === 0) {
      cell.scope = "row";
    }

    cell.textContent = String(value);
    row.append(cell);
  }

  body.append(row);
}

function runConvergence() {
  const model = models[convergenceModel.value];
  const results = simulateConvergence(model);

  llnBody.replaceChildren();
  cltBody.replaceChildren();

  for (const result of results) {
    const observedMse = result.squaredErrors / trajectoryCount;
    const theoreticalMse = model.variance / result.n;
    const outsideRate = 100 * result.outsideTolerance / trajectoryCount;

    appendConvergenceRow(llnBody, [
      result.n,
      ...result.pathMeans.map(value => value.toFixed(4)),
      `${outsideRate.toFixed(2)}%`,
      observedMse.toFixed(6),
      theoreticalMse.toFixed(6)
    ]);

    appendConvergenceRow(cltBody, [
      result.n,
      ...result.cdfCounts.map(count =>
        (count / trajectoryCount).toFixed(4)
      )
    ]);
  }

  convergenceStatus.textContent =
    `Completed: ${model.name}, ${trajectoryCount.toLocaleString("en-US")} paths. ` +
    `Theoretical mean μ = ${model.mean}; variance σ² = ${model.variance}.`;
}

convergenceForm.addEventListener("submit", event => {
  event.preventDefault();
  runConvergence();
});

convergenceModel.addEventListener("change", () => {
  llnBody.replaceChildren();
  cltBody.replaceChildren();
  convergenceStatus.textContent =
    "Model changed. Run the simulation again.";
});

runConvergence();
