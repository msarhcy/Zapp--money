function deterministicMerge(base = {}, incoming = {}) {
  const merged = { ...base };
  for (const key of Object.keys(incoming).sort()) {
    if (merged[key] === undefined) merged[key] = incoming[key];
    else if (JSON.stringify(incoming[key]) === JSON.stringify(merged[key])) merged[key] = incoming[key];
    else merged[key] = [merged[key], incoming[key]].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))[0];
  }
  return merged;
}

export class MeshStateSynchronizer {
  constructor() { this.globalState = {}; }
  syncRegionalState(region, state) { this.globalState[region] = deterministicMerge(this.globalState[region], state); return this.globalState[region]; }
  reconcileAll(regionalStates = {}) {
    let combined = {};
    for (const region of Object.keys(regionalStates).sort()) combined = deterministicMerge(combined, regionalStates[region]);
    return combined;
  }
}

export const meshStateSynchronizer = new MeshStateSynchronizer();
