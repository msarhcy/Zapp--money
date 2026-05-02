const state = {
  cutoverMode: "SHADOW_MODE",
  trafficPercent: 0,
  metrics: { mismatch: 0, total: 0, divergence: 0, failures: 0, latencyMs: [] },
};

export const globalStateStore = {
  get: () => state,
  set: (patch = {}) => Object.assign(state, patch),
  setMode: (mode) => { state.cutoverMode = mode; },
  setTrafficPercent: (percent) => { state.trafficPercent = Math.max(0, Math.min(100, Number(percent || 0))); },
  addMetric: (name, value = 1) => { state.metrics[name] = (state.metrics[name] || 0) + value; },
};
