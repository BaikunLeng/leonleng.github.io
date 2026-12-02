import {passRates, randomSet, outcomes} from './model.mjs?v=2';

self.onmessage = ({data}) => {
  const {eta, rho, placement, strong, mix} = data;
  const n = eta.length;
  const rates = eta.map(e => passRates(e, rho));
  const byCount = new Map();
  const results = Array.from({length: 101}, (_,percent) => {
    const count = Math.round(n * percent / 100);
    if (!byCount.has(count)) {
      const flags = randomSet(n, count, placement, strong, mix);
      byCount.set(count, outcomes(rates, flags, rho));
    }
    return byCount.get(count);
  });
  self.postMessage(results);
};
