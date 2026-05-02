const counters = new Map();
const gauges = new Map();
const histograms = new Map();

function key(name, labels = {}) {
  return `${name}:${JSON.stringify(labels)}`;
}

export const metrics = {
  inc(name, value = 1, labels = {}) {
    const k = key(name, labels);
    counters.set(k, (counters.get(k) || 0) + value);
  },
  set(name, value, labels = {}) {
    gauges.set(key(name, labels), value);
  },
  observe(name, value, labels = {}) {
    const k = key(name, labels);
    const cur = histograms.get(k) || { count: 0, sum: 0, min: Number.POSITIVE_INFINITY, max: 0 };
    cur.count += 1;
    cur.sum += value;
    cur.min = Math.min(cur.min, value);
    cur.max = Math.max(cur.max, value);
    histograms.set(k, cur);
  },
  snapshot() {
    return { counters: Object.fromEntries(counters), gauges: Object.fromEntries(gauges), histograms: Object.fromEntries(histograms) };
  },
};
