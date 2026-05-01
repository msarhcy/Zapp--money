const systemTotals = new Map();
const userTotals = new Map();

const MAX_DAILY_SYSTEM_MOVEMENT = Number(process.env.MAX_DAILY_SYSTEM_MOVEMENT || 1_000_000);
const MAX_PER_USER_MOVEMENT = Number(process.env.MAX_PER_USER_MOVEMENT || 100_000);

function dayKey() {
  return new Date().toISOString().slice(0, 10);
}

export const riskGovernor = {
  canExecute(decision) {
    const amount = Number(decision?.amount || 0);
    const user = decision?.from || decision?.entityId || "unknown";
    const key = dayKey();

    const systemMoved = systemTotals.get(key) || 0;
    const userKey = `${key}:${user}`;
    const userMoved = userTotals.get(userKey) || 0;

    if (systemMoved + amount > MAX_DAILY_SYSTEM_MOVEMENT) {
      return { ok: false, reason: "MAX_DAILY_SYSTEM_MOVEMENT_EXCEEDED" };
    }

    if (userMoved + amount > MAX_PER_USER_MOVEMENT) {
      return { ok: false, reason: "MAX_PER_USER_MOVEMENT_EXCEEDED" };
    }

    return { ok: true, reason: "OK" };
  },

  registerExecution(decision) {
    const amount = Number(decision?.amount || 0);
    const user = decision?.from || decision?.entityId || "unknown";
    const key = dayKey();
    const userKey = `${key}:${user}`;
    systemTotals.set(key, (systemTotals.get(key) || 0) + amount);
    userTotals.set(userKey, (userTotals.get(userKey) || 0) + amount);
  },
};
