const buckets = new Map();

export function rateLimiter({ windowMs = 1000, limit = 20 } = {}) {
  return (req, res, next) => {
    const key = `${req.headers["x-api-key"] || "anon"}:${req.path}`;
    const now = Date.now();
    const cur = buckets.get(key) || [];
    const recent = cur.filter((t) => now - t < windowMs);
    if (recent.length >= limit) return res.status(429).json({ error: "RATE_LIMITED" });
    recent.push(now);
    buckets.set(key, recent);
    next();
  };
}
