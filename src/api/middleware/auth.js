const ROLES = ["ADMIN", "OPERATOR", "SERVICE", "READ_ONLY"];

const rolePermissions = {
  ADMIN: ["*"],
  OPERATOR: ["READ", "REPLAY", "CONTROL_RECOVER", "SETTLEMENT_PROCESS"],
  SERVICE: ["TRANSACTION_CREATE", "READ"],
  READ_ONLY: ["READ"],
};

export function requireAuth(req, res, next) {
  const apiKey = req.headers["x-api-key"];
  const role = req.headers["x-role"];
  if (!apiKey || !role || !ROLES.includes(role)) return res.status(401).json({ error: "UNAUTHORIZED" });
  req.actor = { id: apiKey, role };
  next();
}

export function authorize(permission) {
  return (req, res, next) => {
    const role = req.actor?.role;
    const perms = rolePermissions[role] || [];
    if (!perms.includes("*") && !perms.includes(permission)) return res.status(403).json({ error: "FORBIDDEN" });
    next();
  };
}
