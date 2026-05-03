/* =========================================================
   ZAPP GLOBAL MESH CORE
   (Routing + Discovery + Execution Layer)
========================================================= */

/**
 * Initialize mesh state
 */
export function initMesh() {
  return {
    status: "ACTIVE",
    nodes: [],
    routes: [],
  };
}

/* =========================================================
   ROUTE DISCOVERY
========================================================= */

/**
 * Finds the best route between nodes
 * (Phase 9: intelligent financial routing)
 */
export function findBestRoute({ from, to, amount = 0 } = {}) {
  if (!from || !to) {
    return {
      ok: false,
      reason: "INVALID_ROUTE_PARAMS",
    };
  }

  // 🔹 Minimal deterministic routing (safe default)
  const route = {
    path: [from, to],
    hops: 1,
    confidence: 0.95,
    estimatedCost: amount * 0.001, // 0.1% fee simulation
    latencyMs: 50,
  };

  return {
    ok: true,
    route,
  };
}

/* =========================================================
   ROUTE VALIDATION
========================================================= */

export function validateRoute(route = {}) {
  if (!route.path || route.path.length < 2) {
    return { ok: false, reason: "INVALID_PATH" };
  }

  if (route.hops > 5) {
    return { ok: false, reason: "TOO_MANY_HOPS" };
  }

  if (route.confidence < 0.5) {
    return { ok: false, reason: "LOW_CONFIDENCE" };
  }

  return { ok: true };
}

/* =========================================================
   ROUTE EXECUTION (SIMULATED / SAFE)
========================================================= */

export async function executeRoute(route = {}, payload = {}) {
  if (!route?.path) {
    return { ok: false, reason: "NO_ROUTE" };
  }

  // Simulate async execution (Phase 6/7 compatible)
  return {
    ok: true,
    txId: `mesh_${Date.now()}`,
    route,
    payload,
  };
}

/* =========================================================
   NODE REGISTRY (for future expansion)
========================================================= */

const nodes = new Map();

export function registerNode(node) {
  if (!node?.id) return;

  nodes.set(node.id, {
    ...node,
    registeredAt: Date.now(),
  });
}

export function getNode(id) {
  return nodes.get(id);
}

export function getAllNodes() {
  return Array.from(nodes.values());
}