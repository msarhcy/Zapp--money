const API_KEY = process.env.API_KEY;

export function auth(req, res, next) {
  const key = req.headers["x-api-key"];

  if (!API_KEY || !key || key !== API_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  next();
}
