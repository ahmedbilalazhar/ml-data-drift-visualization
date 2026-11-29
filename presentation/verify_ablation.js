'use strict';
// Recomputes every ablation number shown on slides 10-11 directly from the repository's raw result files
// and compares it with the value printed on the slides. Read-only.
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', 'ml-data-drift-visualization');
const csv = rel => {
  const L = fs.readFileSync(path.join(R, rel), 'utf8').split(/\r?\n/).filter(Boolean);
  const H = L[0].split(',');
  return L.slice(1).map(l => { const v = l.split(','), o = {}; H.forEach((h, i) => o[h] = v[i]); return o; });
};
const rows = [];
const check = (exp, slide, value, file) => rows.push({ exp, slide, value, file });

// --- harm-rule replacements on C6 (and C0 false flags), logistic, all batches
const hc = csv('results/phase3/v2_final/harm_counts.csv').filter(r => r.task === 'v1_synthetic' && r.regime === 'all' && r.model === 'logistic');
const h = (c, m) => hc.find(r => r.condition === c && r.method === m);
for (const [m, lab] of [['IDM_calibrated_AC', 'interval rule (ours)'], ['point_rule_no_interval', 'point rule'], ['ATC_style', 'ATC-style'], ['raw_AC_no_calibration', 'raw confidence'], ['full_KS_PCA_harm_proxy', 'KS/PCA alarm'], ['original_KS_harm_proxy', 'KS alarm']]) {
  const r = h('C6', m);
  if (r) check(`Replace: ${lab}`, 'recall / false flags on C6', `${(r.tp / r.harm_n).toFixed(3)} / ${r.fp}  (TP ${r.tp} of ${r.harm_n})`, 'v2_final/harm_counts.csv');
}
check('Replace: ATC-style on stationary C0', 'C0 false flags 23 vs 0', `ATC ${h('C0', 'ATC_style').fp} vs ours ${h('C0', 'IDM_calibrated_AC').fp}`, 'v2_final/harm_counts.csv');
check('Remove PCA tests: concern flags unchanged', 'TP 160 both', `with ${h('C6', 'IDM_calibrated_AC').tp}, without ${(h('C6', 'no_latent_same_impact') || {}).tp}`, 'v2_final/harm_counts.csv');

// --- isotonic map removed: pooled MAE over C0-C6
const im = csv('results/phase3/v2_final/impact_summary.csv').filter(r => r.task === 'v1_synthetic' && r.regime === 'all' && r.metric === 'mae');
const pooled = (model, m) => { const xs = ['C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6'].map(c => +im.find(r => r.condition === c && r.model === model && r.method === m).mean); return xs.reduce((a, b) => a + b) / xs.length; };
check('Remove isotonic map (tree)', '0.105 → 0.134', `${pooled('shallow_tree', 'IDM_calibrated_AC').toFixed(4)} → ${pooled('shallow_tree', 'raw_AC_no_calibration').toFixed(4)}`, 'v2_final/impact_summary.csv');
check('Remove isotonic map (logistic)', '0.1142 → 0.1134', `${pooled('logistic', 'IDM_calibrated_AC').toFixed(4)} → ${pooled('logistic', 'raw_AC_no_calibration').toFixed(4)}`, 'v2_final/impact_summary.csv');

// --- PCA tests removed: C6 onset detection (any original-feature KS alarm in batches 9-12), per seed
const predDir = path.join(R, 'results/phase3/v2_final/predictions');
let withPCA = 0, without = 0, n = 0;
for (const f of fs.readdirSync(predDir).filter(f => /^v1_synthetic_\d+_C6_logistic_online\.csv$/.test(f))) {
  const L = fs.readFileSync(path.join(predDir, f), 'utf8').split(/\r?\n/).filter(Boolean), H = L[0].split(',');
  const bi = H.indexOf('batch'), oa = H.indexOf('original_alarm'), fa = H.findIndex(x => x === 'input_alarm' || x === 'alarm');
  const on = L.slice(1).map(l => l.split(',')).filter(v => +v[bi] >= 9 && +v[bi] <= 12);
  n++;
  if (on.some(v => v[oa] === 'True' || v[oa] === '1')) without++;
  if (fa >= 0 && on.some(v => v[fa] === 'True' || v[fa] === '1')) withPCA++;
}
check('Remove PCA tests', 'C6 onset 8/30 → 4/30', `${withPCA}/${n} → ${without}/${n}`, 'v2_final/predictions/*_C6_logistic_online.csv');

// --- dependence statistic (fresh seeds)
const dep = csv('results/phase3/dependence_extension_20261116_final_v2/validated_summary.csv');
for (const r of dep) if (['C0', 'C6'].includes(r.condition)) check(`Dependence study: ${r.detector}`, '', `${r.condition}: onset ${(+r.onset_detection_rate * 100).toFixed(1)}%, alarms/24 batches ${(+r.mean_alarms_per_24_batches).toFixed(2)}`, 'dependence_extension.../validated_summary.csv');
const dc = csv('results/phase3/dependence_extension_20261116_final_v2/paired_contrasts.csv')[0];
check('Remove dependence statistic', '+46.7 pp [30.0, 63.3]', `${(+dc.mean_difference * 100).toFixed(1)} pp [${(+dc.lower * 100).toFixed(1)}, ${(+dc.upper * 100).toFixed(1)}]`, 'dependence_extension.../paired_contrasts.csv');

// --- forecast predictors
const fb = csv('results/phase3/future_harm_forecast_20261116_v1/paired_seed_bootstrap.csv');
for (const r of fb) check('Forecast predictor contrast', r.contrast, `${(+r.mean).toFixed(4)} [${(+r.lower_95).toFixed(4)}, ${(+r.upper_95).toFixed(4)}]`, 'future_harm_forecast.../paired_seed_bootstrap.csv');

// --- update-policy modifications
const ad = csv('results/phase3/adaptation_final/paired_bootstrap.csv').filter(r => r.task === 'v1_synthetic' && r.condition === 'C3' && r.delay === '0');
for (const r of ad.filter(r => /diff|gain|minus/i.test(r.metric))) check('Modify: frozen → cumulative refit', `${r.regime} ${r.metric}`, `${(+r.mean * 100).toFixed(2)} pp [${(+r.lower * 100).toFixed(2)}, ${(+r.upper * 100).toFixed(2)}]`, 'adaptation_final/paired_bootstrap.csv');
const au = csv('reports/phase3/adaptation_schedule_audit_20261118_v19/paired_accuracy_differences.csv');
for (const r of au.filter(r => /reversal|M3|M2/i.test(r.mechanism) && r.delay === '0' && /local|global|trigger/i.test(r.method))) check('Modify: refit trigger scope', `${r.mechanism} ${r.method}`, `${(+r.mean * 100).toFixed(2)} pp [${(+r.lower * 100).toFixed(2)}, ${(+r.upper * 100).toFixed(2)}]`, 'adaptation_schedule_audit_v19/paired_accuracy_differences.csv');
const ma = csv('results/phase3/matched_adaptation_schedule_20261117_v2/paired_seed_differences.csv');
for (const r of ma.filter(r => /local/i.test(r.method) && /global/i.test(r.metric + r.method) && r.delay === '0')) check('Modify: local vs global, matched clocks', `${r.mechanism} ${r.method} ${r.metric}`, `${(+r.mean * 100).toFixed(2)} pp [${(+r.lower * 100).toFixed(2)}, ${(+r.upper * 100).toFixed(2)}]`, 'matched_adaptation_schedule_v2/paired_seed_differences.csv');

for (const r of rows) console.log(`${r.exp.padEnd(42)} | ${r.slide.padEnd(34)} | ${r.value.padEnd(44)} | ${r.file}`);
