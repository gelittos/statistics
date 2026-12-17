"use strict";

function normalGenerator(seed) {
  function uniform() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed + 0.5) / 4294967296;
  }
  let spare = null;
  return function normal() {
    if (spare !== null) {
      const result = spare;
      spare = null;
      return result;
    }
    const radius = Math.sqrt(-2 * Math.log(uniform()));
    const angle = 2 * Math.PI * uniform();
    spare = radius * Math.sin(angle);
    return radius * Math.cos(angle);
  };
}

function simulate({mu, vol, speed, level, noise, time, seed}) {
  const paths = 2000, steps = 200, initial = 1.5, dt = time / steps;
  const draw = normalGenerator(seed);
  const drift = (mu - vol * vol / 2) * dt;
  const gbmNoise = vol * Math.sqrt(dt);
  const decay = Math.exp(-speed * dt);
  const ouNoise = noise * Math.sqrt(-Math.expm1(-2 * speed * dt) / (2 * speed));
  const series = [[initial], [initial]];
  const means = [0, 0], squares = [0, 0];
  for (let path = 1; path <= paths; path++) {
    let s = initial, x = initial;
    for (let j = 0; j < steps; j++) {
      const z = draw();
      s *= Math.exp(drift + gbmNoise * z);
      x = level + (x - level) * decay + ouNoise * z;
      if (path === 1) {
        series[0].push(s);
        series[1].push(x);
      }
    }
    [s,x].forEach((value,i) => {
      const delta = value - means[i];
      means[i] += delta / path;
      squares[i] += delta * (value - means[i]);
    });
  }
  const theory = [initial * Math.exp(mu*time), level + (initial-level)*Math.exp(-speed*time)];
  const variance = [theory[0]**2 * Math.expm1(vol**2*time), noise**2 * -Math.expm1(-2*speed*time)/(2*speed)];
  return {series, rows: means.map((mean,i) => [mean,theory[i],squares[i]/(paths-1),variance[i]])};
}

function rareProbability(n) {
  // One A, two B outcomes, rates 2 and 3.
  return 9 * (1-1/n) * (1-2/n) * Math.exp((n-3) * Math.log1p(-5/n));
}

function fillTable(id, rows) {
  const body = document.getElementById(id);
  body.replaceChildren();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const value of row) tr.insertCell().textContent = value;
  }
}

function chart(series, time, target) {
  const svg = document.getElementById("chart");
  svg.replaceChildren();
  function add(tag, attrs, value) {
    const node = document.createElementNS("http://www.w3.org/2000/svg",tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
    if (value !== undefined) node.textContent = value;
    svg.append(node);
  }
  let min = Math.min(...series.flat(),target), max = Math.max(...series.flat(),target);
  const pad = (max-min)*0.06 || 0.1;
  min -= pad; max += pad;
  const y = v => 260 - 235*(v-min)/(max-min);
  for (let i=0; i<=4; i++) {
    const v = min + i*(max-min)/4;
    add("line",{x1:55,x2:701,y1:y(v),y2:y(v),stroke:"#d3dadd"});
    add("text",{x:48,y:y(v)+4,"text-anchor":"end","font-size":13},v.toFixed(2));
    add("text",{x:55+646*i/4,y:283,"text-anchor":"middle","font-size":13},+(time*i/4).toFixed(3));
  }
  add("line",{x1:55,x2:701,y1:y(target),y2:y(target),stroke:"#646b69","stroke-dasharray":"2 4"});
  series.forEach((values,index) => {
    const points = values.map((v,i) => (55+646*i/(values.length-1))+","+y(v)).join(" ");
    add("polyline",{points,fill:"none",stroke:index ? "#af5024" : "#205c83","stroke-width":2.4,"stroke-dasharray":index ? "7 4" : "none"});
  });
}

function setup() {
  const form = document.getElementById("run");
  function run() {
    const params = Object.fromEntries([...new FormData(form)].map(([key,v]) => [key,Number(v)]));
    const {series,rows} = simulate(params);
    chart(series,params.time,params.level);
    fillTable("moments",rows.map((row,i) => [i ? "OU" : "GBM", ...row.map(v => +v.toPrecision(5))]));
    document.getElementById("status").textContent = "2,000 paths per model · horizon " + params.time + " · seed " + params.seed;
  }
  form.addEventListener("submit",event => {event.preventDefault();run();});
  const limit = 9*Math.exp(-5);
  fillTable("rare",[10,50,100,1000,10000].map(n => [n,rareProbability(n).toFixed(6),limit.toFixed(6),Math.abs(rareProbability(n)-limit).toFixed(6)]));
  run();
}
if (typeof document !== "undefined") setup();
