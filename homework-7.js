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

const bayesAlertForm = document.querySelector("#bayes-alert-form");
const bayesAlertBody = document.querySelector("#bayes-alert-body");
const bayesAlertResult = document.querySelector("#bayes-alert-result");

const bayesBetaForm = document.querySelector("#bayes-beta-form");
const bayesBetaBody = document.querySelector("#bayes-beta-body");
const bayesBetaResult = document.querySelector("#bayes-beta-result");

function formatBayesPercent(value) {
  return `${(100 * value).toFixed(2)}%`;
}

function readBayesRate(id) {
  return document.querySelector(id).valueAsNumber / 100;
}

function calculateBayesAlert() {
  const prevalence = readBayesRate("#bayes-prevalence");
  const detection = readBayesRate("#bayes-detection");
  const falsePositive = readBayesRate("#bayes-false-positive");

  const trueAlert = detection * prevalence;
  const falseAlert = falsePositive * (1 - prevalence);
  const alertProbability = trueAlert + falseAlert;

  const population = 10000;
  const expected = probability => (population * probability).toFixed(2);

  bayesAlertBody.replaceChildren();

  appendConvergenceRow(bayesAlertBody, [
    "Malicious", expected(prevalence), expected(trueAlert)
  ]);
  appendConvergenceRow(bayesAlertBody, [
    "Legitimate", expected(1 - prevalence), expected(falseAlert)
  ]);
  appendConvergenceRow(bayesAlertBody, [
    "Total", population, expected(alertProbability)
  ]);

  if (alertProbability === 0) {
    bayesAlertResult.textContent =
      "P(M | A) is undefined: the model predicts no alerts.";
    return;
  }

  bayesAlertResult.textContent =
    `P(A) = ${formatBayesPercent(alertProbability)}. ` +
    `P(M | A) = ${formatBayesPercent(trueAlert / alertProbability)}.`;
}

function calculateBayesBeta() {
  const n = document.querySelector("#bayes-trials").valueAsNumber;
  const s = document.querySelector("#bayes-clicks").valueAsNumber;

  bayesBetaBody.replaceChildren();

  if (s > n) {
    bayesBetaResult.textContent =
      "The number of clicks cannot exceed the number of people.";
    return;
  }

  const priors = [[1, 1], [2, 8]];
  const posteriorMeans = [];

  for (const [a, b] of priors) {
    const posteriorA = a + s;
    const posteriorB = b + n - s;
    const posteriorMean = posteriorA / (posteriorA + posteriorB);

    posteriorMeans.push(posteriorMean);

    appendConvergenceRow(bayesBetaBody, [
      `Beta(${a}, ${b})`,
      formatBayesPercent(a / (a + b)),
      `Beta(${posteriorA}, ${posteriorB})`,
      formatBayesPercent(posteriorMean)
    ]);
  }

  const difference = 100 * Math.abs(posteriorMeans[0] - posteriorMeans[1]);

  bayesBetaResult.textContent =
    `Observed click rate: ${formatBayesPercent(s / n)}. ` +
    `Difference between posterior means: ${difference.toFixed(2)} percentage points.`;
}

bayesAlertForm.addEventListener("submit", event => {
  event.preventDefault();
  calculateBayesAlert();
});

bayesBetaForm.addEventListener("submit", event => {
  event.preventDefault();
  calculateBayesBeta();
});

calculateBayesAlert();
calculateBayesBeta();
