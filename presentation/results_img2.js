'use strict';
// Result slides (7, the brief's maximum), built around the matplotlib charts in build/charts (charts.py).
// Every chart image is sized exactly to its slot, so its 14 pt text is 14 pt on the slide.
const path = require('path');
const CH = n => path.join(__dirname, 'build', 'charts', n + '.png');

module.exports = function results({ X, F, C, M, glass, resultFrame, footer }) {
  const MUTED = C.muted;
  const card = (x, y, w, h, d) => glass(x, y, w, h, ['float', d || 250, 650]);

  // ================================================================== R1 MAIN COMPARISON
  X.slide('NUMBERED', `[0:45 · Umar] Result 1, the main comparison, on the main metric: the error of the batch-accuracy estimate (mean absolute error).
Chart choice: a dot plot, the brief's rule for methods compared on one metric: position on a common axis is read most accurately. Uncertainty is shown twice: every one of the 30 seeds is a faint dot, and the line is the 95% seed-bootstrap interval. Colour: only the required blue/orange pair, blue for our method and orange for the base-paper-style ATC estimator; the other two baselines are grey and ink and differ by marker shape.
Panel a: whenever inputs change we beat ATC-style in all four conditions; on correlation change C6 the error drops from 0.074 to 0.019, 73.8%. Raw confidence is about as good, because logistic regression is already well calibrated.
Panel b: when only the label rule flips, all four sit between 0.16 and 0.30 and overlap.
Panel c is a forest plot against the base papers' style counterparts: the DriftLens-style detector gains 46.7 points of C6 detection with our correlation statistic; PHT-style refitting changes accuracy by -0.02 points, not significant; DDE is not comparable at our monitoring budget.`);
  resultFrame(1, 'RQ1', 'Is calibrated impact the better accuracy estimate?', 'Beats the ATC-style estimator in every input-change condition (up to 73.8%)', 'Synthetic · 30 seeds');
  card(0.6, 2.05, 12.133, 3.92);
  X.image(CH('r1_main'), 0.74, 2.12, 11.85, 3.78, ['wipeR', 400, 900]);
  footer('Dot plot: a common axis is read most accurately; faint dots show all 30 seeds, lines the 95% CI.',
    `Paired bootstrap (2,000). C6 vs ATC-style ${M}0.0547 [${M}0.0599, ${M}0.0494]; C3 n.s.`);

  // ================================================================== R2 ALARMS VS HARM
  X.slide('NUMBERED', `[0:45 · Umar] Result 2: do input alarms track harm? One point per condition, all 12.
Chart choice: a scatter plot, the brief's rule for the relationship between two variables: alarm rate against harm rate. If alarms tracked harm, the points would sit on the dashed diagonal. They do not: they sit in the two opposite corners.
Top-left, the input shifts C1, C2, X1, X2: alarms in almost every post-onset batch, almost no harm; C1 alarms in 100% of post-onset batches with a harm rate of 0.02. Bottom-right, the label flips C3 to C5: harm rates 0.67, 0.66 and 0.34, yet alarms fire only at the 5% false-alarm rate.
Right: the same happens with harmless seasonality: alarm rates rise by 0.744 to 0.768 while every change in accuracy has an interval containing zero. The pattern holds with 1,500 seeds per task.`);
  resultFrame(2, 'RQ1', 'Do input alarms track harm across 12 kinds of change?', 'Alarms follow the inputs, not the harm: C1 alarms 100%, C3–C5 only 5%', 'Synthetic · 30 seeds');
  card(0.6, 2.05, 7.55, 3.92);
  X.image(CH('r2_scatter'), 0.7, 2.1, 7.35, 3.82, ['fade', 400, 900]);
  card(8.45, 2.05, 4.283, 2.4, 400);
  X.image(CH('r2_seasonal'), 8.57, 2.15, 4.05, 2.2, ['fade', 600, 600]);
  card(8.45, 4.62, 4.283, 1.35, 550);
  X.text([{ text: '1,500', options: { fontFace: F.M, fontSize: 28 } }, { text: '  seeds per task', options: { fontSize: 16 } }], { x: 8.7, y: 4.68, w: 3.9, h: 0.5 }, ['float', 550, 650]);
  X.text('same pattern; C6 caught in only 37.5% of seeds', { x: 8.7, y: 5.22, w: 3.9, h: 0.6, fontSize: 14, color: MUTED }, ['float', 550, 650]);
  footer('Scatter of alarm rate vs harm rate: if alarms tracked harm, points would lie on the diagonal.',
    '30 seeds × 24 batches per condition (720), logistic monitor; same at 1,500 seeds.');

  // ================================================================== R3 SILENT FAILURE
  X.slide('NUMBERED', `[0:45 · Umar] Result 3, the failure analysis and the turning point of the talk.
Chart choice: a line chart with bands, the brief's rule for change over time: the line shows the trend, the band the run-to-run variation. The blue band is the monitor's own 95% interval. (Click.) The grey bands show where the middle 95% of our 30 seeds fall.
When only the labelling rule changes, inputs look familiar, so the model reports familiar confidence. The estimate stays at its pre-onset level while reality drops to about 0.28. Over batches 9 to 24 of C3 to C5 the monitor says 0.723 and reality is 0.370.
Evidence: none of the 1,205 harmful batches could be flagged before labels arrived, 1,140 had no input alarm either, and with 1,500 seeds the C3 error is 0.3028, interval 0.3024 to 0.3032.
Q&A: the y-axis starts at 0.2 because this is a line chart: we compare positions, not lengths. Every bar chart in the deck starts at zero.`);
  resultFrame(3, 'Failure analysis', 'Where and why does it fail?', 'Silent failure: the monitor says 0.723, reality is 0.370', 'Synthetic · 30 seeds');
  card(0.6, 2.05, 8.45, 3.92);
  X.image(CH('r3_base'), 0.7, 2.1, 8.25, 3.8, ['wipeR', 400, 900]);
  X.image(CH('r3_overlay'), 0.7, 2.1, 8.25, 3.8, ['wipeR', 0, 1400, 1]); // click: reveal reality
  {
    const b = ['float', 400, 650];
    glass(9.35, 2.05, 3.383, 3.92, b);
    X.text('0 / 1,205', { x: 9.6, y: 2.25, w: 3.0, h: 0.75, fontFace: F.M, fontSize: 44 }, b);
    X.text('harmful label-flip batches got a concern flag', { x: 9.6, y: 3.02, w: 2.95, h: 0.75, fontSize: 16 }, b);
    X.line(9.6, 3.95, 12.48, 3.95, { color: C.line, w: 0.75 }, b);
    X.text('1,140', { x: 9.6, y: 4.08, w: 3.0, h: 0.55, fontFace: F.M, fontSize: 30 }, b);
    X.text('of them had no input alarm either', { x: 9.6, y: 4.65, w: 2.95, h: 0.6, fontSize: 16, color: MUTED }, b);
    X.text('Why: inputs look familiar, so confidence stays high.', { x: 9.6, y: 5.3, w: 2.95, h: 0.6, fontFace: F.M, fontSize: 14, color: C.zoneText }, b);
  }
  footer('Line chart with bands: blue = monitor\'s own 95% interval, grey = middle 95% of 30 seeds.',
    '0 of 1,205 harmful batches flagged. At 1,500 seeds, C3 MAE 0.3028 [0.3024, 0.3032].');

  // ================================================================== R4 LOCALIZATION (RQ2)
  X.slide('NUMBERED', `[0:40 · Umar] Result 4 answers RQ2: does the evidence show what changed?
Chart choice: a dot plot on one shared 0 to 1 axis, because every localization score is a proportion; intervals are drawn where the paper reports them, grey ticks mark the chance reference.
When a feature's distribution shifts, the KS ranking names it: top-1 precision 1.0 and 0.988, top-3 recall 1.0 and 0.994. The correlation statistic names the programmed pair in 30 of 30 C6 windows and 0.991 on the five-region task.
Finding changed regions with frozen clusters is the open part: recall 0.216 against a 20% share, adjusted Rand index 0.088. Rankings describe change; they do not identify a cause.`);
  resultFrame(4, 'RQ2', 'Does the evidence localize what changed?', 'Feature evidence finds what changed (P@1 ≥ 0.988); clusters do not (ARI 0.088)', 'Synthetic · 30 seeds');
  card(0.6, 2.05, 8.45, 3.92);
  X.image(CH('r4_local'), 0.7, 2.1, 8.25, 3.8, ['wipeR', 400, 900]);
  {
    const b = ['float', 400, 650];
    glass(9.35, 2.05, 3.383, 3.92, b);
    X.text('30 / 30', { x: 9.6, y: 2.25, w: 3.0, h: 0.75, fontFace: F.M, fontSize: 44 }, b);
    X.text('C6 onset windows where the correlation statistic named the programmed pair (x0, x1)', { x: 9.6, y: 3.02, w: 2.95, h: 1.2, fontSize: 16 }, b);
    X.line(9.6, 4.35, 12.48, 4.35, { color: C.line, w: 0.75 }, b);
    X.text('Rankings describe change; they do not identify its cause.', { x: 9.6, y: 4.5, w: 2.95, h: 0.9, fontSize: 16, color: MUTED }, b);
  }
  footer('Dot plot on one 0–1 axis: every score runs to 1 = perfect, so position compares them directly.',
    '30 seeds per condition; five-region alarm 0.955 [0.937, 0.970]; ARI 0.088 [0.080, 0.097].');

  // ================================================================== R5 ABLATION (remove · replace · modify)
  X.slide('NUMBERED', `[0:55 · Umar] Result 5, the ablation, on the same seeds with one component changed at a time: removed, replaced or modified.
Left, remove: a dumbbell chart, the brief's dot chart for the contribution of components, sorted by drop within each metric. Filled is the full IDM-Viz, the ring is without that component, each in its own metric's units, so nothing is rescaled. Without the dependence statistic C6 onset detection falls from 100% to 53.3%; without the PCA tests from 8 to 4 of 30 seeds. Without the monitor features the forecast Brier rises from 0.166 to 0.231; without released labels from 0.149 to 0.166. The isotonic map helps the over-confident tree, 0.105 to 0.134 without it, and is neutral for logistic regression.
Top right, replace: a scatter, because every replacement trades recall against false flags. Our interval rule is the conservative corner: 9 false flags; the point rule reaches recall 0.920 with 51; the ATC-style estimator 0.990 with 80.
Bottom right, modify the update policy: a region-local refit looked like a 12.45-point gain, but with matched update clocks local minus global is -0.08 points. Cost of keeping the dependence statistic: 2.8 times the stationary false alarms.`);
  resultFrame(5, 'Ablation', 'What does each part buy: remove, replace, modify', 'Without the dependence statistic, C6 detection falls from 100% to 53.3%', 'Synthetic · same seeds');
  card(0.6, 2.05, 7.15, 3.92);
  X.image(CH('r5_remove'), 0.7, 2.1, 6.95, 3.8, ['wipeR', 400, 1000]);
  {
    const b = ['float', 400, 650];
    glass(8.0, 2.05, 4.733, 3.92, b);
    X.image(CH('r5_replace'), 8.07, 2.12, 4.6, 2.55, ['fade', 700, 600]);
    X.line(8.25, 4.75, 12.48, 4.75, { color: C.line, w: 0.75 }, b);
    X.text('MODIFY · UPDATE POLICY', { x: 8.25, y: 4.85, w: 4.3, h: 0.28, fontFace: F.S, fontSize: 14, color: C.blue, charSpacing: 1 }, ['fade', 1000, 400]);
    X.text(`Region-local refit: +12.45 pp apparent, ${M}0.08 pp once clocks are matched; cumulative refit +0.02 pp, n.s.`,
      { x: 8.25, y: 5.15, w: 4.33, h: 0.75, fontSize: 14 }, ['fade', 1100, 400]);
  }
  footer('Dumbbells in each metric\'s own units, sorted by drop; scatter where a swap trades recall for false flags.',
    `Dependence +46.7 pp [30.0, 63.3] at 2.8× stationary alarms; matched refit ${M}0.08 pp [${M}0.11, ${M}0.05].`);

  // ================================================================== R6 REAL DATA × DELAY
  X.slide('NUMBERED', `[0:42 · Ahmed] Result 6 tests RQ4: does it hold on real data, and how does the label delay matter?
Chart choice: small multiples on one shared 0 to 1 axis, one panel per delay, so we avoid five tangled lines. Black is real accuracy, grey dashed the frozen estimate, blue the estimate recalibrated on released labels.
On the UCI gas sensors recalibrating on released labels cuts the error from 0.545 to 0.169 at delay 0, 68.9%, and the gain shrinks with delay: 0.227 at one cohort, 0.283 at two. On ELEC2 the frozen estimate was already close, error 0.059, so recalibration had little to add (0.063).
These are single real streams, so there are no seeds and no seed band; ELEC2 shows the estimate's own 95% band.`);
  resultFrame(6, 'RQ4', 'Does it hold on real data and longer label delays?', 'Released labels cut gas-sensor error 68.9%, less as delay grows; ELEC2 was already close', 'Real data · UCI, ELEC2');
  card(0.6, 2.05, 12.133, 3.92);
  X.image(CH('r6_real'), 0.74, 2.12, 11.85, 3.78, ['wipeR', 400, 1100]);
  footer('Small multiples on a shared 0–1 axis: one panel per delay avoids five tangled lines.',
    'Single real streams, so no seed band. UCI frozen interval covered 0/9 cohorts; 13,910 and 45,312 rows.');

  // ================================================================== R7 FORECASTING
  X.slide('NUMBERED', `[0:42 · Ahmed] Result 7 is the anticipation part of RQ1: can harm in the next five batches be forecast before its labels arrive?
Left: Brier score is an error, so bars start at zero and lower is better. On the seven known laws the unlabelled monitor features cut Brier from 0.231 to 0.166, 27.9%; released labels lower it to 0.149. On a held-out law monitor features still help, 0.238 to 0.188.
Right: a dumbbell, the brief's rule for a difference between two conditions: AUC on known laws (filled) and (click) on a held-out law (ring). On the new law time alone ranks harm best, AUC 0.875, and the current concern score falls to 0.465.
Evidence: held-out seeds; paired Brier gain 0.0644, interval 0.0603 to 0.0674; on the held-out law the released-label gain is -0.0067, interval -0.0229 to 0.0086, not significant.`);
  resultFrame(7, 'RQ1', 'Can harm be forecast before labels arrive?', 'Monitor features cut forecast Brier 27.9%; on a new law, time alone ranks best', 'Synthetic · held-out seeds');
  card(0.6, 2.05, 5.4, 3.92);
  X.image(CH('r7_brier'), 0.7, 2.1, 5.2, 3.8, ['wipeU', 400, 900]);
  card(6.3, 2.05, 6.433, 3.92, 400);
  X.image(CH('r7_auc_base'), 6.39, 2.1, 6.25, 3.8, ['fade', 600, 700]);
  X.image(CH('r7_auc_overlay'), 6.39, 2.1, 6.25, 3.8, ['wipeR', 0, 900, 1]); // click: held-out law
  footer('Bars from zero for Brier (an error); dumbbell joins each forecaster\'s AUC on known vs held-out laws.',
    `Gain 0.0644 [0.0603, 0.0674]. New law, released labels ${M}0.0067 [${M}0.0229, 0.0086], n.s.`);
};
