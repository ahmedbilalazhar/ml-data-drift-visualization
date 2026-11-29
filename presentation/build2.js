'use strict';
// v2 deck: 14 slides, 7 result slides, no backup. Implements CRITIQUE_AND_FIX_PLAN.md.
const fs = require('fs');
const path = require('path');
const { F, C, createDeck, Ctx, injectAnimations, scale } = require('./lib');
const D = require('./data');
const { BG } = require('./bg');
if (!fs.existsSync(BG.hero)) throw new Error('Run `node bg.js` first.');

const pres = createDeck(BG);
const X = new Ctx(pres);
const M = '−';
const INK = C.ink, MUTED = C.muted;

// ------------------------------------------------------------------ frame pieces
const glass = (x, y, w, h, a, o) => X.glass(x, y, w, h, a, o);
function chip(t, x, y, a, o = {}) { // returns right edge
  return X.pill(t, x, y, Object.assign({ font: F.R, size: 14, h: 0.36 }, o), a);
}
function chipRight(t, xr, y, a, o) { const w = t.length * 14 / 72 * 0.58 + 0.5; return chip(t, xr - w, y, a, Object.assign({ w }, o)); }
function resultFrame(k, rq, q, title, tag) {
  X.text([{ text: `Result ${k} of 7    `, options: { fontFace: F.S, color: C.blue, fontSize: 16 } }, { text: rq + '  ·  ', options: { fontFace: F.S, color: INK } }, { text: q, options: { fontFace: F.R, color: INK } }],
    { x: 0.6, y: 0.4, w: 9.9, h: 0.36, fontSize: 18 }, ['fade', 0, 400]);
  if (tag) chipRight(tag, 12.733, 0.38, ['fade', 0, 400], { color: C.zoneText }); // synthetic / real data label
  X.text(title, { x: 0.6, y: 0.85, w: 12.1, h: 1.05, fontFace: F.M, fontSize: 30, lineSpacingMultiple: 0.95 }, ['float', 120, 600]);
}
function sectionFrame(tag, title) {
  X.text(tag.toUpperCase(), { x: 0.6, y: 0.42, w: 8, h: 0.32, fontFace: F.S, fontSize: 16, color: C.blue, charSpacing: 2 }, ['fade', 0, 400]);
  X.text(title, { x: 0.6, y: 0.85, w: 12.1, h: 1.05, fontFace: F.M, fontSize: 32, lineSpacingMultiple: 0.95 }, ['float', 120, 600]);
}
function footer(why, evidence) {
  const a = ['fade', 900, 500];
  glass(0.6, 6.12, 12.133, 0.82, a, { r: 0.2 });
  X.text([{ text: 'Why this chart  ', options: { fontFace: F.S, color: C.blue } }, { text: why }], { x: 0.85, y: 6.2, w: 5.75, h: 0.68, fontSize: 15, valign: 'middle', lineSpacingMultiple: 1.0 }, a);
  X.line(6.72, 6.25, 6.72, 6.81, { color: C.line, w: 1 }, a);
  X.text([{ text: 'Evidence  ', options: { fontFace: F.S, color: C.blue } }, { text: evidence }], { x: 6.9, y: 6.2, w: 5.7, h: 0.68, fontSize: 15, valign: 'middle', lineSpacingMultiple: 1.0 }, a);
}
// chart helpers
function xAxis(x0, x1, y, ticks, sx, fmt, a, title, titleW) {
  X.line(x0, y, x1, y, { color: INK, w: 0.75 }, a);
  ticks.forEach(v => X.text(fmt(v), { x: sx(v) - 0.4, y: y + 0.04, w: 0.8, h: 0.26, fontSize: 14, color: MUTED, align: 'center' }, a));
  if (title) X.text(title, { x: (x0 + x1) / 2 - (titleW || 3) / 2, y: y + 0.3, w: titleW || 3, h: 0.28, fontSize: 14, color: MUTED, align: 'center' }, a);
}
function vGrid(ticks, sx, y0, y1, a) { ticks.forEach(v => X.line(sx(v), y0, sx(v), y1, { color: C.line, w: 0.75 }, a)); }
function hGrid(ticks, sy, x0, x1, fmt, a, labelX) {
  ticks.forEach((v, i) => {
    X.line(x0, sy(v), x1, sy(v), { color: i === 0 ? INK : C.line, w: 0.75 }, a);
    X.text(fmt(v), { x: (labelX || x0 - 0.6), y: sy(v) - 0.13, w: 0.52, h: 0.26, fontSize: 14, color: MUTED, align: 'right' }, a);
  });
}
const dataTag = (t, xr, y, a) => chipRight(t, xr, y, a, { color: C.zoneText });
const legendItem = (kind, col, label, x, y, a, o = {}) => {
  if (kind === 'line') X.line(x, y + 0.14, x + 0.32, y + 0.14, { color: col, w: 2.5, dash: o.dash || 'solid' }, a);
  else if (kind === 'ring') X.dot(x + 0.09, y + 0.14, 0.17, { fill: C.white, line: col, lw: 2 }, a);
  else if (kind === 'band') X.rect({ x, y: y + 0.04, w: 0.32, h: 0.2, fill: col, ft: o.ft || 70 }, a);
  else X.mark(kind, x + 0.09, y + 0.14, 0.17, col, a);
  const off = ['line', 'band'].includes(kind) ? 0.42 : 0.26;
  const w = label.length * 0.108 + 0.1;
  X.text(label, { x: x + off, y, w, h: 0.28, fontSize: 14, color: o.color || INK }, a);
  return x + off + w + 0.3;
};
const fmt2 = v => v.toFixed(2).replace('-', M);

// ================================================================== 1. TITLE
X.slide('PLAIN', `[0:25 · Ahmed] Good morning. We are Ahmed Bilal Azhar and Umar Behram, and this is IDM-Viz.
In one sentence: we test whether drift alarms and confidence-based accuracy estimates really tell you a model is losing accuracy when the true labels arrive late, and we show exactly where they cannot.
The three numbers preview the talk: 4.32 million monitored rows; zero of 1,205 harmful label-flip batches flagged; and three real streams.`);
{
  const tag = 'DS3001  ·  Data Analysis & Visualization  ·  Final presentation';
  const tw = tag.length * 14 / 72 * 0.58 + 0.5;
  X.pill(tag, (13.333 - tw) / 2, 0.7, { font: F.R }, ['fade', 0, 600]);
  X.text('IDM-Viz', { x: 0.6, y: 1.3, w: 12.13, h: 2.0, fontFace: F.M, fontSize: 138, align: 'center', charSpacing: -3 }, ['float', 200, 900]);
  X.text('Label-safe, impact-aware drift monitoring for tabular data streams with delayed labels',
    { x: 2.2, y: 3.35, w: 8.93, h: 0.95, fontFace: F.L, fontSize: 24, align: 'center' }, ['float', 450, 800]);
  X.text('Do drift alarms and confidence estimates really signal lost accuracy when labels arrive late? We test it, and show where they cannot.',
    { x: 2.2, y: 4.33, w: 8.93, h: 0.65, fontSize: 18, color: MUTED, align: 'center' }, ['fade', 650, 700]);
  [['4.32M', 'monitored rows'], ['0 / 1,205', 'harmful label-flip batches flagged'], ['3', 'real streams: gas, power, weather']].forEach(([n, t], i) => {
    const x = 2.0 + i * 3.15, a = ['float', 800 + i * 150, 700];
    glass(x, 5.12, 2.95, 1.25, a);
    X.text(n, { x: x + 0.25, y: 5.18, w: 2.6, h: 0.6, fontFace: F.M, fontSize: 32, color: i === 1 ? C.blue : INK }, a);
    X.text(t, { x: x + 0.25, y: 5.78, w: 2.6, h: 0.5, fontSize: 14, color: MUTED }, a);
  });
  X.text('Ahmed Bilal Azhar  23I-2581     ·     Umar Behram  23I-2604     ·     FAST-NUCES Islamabad',
    { x: 0.6, y: 6.75, w: 12.13, h: 0.32, fontSize: 16, color: MUTED, align: 'center' }, ['fade', 1300, 600]);
}

// ================================================================== 2. PROBLEM
X.slide('NUMBERED', `[0:50 · Ahmed] The real-world problem. Deployed models are watched through their inputs, because the true labels arrive late: a chargeback, a sensor calibration, a settled electricity price.
But input change is not lost accuracy, and accuracy can collapse with no input change at all.
Concrete example from real data, the UCI gas-sensor array: on every one of 9 cohorts the monitor estimated accuracy between 0.975 and 0.977; the model actually scored between 0.194 and 0.658. The chart shows the worst cohort: believed 0.975, real 0.194. A confident monitor, a failing model.
Our four research questions follow from this. RQ3 is the one we could not test, and we say so in the conclusion.`);
X.text('PROBLEM STATEMENT', { x: 0.6, y: 0.42, w: 6, h: 0.32, fontFace: F.S, fontSize: 16, color: C.blue, charSpacing: 2 }, ['fade', 0, 400]);
X.text('Models fail quietly, and the truth arrives late', { x: 0.6, y: 0.85, w: 6.75, h: 1.4, fontFace: F.M, fontSize: 36, lineSpacingMultiple: 0.95 }, ['float', 120, 650]);
X.text('Monitors watch inputs because labels arrive days later, but input change is not lost accuracy.', { x: 0.6, y: 2.4, w: 6.4, h: 0.8, fontSize: 18 }, ['fade', 350, 600]);
X.text([{ text: 'Who is affected  ', options: { fontFace: F.S, color: C.blue } }, { text: 'any deployed model whose labels lag: sensors, energy prices, fraud checks.' }], { x: 0.6, y: 3.35, w: 6.4, h: 0.75, fontSize: 16 }, ['fade', 500, 600]);
{
  const a = ['float', 300, 650];
  glass(7.55, 0.5, 5.183, 4.0, a);
  X.text('Real data · UCI gas sensors, all 9 cohorts', { x: 7.8, y: 0.66, w: 4.7, h: 0.3, fontFace: F.M, fontSize: 14, color: C.zoneText }, a);
  X.image(require('path').join(__dirname, 'build', 'charts', 'problem.png'), 7.65, 0.98, 4.95, 3.5, ['wipeU', 600, 800]);
}
{
  const rq = [['RQ1', 'Does calibrated impact beat drift alarms at flagging harm?'], ['RQ2', 'Does the evidence localize what changed?'],
    ['RQ3', 'Do aligned views improve analyst decisions?'], ['RQ4', 'Do the findings transfer to real streams?']];
  const a = ['float', 800, 650];
  glass(0.6, 4.75, 12.133, 2.1, a);
  X.text('RESEARCH QUESTIONS', { x: 0.9, y: 4.92, w: 5, h: 0.28, fontFace: F.S, fontSize: 14, color: C.blue, charSpacing: 1 }, a);
  rq.forEach(([k, t], i) => {
    const x = 0.9 + (i % 2) * 6.0, y = 5.35 + Math.floor(i / 2) * 0.72, b = ['fade', 950 + i * 100, 450];
    X.text(k, { x, y, w: 0.8, h: 0.6, fontFace: F.S, fontSize: 18, color: C.blue }, b);
    X.text(t, { x: x + 0.8, y, w: 4.95, h: 0.65, fontSize: 18 }, b);
  });
}

// ================================================================== 3. GAPS + BASE-PAPER TABLE
X.slide('NUMBERED', `[0:50 · Ahmed] Three gaps from the literature, with the papers that leave each one open.
Gap 1: detectors such as DriftLens, Rabanser's shift-detection study and the Lukats benchmark score whether drift is detected, never whether accuracy was lost.
Gap 2: accuracy estimators such as ATC and Kivimäki's confidence estimators are scored offline, and proactive Hoeffding trees assume immediate labels; nobody models when labels are released.
Gap 3: DriftVis and DDE explain drift descriptively and are evaluated by case study; their displays never record what was still unknown.
The table maps the three base papers, plus two key related works, to the gap columns. No row before ours has a dot under "delay modelled". IDM-Viz is the only row with all four; its limitation is that the evidence is synthetic-heavy with no analyst study.`);
sectionFrame('Identified gaps', 'Three gaps the base papers leave open');
{
  const gaps = [
    ['01', 'Alarms are never scored against harm', 'Open in: DriftLens · Rabanser \'19 · Lukats \'25'],
    ['02', 'Label delay is not modelled', 'Open in: ATC · Kivimäki \'25 · PHT'],
    ['03', 'Views never show what is still unknown', 'Open in: DriftVis · DDE · Hinder \'24'],
  ];
  gaps.forEach(([n, t, open], i) => {
    const y = 2.15 + i * 1.6, a = ['float', 300 + i * 150, 600];
    glass(0.6, y, 5.6, 1.38, a);
    X.text(n, { x: 0.82, y: y + 0.22, w: 0.88, h: 0.88, fontFace: F.M, fontSize: 22, color: i === 1 ? C.white : INK, align: 'center', valign: 'middle', shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.18, fill: { color: i === 1 ? C.blue : 'E3EAFF' } }, a);
    X.text(t, { x: 1.95, y: y + 0.12, w: 4.1, h: 0.62, fontFace: F.M, fontSize: 16, valign: 'bottom' }, a);
    X.text(open, { x: 1.95, y: y + 0.82, w: 4.1, h: 0.34, fontSize: 15, color: MUTED }, a);
  });
  const a = ['float', 450, 650];
  glass(6.5, 2.15, 6.233, 4.7, a);
  const cols = [['Harm-\nlinked', 'gap 1'], ['Models\ndelay', 'gap 2'], ['Shows\nunknowns', 'gap 3'], ['Label-\nfree', '']];
  const cx = j => 9.2 + j * 0.98;
  cols.forEach(([t, g], j) => {
    X.text(t, { x: cx(j) - 0.48, y: 2.28, w: 0.96, h: 0.52, fontFace: F.M, fontSize: 14, align: 'center', valign: 'bottom', lineSpacingMultiple: 0.95 }, a);
    if (g) X.text(g, { x: cx(j) - 0.48, y: 2.8, w: 0.96, h: 0.26, fontSize: 14, color: C.blue, align: 'center' }, a);
  });
  const rows = [
    ['BASE PAPERS'], ['DriftLens · Greco \'25', [0, 0, 1, 1]], ['DDE · Szűcs \'25', [0, 0, 1, 1]], ['PHT · Guerrero \'26', [1, 0, 0, 0]],
    ['OTHER KEY WORK'], ['ATC · Garg \'22', [1, 0, 0, 1]], ['DriftVis · Yang \'20', [0, 0, 1, 1]], ['IDM-Viz (ours)', [1, 1, 1, 1]],
  ];
  let y = 3.12;
  rows.forEach((r, i) => {
    const b = ['fade', 600 + i * 90, 400];
    if (!r[1]) { X.text(r[0], { x: 6.75, y: y + 0.02, w: 2.4, h: 0.26, fontFace: F.S, fontSize: 14, color: MUTED, charSpacing: 1 }, b); y += 0.3; return; }
    const ours = r[0].startsWith('IDM');
    if (ours) X.rect({ x: 6.65, y: y - 0.02, w: 5.95, h: 0.44, r: 0.14, fill: 'E3EAFF' }, b);
    X.text(r[0], { x: 6.8, y, w: 2.45, h: 0.4, fontFace: ours ? F.S : F.R, fontSize: 14, valign: 'middle' }, b);
    r[1].forEach((m, j) => m ? X.dot(cx(j), y + 0.2, 0.22, { fill: C.blue }, b) : X.dot(cx(j), y + 0.2, 0.18, { fill: C.white, line: C.grey2, lw: 1.5 }, b));
    y += 0.4;
  });
  X.line(6.75, 6.3, 12.48, 6.3, { color: C.line, w: 0.75 }, ['fade', 1300, 400]);
  X.dot(6.88, 6.53, 0.2, { fill: C.blue }, ['fade', 1300, 400]);
  X.text('addressed', { x: 7.05, y: 6.39, w: 1.3, h: 0.28, fontSize: 14, color: MUTED }, ['fade', 1300, 400]);
  X.dot(8.5, 6.53, 0.17, { fill: C.white, line: C.grey2, lw: 1.5 }, ['fade', 1300, 400]);
  X.text('not addressed in the evaluated setting', { x: 8.67, y: 6.39, w: 3.9, h: 0.28, fontSize: 14, color: MUTED }, ['fade', 1300, 400]);
}

// ================================================================== 4. METHODOLOGY DIAGRAM
X.slide('NUMBERED', `[0:45 · Ahmed] The methodology. Top row: data, preprocessing, our monitor, baselines, evaluation. All preprocessing (scaler, three-component PCA, isotonic correctness map) is fitted on history and then frozen.
The bottom row zooms into the monitor and reads left to right in time. A batch of 500 unlabelled rows arrives. Two channels run separately: the input channel (KS tests with Holm correction, a correlation-change statistic, a feature ranking) and the impact channel (isotonic-calibrated confidence, an exact Poisson-binomial 95% interval, a harm-concern score).
What is new, marked NEW: a label-release broker that only releases batch b's labels when b + d <= c, and scoring every channel against verified harm, meaning accuracy below the reference minus 0.05.`);
sectionFrame('Proposed methodology · 1 / 2', 'Two evidence channels, scored only against verified harm');
X.text([{ text: 'Since Phase 2  ', options: { fontFace: F.S, color: C.blue } }, { text: 'PCA replaces the autoencoder; label broker and dependence statistic added', options: { color: MUTED } }],
  { x: 0.6, y: 1.55, w: 12.1, h: 0.3, fontSize: 14 }, ['fade', 300, 500]);
{
  const steps = [['01', 'Data', '360 synthetic + 3 real streams'], ['02', 'Preprocess', 'fit on history, then frozen'], ['03', 'IDM-Viz', 'two channels + label broker'], ['04', 'Baselines', 'raw AC, ATC-style, KS-only'], ['05', 'Evaluation', 'vs verified harm']];
  const cx = i => 1.75 + i * 2.46;
  X.line(cx(0), 2.35, cx(4), 2.35, { color: C.grey2, w: 1.5 }, ['wipeR', 250, 900]);
  steps.forEach(([n, t, sub], i) => {
    const hl = i === 2, a = ['zoom', 350 + i * 150, 400];
    X.text(n, { x: cx(i) - 0.28, y: 2.07, w: 0.56, h: 0.56, fontFace: F.M, fontSize: 16, color: hl ? C.white : INK, align: 'center', valign: 'middle', shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.14, fill: { color: hl ? C.blue : 'E3EAFF' } }, a);
    X.text(t, { x: cx(i) - 1.2, y: 2.72, w: 2.4, h: 0.32, fontFace: F.S, fontSize: 16, align: 'center' }, ['fade', 450 + i * 150, 450]);
    X.text(sub, { x: cx(i) - 1.2, y: 3.04, w: 2.4, h: 0.32, fontSize: 14, color: MUTED, align: 'center' }, ['fade', 450 + i * 150, 450]);
  });
  X.line(cx(2), 3.42, cx(2), 3.72, { color: C.blue, w: 1.25, dash: 'sysDot' }, ['fade', 1050, 300]);
  const y0 = 3.75, h = 3.1, ar = { color: INK, w: 1.5, arrow: true }, a = i => ['float', 1100 + i * 160, 600];
  glass(0.6, y0, 2.0, h, a(0));
  X.text('Batch t', { x: 0.82, y: y0 + 0.22, w: 1.6, h: 0.34, fontFace: F.M, fontSize: 18 }, a(0));
  X.text('500 rows arrive; labels held back', { x: 0.82, y: y0 + 0.7, w: 1.65, h: 1.3, fontSize: 16, color: MUTED }, a(0));
  glass(3.0, y0, 3.95, 1.45, a(1));
  X.text('Input channel', { x: 3.22, y: y0 + 0.16, w: 3.5, h: 0.34, fontFace: F.M, fontSize: 18 }, a(1));
  X.text('KS + Holm · correlation change · feature ranking', { x: 3.22, y: y0 + 0.58, w: 3.55, h: 0.75, fontSize: 16, color: MUTED }, a(1));
  glass(3.0, y0 + 1.65, 3.95, 1.45, a(1), { tint: 'E8EDFF', ft: 10 });
  X.text('Impact channel', { x: 3.22, y: y0 + 1.81, w: 3.5, h: 0.34, fontFace: F.M, fontSize: 18 }, a(1));
  X.text('calibrated confidence · 95% interval · harm concern', { x: 3.22, y: y0 + 2.23, w: 3.55, h: 0.75, fontSize: 16 }, a(1));
  X.solid(7.35, y0, 2.6, h, C.accent, a(2));
  X.text('Label-release broker', { x: 7.57, y: y0 + 0.22, w: 2.2, h: 0.7, fontFace: F.M, fontSize: 18, color: C.white }, a(2));
  X.text('labels of batch b released only when b + d ≤ c', { x: 7.57, y: y0 + 1.0, w: 2.2, h: 1.2, fontSize: 16, color: C.inkSoft }, a(2));
  X.pill('NEW', 7.57, y0 + 2.45, { h: 0.38, w: 0.95, solid: true, fill: C.white, color: C.blue, font: F.S }, ['zoom', 1700, 400]);
  glass(10.35, y0, 2.383, h, a(3));
  X.text('Scored vs verified harm', { x: 10.57, y: y0 + 0.22, w: 2.0, h: 0.7, fontFace: F.M, fontSize: 18 }, a(3));
  X.text(`harm: accuracy below reference ${M} 0.05`, { x: 10.57, y: y0 + 1.0, w: 1.98, h: 1.2, fontSize: 16, color: MUTED }, a(3));
  X.pill('NEW', 10.57, y0 + 2.45, { h: 0.38, w: 0.95, solid: true, fill: C.blue, color: C.white, font: F.S }, ['zoom', 1850, 400]);
  X.line(2.6, y0 + 0.72, 3.0, y0 + 0.72, ar, ['wipeR', 1250, 300]);
  X.line(2.6, y0 + 2.37, 3.0, y0 + 2.37, ar, ['wipeR', 1250, 300]);
  X.line(6.95, y0 + 1.55, 7.35, y0 + 1.55, ar, ['wipeR', 1400, 300]);
  X.line(9.95, y0 + 1.55, 10.35, y0 + 1.55, ar, ['wipeR', 1560, 300]);
}

// ================================================================== 5. SETUP + CONDITION KEY
X.slide('NUMBERED', `[0:40 · Ahmed] The setup, and a key you will need for the results. In the synthetic streams we know exactly what changed and when, so harm is known by construction: 360 streams, 30 seeds per condition, 24 batches of 500 rows, change at batch 9.
Blue tags change the inputs: C1 shifts an unused feature, C2 a used one, C6 only the correlation between two features. Lavender tags change only the labelling rule, with inputs untouched: C3 flips it, C4 flips it gradually, C5 flips it and restores it. The X conditions repeat this on an XOR task.
Three real streams with their sources are on the right. Baselines, metrics and tests are at the bottom; all intervals come from a paired seed bootstrap with 2,000 replicates.`);
sectionFrame('Proposed methodology · 2 / 2', 'Setup: harm known by design, plus three real streams');
{
  const a = ['float', 250, 650];
  glass(0.6, 2.05, 6.9, 3.55, a);
  X.text('CONDITION KEY', { x: 0.85, y: 2.2, w: 3, h: 0.28, fontFace: F.S, fontSize: 14, color: C.blue, charSpacing: 1 }, a);
  X.text('synthetic, 30 seeds each; change at batch 9', { x: 3.2, y: 2.2, w: 4.1, h: 0.28, fontSize: 14, color: MUTED, align: 'right' }, a);
  // two clearly separated groups: inputs change (blue) vs only labels change (violet)
  const tagC = (c, x, y, fill, col, b) => X.text(c, { x, y, w: 0.62, h: 0.34, fontFace: F.S, fontSize: 14, color: col, align: 'center', valign: 'middle', shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.1, fill: { color: fill } }, b);
  const groups = [
    ['INPUTS CHANGE', C.blue, 'DCE5FF', C.blue, 0.85, [['C1', 'unused feature shifts'], ['C2', 'used feature shifts'], ['C6', 'only a correlation']]],
    ['ONLY LABELS CHANGE', '5B45B0', 'E6DEFA', '4B3A8C', 4.25, [['C3', 'label rule flips'], ['C4', 'flips gradually'], ['C5', 'flips, then restores']]],
  ];
  groups.forEach(([h, hc, fill, col, gx, rows], g) => {
    X.text(h, { x: gx, y: 2.62, w: 3.2, h: 0.28, fontFace: F.S, fontSize: 14, color: hc, charSpacing: 1 }, ['fade', 450 + g * 150, 400]);
    rows.forEach(([c, t], i) => {
      const y = 3.0 + i * 0.46, b = ['fade', 500 + g * 150 + i * 70, 400];
      tagC(c, gx, y, fill, col, b);
      X.text(t, { x: gx + 0.75, y, w: 2.45, h: 0.34, fontSize: 16, valign: 'middle' }, b);
    });
  });
  X.line(0.85, 4.48, 7.25, 4.48, { color: C.line, w: 0.75 }, ['fade', 900, 400]);
  tagC('C0', 0.85, 4.62, 'EFEFF4', INK, ['fade', 950, 400]);
  X.text('stationary reference (nothing changes)', { x: 1.6, y: 4.62, w: 5.5, h: 0.34, fontSize: 16, valign: 'middle' }, ['fade', 950, 400]);
  X.text('X0–X4 repeat this on an XOR task; X4 adds 35% label noise', { x: 0.85, y: 5.1, w: 6.4, h: 0.3, fontSize: 14, color: MUTED }, ['fade', 1000, 400]);

  const b = ['float', 400, 650];
  glass(7.8, 2.05, 4.933, 3.55, b);
  X.text('DATASETS', { x: 8.05, y: 2.2, w: 3, h: 0.28, fontFace: F.S, fontSize: 14, color: C.blue, charSpacing: 1 }, b);
  [['Synthetic · 360 streams', '4.32M rows · 4,000/2,000/2,000 split'], ['UCI gas sensor', 'UCI repo · 13,910 rows · cohort 1 trains'], ['ELEC2', 'OpenML 151 · 45,312 rows · time order'], ['NOAA weather', 'GSOD · 18,210 days · chronological split']].forEach(([n, t], i) => {
    const y = 2.6 + i * 0.72;
    X.text(n, { x: 8.05, y, w: 4.5, h: 0.3, fontFace: F.M, fontSize: 16 }, b);
    X.text(t, { x: 8.05, y: y + 0.3, w: 4.55, h: 0.3, fontSize: 14, color: MUTED }, b);
  });
  const c = ['fade', 900, 500];
  glass(0.6, 5.8, 12.133, 1.05, c, { r: 0.2 });
  [['Baselines', 'raw AC · ATC-style · constant · KS-only · ADWIN · refits'], ['Metrics', 'MAE · coverage · harm recall · detection · Brier, AUC'], ['Tests', 'paired seed bootstrap (2,000), 95% CI · Holm KS α = 0.05']].forEach(([k, t], i) => {
    const x = 0.85 + i * 4.05;
    X.text(k.toUpperCase(), { x, y: 5.92, w: 3.8, h: 0.26, fontFace: F.S, fontSize: 14, color: C.blue, charSpacing: 1 }, c);
    X.text(t, { x, y: 6.2, w: 3.85, h: 0.55, fontSize: 14 }, c);
  });
}

require('./results_img2')({ X, F, C, M, glass, resultFrame, footer });

// ================================================================== 13. CONCLUSION
X.slide('NUMBERED', `[0:30 · Umar] To conclude, one line per research question.
RQ1, answered: calibrated impact estimates accuracy accurately while the labelling rule holds, and the study also maps the one case no unlabelled monitor can see, a pure label-rule flip, where none of the 1,205 harmful batches can be flagged before labels arrive.
RQ2, answered: feature evidence finds what changed, with top-1 precision of at least 0.988; finding changed regions with clusters is the natural next step.
RQ3, next step: the aligned view is built and automatically checked for leaks; an analyst study is planned.
RQ4, promising: the pattern holds across two synthetic task families and on the UCI gas sensors; on ELEC2 the frozen estimate was already close (error 0.059), so recalibration had little to add.
Gaps 1 and 2 are closed and gap 3 is under way. Scope: controlled benchmarks with eight features and two learners, plus three real streams. Future work: more real streams with recorded label-arrival times, and an analyst study of the view.`);
sectionFrame('Conclusion and limitations', 'Judge a monitor by verified harm, not by its alarms');
{
  const rqs = [['RQ1', 'Answered', 'Accurate while the label rule holds; maps the case no monitor can see'], ['RQ2', 'Answered', 'Changed features found (P@1 ≥ 0.988); region clustering is the next step'],
    ['RQ3', 'Next step', 'Aligned view built and leak-checked; analyst study planned'], ['RQ4', 'Promising', 'Holds on 2 task families and UCI; ELEC2 was already close (0.059)']];
  rqs.forEach(([k, st, t], i) => {
    const y = 2.15 + i * 1.05, a = ['float', 300 + i * 130, 550], partly = st !== 'Next step';
    glass(0.6, y, 7.75, 0.9, a, { r: 0.2 });
    X.text(k, { x: 0.82, y: y + 0.27, w: 0.7, h: 0.36, fontFace: F.S, fontSize: 18, color: C.blue }, a);
    X.text(st, { x: 1.5, y: y + 0.24, w: 1.35, h: 0.42, fontFace: F.M, fontSize: 14, align: 'center', valign: 'middle', color: partly ? C.white : INK, shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.21, fill: { color: partly ? C.blue : C.zone } }, a);
    X.text(t, { x: 3.05, y: y + 0.1, w: 5.15, h: 0.7, fontSize: 16, valign: 'middle' }, a);
  });
  const a = ['float', 500, 650];
  X.solid(8.65, 2.15, 4.083, 2.0, C.accent, a);
  X.text([{ text: '2', options: { fontSize: 44 } }, { text: ' / 3 gaps closed', options: { fontSize: 22 } }], { x: 8.9, y: 2.22, w: 3.7, h: 0.75, fontFace: F.M, color: C.white, valign: 'bottom' }, a);
  [['✓', 'Alarms scored vs harm'], ['✓', 'Label delay modelled'], ['○', 'View built; user study next']].forEach(([m, t], i) => {
    X.text([{ text: m + '  ', options: { fontFace: F.S } }, { text: t }], { x: 8.9, y: 3.05 + i * 0.34, w: 3.7, h: 0.3, fontSize: 16, color: C.white }, ['fade', 800 + i * 120, 400]);
  });
  const b = ['float', 650, 650];
  glass(8.65, 4.35, 4.083, 2.5, b);
  X.text('SCOPE', { x: 8.9, y: 4.5, w: 3.6, h: 0.28, fontFace: F.S, fontSize: 14, color: C.blue, charSpacing: 1 }, b);
  X.text('Controlled benchmarks (8 features, 2 learners) plus 3 real streams', { x: 8.9, y: 4.8, w: 3.65, h: 0.7, fontSize: 16 }, b);
  X.text('FUTURE WORK', { x: 8.9, y: 5.6, w: 3.6, h: 0.28, fontFace: F.S, fontSize: 14, color: C.blue, charSpacing: 1 }, b);
  X.text('More real streams with label timings; an analyst study', { x: 8.9, y: 5.9, w: 3.65, h: 0.7, fontSize: 16 }, b);
}

// ================================================================== 14. QUESTIONS
X.slide('PLAIN', `[Q&A · both] Thank you; we are happy to take questions.
Likely questions:
- What do the error bars show? 95% paired seed-bootstrap percentile intervals, 2,000 replicates over 30 seeds; the grey bands on result 3 are the middle 95% of the 30 seeds.
- Why does the axis start at 0.2 on result 3? It is a line chart: position, not length, is compared. Every bar chart starts at zero.
- Why not a bar chart for result 1? The comparison is between methods on one metric with uncertainty; dots on a shared axis with intervals show that most precisely.
- Is the 95% interval a confidence guarantee? No: it is a plug-in Poisson-binomial interval; it covered only 9/21 NOAA, 23/55 ELEC2 and 0/9 UCI batches.
- Did you reproduce DriftLens or DDE? No; we use style-level counterparts on identical streams and quote their published numbers separately.
- Why is 73.8% the headline? It is the largest gain; we beat ATC-style in all four input-change conditions, and the slide shows them all.
- Why a scatter on result 2 and not the heatmap? The question is whether alarms track harm: a relationship between two variables, so a scatter with the "alarms = harm" diagonal answers it directly.
- Why dumbbells for the ablation instead of % bars? Each component serves a different metric; dumbbells keep every metric in its own units, so a change on a small base (8 to 4 seeds) is not exaggerated by rescaling.`);
// minimal closing slide: one word, one line, credits
X.text('Questions?', { x: 0.6, y: 2.0, w: 12.13, h: 1.9, fontFace: F.M, fontSize: 120, align: 'center', charSpacing: -3 }, ['float', 100, 900]);
X.text('An input alarm is not evidence of harm, and no alarm is not evidence of safety.',
  { x: 1.2, y: 4.05, w: 10.93, h: 0.5, fontFace: F.L, fontSize: 22, color: MUTED, align: 'center' }, ['fade', 600, 700]);
X.text('Ahmed Bilal Azhar  23I-2581     ·     Umar Behram  23I-2604',
  { x: 0.6, y: 6.3, w: 12.13, h: 0.32, fontSize: 16, color: MUTED, align: 'center' }, ['fade', 900, 600]);
X.text('github.com/ahmedbilalazhar/ml-data-drift-visualization',
  { x: 0.6, y: 6.68, w: 12.13, h: 0.3, fontSize: 14, color: C.faint, align: 'center' }, ['fade', 900, 600]);

// ------------------------------------------------------------------ write
(async () => {
  fs.mkdirSync(path.join(__dirname, 'build'), { recursive: true });
  const out = await injectAnimations(await pres.write({ outputType: 'nodebuffer' }), X.anim);
  fs.writeFileSync(path.join(__dirname, 'build', 'deck_raw.pptx'), out);
  console.log('slides:', X.anim.length, 'effects:', X.anim.map(a => a.length).join(','));
})().catch(e => { console.error(e); process.exit(1); });
