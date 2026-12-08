// Fixed lists used by filters, the admin form and country pages.
const CATS = {
  ball: 'Ball Valves', gate: 'Gate Valves', globe: 'Globe Valves', check: 'Check Valves', butterfly: 'Butterfly Valves',
  plug: 'Plug & Diaphragm', strainer: 'Strainers', control: 'Control & Automated', safety: 'Safety & Steam', parts: 'Actuators & Parts'
};
const MATS = { CS: 'Carbon Steel', SS: 'Stainless Steel', AS: 'Alloy Steel', DSS: 'Duplex / Super Duplex', LTCS: 'Low Temp. Carbon Steel', BR: 'Bronze / NAB', DI: 'Cast / Ductile Iron' };
const OPS = { manual: 'Manual (Lever / Handwheel)', gear: 'Gear Operated', pneumatic: 'Pneumatic', electric: 'Electric' };
const INDS = { oil: 'Oil & Gas', chem: 'Chemical & Petrochem', power: 'Power & Steam', lng: 'LNG & Cryogenic', water: 'Water & Desalination', mining: 'Mining & Slurry', marine: 'Marine' };
const SVCS = { forged: 'Forged (API 602)', cryogenic: 'Cryogenic', automated: 'Automated', wear: 'Slurry / Wear', firesafe: 'Fire-Safe', hp: 'High Pressure' };
const CLASSES = ['150', '300', '600', '800', '900', '1500', '2500', 'PN10–40'];
const BLOG_CATS = ['Guide', 'Technical', 'Product', 'Company News', 'Industry'];

function inch(v) {
  const whole = Math.floor(v), frac = Math.round((v - whole) * 8) / 8;
  const F = { 0.125: '1/8', 0.25: '1/4', 0.375: '3/8', 0.5: '1/2', 0.625: '5/8', 0.75: '3/4', 0.875: '7/8' };
  if (!frac) return whole + '"';
  return (whole ? whole + '-' : '') + F[frac] + '"';
}
const fmtSize = s => (s[1] ? `${inch(s[0])} – ${inch(s[1])}` : 'Universal');

module.exports = { CATS, MATS, OPS, INDS, SVCS, CLASSES, BLOG_CATS, inch, fmtSize };
