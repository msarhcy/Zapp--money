export const GOVERNANCE_MODE = {
  STRICT: "STRICT",
  SIMULATION: "SIMULATION",
};

let currentMode = GOVERNANCE_MODE.STRICT;

export function setGovernanceMode(mode) {
  currentMode = mode;
}

export function getGovernanceMode() {
  return currentMode;
}