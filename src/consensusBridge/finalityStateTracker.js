const states = new Map();

export const FINALITY_STATES = Object.freeze({
  PENDING: "PENDING",
  ADMITTED: "ADMITTED",
  VOTING: "VOTING",
  FINAL: "FINAL",
  REJECTED: "REJECTED",
});

export const finalityStateTracker = {
  set(eventId, state, metadata = {}) { states.set(eventId, { state, updatedAt: new Date().toISOString(), ...metadata }); },
  get(eventId) { return states.get(eventId) || { state: FINALITY_STATES.PENDING }; },
  isFinal(eventId) { return this.get(eventId).state === FINALITY_STATES.FINAL; },
};
