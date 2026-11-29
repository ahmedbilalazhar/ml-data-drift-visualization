'use strict';
// Loads every chart value from the paper's generated data files and the repository's
// canonical result CSVs (read-only). Nothing here is typed in by hand except values that
// the paper prints in its text or tables (cited next to each constant).
const fs = require('fs');
const path = require('path');

const REPO = path.join(__dirname, '..', 'ml-data-drift-visualization');
const PAPER = path.join(REPO, 'paper');

function readDat(file) {
  const lines = fs.readFileSync(path.join(PAPER, 'data', file), 'utf8').split(/\r?\n/)
    .filter(l => l.trim() && !l.startsWith('%'));
  const head = lines[0].trim().split(/\s+/);
  return lines.slice(1).map(l => {
    const v = l.trim().split(/\s+/); const o = {};
    head.forEach((h, i) => { o[h] = isNaN(Number(v[i])) ? v[i] : Number(v[i]); });
    return o;
  });
}
function readCsv(rel) {
  const lines = fs.readFileSync(path.join(REPO, rel), 'utf8').split(/\r?\n/).filter(Boolean);
  const head = lines[0].split(',');
  return lines.slice(1).map(l => {
    const v = l.split(','); const o = {};
    head.forEach((h, i) => { o[h] = v[i] === '' || isNaN(Number(v[i])) ? v[i] : Number(v[i]); });
    return o;
  });
}

// Fig. heatmap (paper data/heatmap.dat): rows y=11..0 -> C0..C6, X0..X4; columns x=0..4
const heat = readDat('heatmap.dat');
const ROWS = ['C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'X0', 'X1', 'X2', 'X3', 'X4'];
const heatmap = ROWS.map((r, i) => {
  const y = 11 - i;
  return [0, 1, 2, 3, 4].map(x => heat.find(d => d.x === x && d.y === y));
});

// Fig. conditional failure (paper data/conditional_failure.dat) + the estimate's mean 95% plug-in
// interval from the diagnostics CSV the same figure is generated from.
const condFail = readDat('conditional_failure.dat');
const diag = readCsv('reports/phase3/v2_final/v1_conditional_failure_diagnostics.csv').filter(r => r.condition === 'C3');
const band = diag.map(r => ({ batch: r.batch, lo: r.calibrated_lower, hi: r.calibrated_upper }));

// Main comparison: paired seed-bootstrap MAE differences (IDM-Viz calibrated AC minus comparator),
// logistic monitor, 30 seeds, 2,000 replicates (paper Table core marks and Table improvement).
const pairs = readCsv('results/phase3/v2_final/paired_estimator_bootstrap.csv')
  .filter(r => r.task === 'v1_synthetic' && r.model === 'logistic' && r.metric === 'mae_difference');

const uci = readDat('uci_cohorts.dat');
const forecast = readDat('forecast.dat');
// ablation .dat files have braced labels with spaces: "x y {label} {pos}"
function readLabelled(file) {
  return fs.readFileSync(path.join(PAPER, 'data', file), 'utf8').split(/\r?\n/)
    .map(l => l.match(/^\s*([-\d.eE]+)\s+([-\d.eE]+)\s+\{([^}]*)\}/)).filter(Boolean)
    .map(m => ({ x: Number(m[1]), y: Number(m[2]), label: m[3] }));
}
const ablDet = readLabelled('ablation_detector.dat');
const ablRules = readLabelled('ablation_rules.dat');

// ---- seed-level uncertainty (drawn only; printed numbers always come from the paper)
// deterministic RNG so the bootstrap is reproducible
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function bootCI(xs, reps = 2000, seed = 2026) {
  const r = rng(seed), n = xs.length, means = [];
  for (let b = 0; b < reps; b++) { let t = 0; for (let i = 0; i < n; i++) t += xs[Math.floor(r() * n)]; means.push(t / n); }
  means.sort((a, b) => a - b);
  return { mean: xs.reduce((a, b) => a + b, 0) / n, lo: means[Math.floor(0.025 * reps)], hi: means[Math.floor(0.975 * reps)] };
}
// estimator MAE per condition (logistic, all batches), 95% seed-bootstrap CI over 30 seeds
const perSeed = readCsv('results/phase3/v2_final/impact_per_seed.csv')
  .filter(r => r.task === 'v1_synthetic' && r.model === 'logistic' && r.regime === 'all');
const EST = ['IDM_calibrated_AC', 'ATC_style', 'constant_historical', 'raw_AC_no_calibration'];
const estCI = {};
for (const c of ['C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6']) {
  estCI[c] = {};
  for (const m of EST) estCI[c][m] = bootCI(perSeed.filter(r => r.condition === c && r.method === m).map(r => r.mae));
}
// realised batch accuracy across the 30 seeds (delay 0, logistic): 2.5-97.5 percentile band per batch
const ver = readCsv('results/phase3/v2_final/released_verification.csv')
  .filter(r => r.task === 'v1_synthetic' && r.model === 'logistic' && r.delay === 0 && ['C3', 'C4', 'C5'].includes(r.condition));
const seedBand = {};
for (const c of ['C3', 'C4', 'C5']) {
  seedBand[c] = [];
  for (let b = 1; b <= 24; b++) {
    const xs = ver.filter(r => r.condition === c && r.batch === b).map(r => r.accuracy).sort((a, z) => a - z);
    const q = p => xs[Math.min(xs.length - 1, Math.max(0, Math.round(p * (xs.length - 1))))];
    seedBand[c].push({ batch: b, lo: q(0.025), hi: q(0.975), n: xs.length });
  }
}
const elec2 = readDat('elec2.dat');

// per-seed MAE (logistic, all batches) for the individual-seed strips on the main comparison
const seedMAE = {};
for (const c of ['C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6']) {
  seedMAE[c] = {};
  for (const m of EST) seedMAE[c][m] = perSeed.filter(r => r.condition === c && r.method === m).map(r => r.mae);
}

module.exports = { heatmap, ROWS, condFail, band, pairs, uci, forecast, ablDet, ablRules, estCI, seedBand, elec2, seedMAE };
