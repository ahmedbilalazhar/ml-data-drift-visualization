'use strict';
// Dumps every chart input (already loaded from the paper's data files and repo CSVs by data.js)
// to build/chartdata.json so the matplotlib charts use exactly the same numbers.
const fs = require('fs');
const path = require('path');
const D = require('./data');
const out = {
  heatmap: D.heatmap.map(r => r.map(c => ({ v: c.v, m: c.m }))), rows: D.ROWS,
  condFail: D.condFail, band: D.band, seedBand: D.seedBand, estCI: D.estCI,
  uci: D.uci, elec2: D.elec2, forecast: D.forecast, ablDet: D.ablDet, ablRules: D.ablRules, seedMAE: D.seedMAE,
};
fs.mkdirSync(path.join(__dirname, 'build', 'charts'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'build', 'chartdata.json'), JSON.stringify(out, null, 1));
console.log('wrote build/chartdata.json');
