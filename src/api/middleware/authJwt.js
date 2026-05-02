import { auth } from "../../auth.js";

export function authJwt(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const secret = process.env.JWT_SECRET;

  if (secret && token) {
    try {
      const payload = JSON.parse(Buffer.from(token.split(".")[1] || "", "base64url").toString("utf8"));
      if (payload?.exp && Date.now() / 1000 > payload.exp) {
        return res.status(401).json({ success: false, error: "JWT_EXPIRED" });
      }
      req.user = payload;
      return next();
    } catch {
      return res.status(401).json({ success: false, error: "INVALID_JWT" });
    }
  }

  return auth(req, res, next);
}
