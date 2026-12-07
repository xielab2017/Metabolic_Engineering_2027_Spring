/** Deterministic teaching models. Units and assumptions are stated at the call site. */
export const DEFAULT_FBA = Object.freeze({
  variables: ['b', 'p'],
  coefficients: [[1, 1], [2, 1], [1, 2]],
  bounds: [10, 14, 18],
  objective: [0, 1]
});
function finite(value, name) {
  if (!Number.isFinite(Number(value))) throw new RangeError(name + ' must be finite');
  return Number(value);
}
function nonnegative(value, name) {
  const x = finite(value, name);
  if (x < 0) throw new RangeError(name + ' must be nonnegative');
  return x;
}
function positive(value, name) {
  const x = finite(value, name);
  if (x <= 0) throw new RangeError(name + ' must be positive');
  return x;
}
export function tryMetrics(titer, time, substrate) {
  return { titer: nonnegative(titer, 'titer'), rate: nonnegative(titer, 'titer') / positive(time, 'time'), yield: nonnegative(titer, 'titer') / positive(substrate, 'substrate') };
}
export function energyCharge(atp, adp, amp) {
  const a = nonnegative(atp, 'ATP'), d = nonnegative(adp, 'ADP'), m = nonnegative(amp, 'AMP');
  return a + d + m === 0 ? null : (a + 0.5 * d) / (a + d + m);
}
export function twoStep(k1 = 1, k2 = 1, s0 = 10) {
  k1 = positive(k1, 'k1'); k2 = positive(k2, 'k2'); s0 = nonnegative(s0, 'S0');
  return { intermediate: k1 * s0 / (k1 + k2), flux: k1 * k2 * s0 / (k1 + k2), c1: k2 / (k1 + k2), c2: k1 / (k1 + k2) };
}
export const STOICHIOMETRY = [[1, -1, 0, 0, 0, -1], [0, 1, -1, 0, -1, 0], [0, 0, 1, -1, 0, 1]];
export function stoichResidual(v) {
  if (!Array.isArray(v) || v.length !== 6) throw new RangeError('six fluxes required');
  v = v.map((x) => finite(x, 'flux'));
  return STOICHIOMETRY.map(row => row.reduce((s, c, j) => s + c * v[j], 0));
}
export function fbaVertices(substrateCap = 10) {
  const cap = nonnegative(substrateCap, 'substrate cap');
  const rows = [[1, 1, cap], [2, 1, 14], [1, 2, 18], [1, 0, 0], [0, 1, 0]];
  const feasible = (x, y) => x >= -1e-9 && y >= -1e-9 && x + y <= cap + 1e-9 && 2 * x + y <= 14 + 1e-9 && x + 2 * y <= 18 + 1e-9;
  const out = [];
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const [a, b, c] = rows[i], [d, e, f] = rows[j], det = a * e - b * d;
    if (Math.abs(det) < 1e-12) continue;
    const x = (c * e - b * f) / det, y = (a * f - c * d) / det;
    if (feasible(x, y) && !out.some(p => Math.hypot(p[0] - x, p[1] - y) < 1e-8)) out.push([Math.max(0, x), Math.max(0, y)]);
  }
  const center = out.reduce((a, p) => [a[0] + p[0] / out.length, a[1] + p[1] / out.length], [0, 0]);
  return out.sort((a, b) => Math.atan2(a[1] - center[1], a[0] - center[0]) - Math.atan2(b[1] - center[1], b[0] - center[0]));
}
export function optimizeFba(substrateCap = 10, objective = [0, 1]) {
  if (!Array.isArray(objective) || objective.length !== 2) throw new RangeError('two objective coefficients required');
  const c = objective.map(v => finite(v, 'objective'));
  const vertices = fbaVertices(substrateCap);
  const value = Math.max(...vertices.map(p => p[0] * c[0] + p[1] * c[1]));
  const optima = vertices.filter(p => Math.abs(p[0] * c[0] + p[1] * c[1] - value) < 1e-8);
  return { value, optima, vertices };
}
export function fvaProduct(fraction = 0.95, substrateCap = 10) {
  fraction = nonnegative(fraction, 'growth fraction');
  if (fraction > 1) throw new RangeError('fraction must not exceed one');
  const growth = optimizeFba(substrateCap, [1, 0]).value;
  const b = growth * fraction;
  return [0, Math.max(0, Math.min(substrateCap - b, 14 - 2 * b, (18 - b) / 2))];
}
export function recoveryChain(fermentationYield = 0.4, fractions = [0.95, 0.9, 0.92], substrateKg = 100) {
  const y = nonnegative(fermentationYield, 'fermentation yield'), s = nonnegative(substrateKg, 'substrate');
  if (!Array.isArray(fractions)) throw new RangeError('recovery fractions required');
  const stages = [s * y];
  let recovery = 1;
  for (const f0 of fractions) {
    const f = nonnegative(f0, 'recovery');
    if (f > 1) throw new RangeError('recovery must not exceed one');
    recovery *= f; stages.push(stages.at(-1) * f);
  }
  return { recovery, yield: y * recovery, product: s * y * recovery, stages };
}
export function capacity(enzymeUmolPerG, kcatPerS, activeFraction = 1) {
  const f = nonnegative(activeFraction, 'active fraction');
  if (f > 1) throw new RangeError('active fraction must not exceed one');
  return nonnegative(enzymeUmolPerG, 'enzyme') * nonnegative(kcatPerS, 'kcat') * 3.6 * f;
}
export function hill(x, k = 50, n = 3, ymin = 200, ymax = 2000) {
  x = nonnegative(x, 'input'); k = positive(k, 'K'); n = positive(n, 'n');
  ymin = finite(ymin, 'ymin'); ymax = finite(ymax, 'ymax');
  if (ymax < ymin) throw new RangeError('ymax must be at least ymin');
  const occupancy = x === 0 ? 0 : 1 / (1 + Math.pow(k / x, n));
  return ymin + (ymax - ymin) * occupancy;
}
export function pointConcentration(q = 10, diffusion = 1e-10, radiusM = 1e-8) {
  return nonnegative(q, 'molecules/s') / (4 * Math.PI * positive(diffusion, 'D') * positive(radiusM, 'radius') * 6.02214076e23) * 1e6;
}
export function carbonElectronAudit(biomass = 0.5, product = 1.746, acetate = 0.06, co2 = 1.02, oxygen = 0.98, glucose = 3.33) {
  [biomass, product, acetate, co2, oxygen].forEach(x => nonnegative(x, 'output'));
  positive(glucose, 'glucose');
  return { carbon: (biomass + product + acetate + co2) / glucose * 100, electron: (4.2 * biomass + 4 * product + 4 * acetate + 4 * oxygen) / (4 * glucose) * 100 };
}
export function zPrime(sdPositive = 1.8, sdNegative = 0.6, positiveMean = 38, negativeMean = 2) {
  return 1 - 3 * (nonnegative(sdPositive, 'positive SD') + nonnegative(sdNegative, 'negative SD')) / positive(Math.abs(finite(positiveMean, 'positive mean') - finite(negativeMean, 'negative mean')), 'mean separation');
}
export function transportEnergy(logRatio, charge = 0, protonCoupled = false, temperature = 298, potentialV = -0.15, deltaPH = 1) {
  const rt = 8.314462618e-3 * positive(temperature, 'temperature');
  return rt * Math.LN10 * finite(logRatio, 'log concentration ratio') + charge * 96.48533212 * finite(potentialV, 'membrane potential') +
    (protonCoupled ? -rt * Math.LN10 * finite(deltaPH, 'pH difference') + 96.48533212 * potentialV : 0);
}
