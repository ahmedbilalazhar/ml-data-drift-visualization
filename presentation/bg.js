'use strict';
// Renders the Aurora gradient backgrounds (2560 x 1440 PNG) used by the slide masters.
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const OUT = path.join(__dirname, 'build');

function aurora(c) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="1440">
  <defs><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="190"/></filter></defs>
  <rect width="2560" height="1440" fill="#F7F6FB"/>
  <g filter="url(#b)">
    <ellipse cx="420" cy="260" rx="700" ry="420" fill="${c[0]}"/>
    <ellipse cx="2250" cy="330" rx="620" ry="480" fill="${c[1]}"/>
    <ellipse cx="1900" cy="1300" rx="820" ry="420" fill="${c[2]}"/>
    <ellipse cx="300" cy="1350" rx="600" ry="360" fill="${c[3]}"/>
  </g></svg>`;
}
const BG = { hero: path.join(OUT, 'bg_aurora.png'), soft: path.join(OUT, 'bg_aurora_soft.png') };

async function make() {
  fs.mkdirSync(OUT, { recursive: true });
  await sharp(Buffer.from(aurora(['#D9D2FF', '#FFD9C4', '#C9E6FF', '#D4F3E4']))).png().toFile(BG.hero);
  // content slides: lighter, and the warm blob moved away from the title zone (bottom-right)
  const soft = aurora(['#E9E5FF', '#E3EEFF', '#FBE9E0', '#E4F5EE'])
    .replace('cx="2250" cy="330"', 'cx="2300" cy="420"').replace('cx="1900" cy="1300"', 'cx="2050" cy="1350"');
  await sharp(Buffer.from(soft)).png().toFile(BG.soft);
  return BG;
}
module.exports = { BG, make };
if (require.main === module) make().then(() => console.log('backgrounds written'));
