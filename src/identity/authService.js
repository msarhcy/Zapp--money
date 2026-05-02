import crypto from "crypto";
import { getUserByEmail } from "./userService.js";
import { createSession } from "./sessionService.js";

const SECRET = process.env.JWT_SECRET || "dev-secret";

function b64(obj) { return Buffer.from(JSON.stringify(obj)).toString("base64url"); }
function sign(payload) {
  const header = b64({ alg: "HS256", typ: "JWT" });
  const body = b64(payload);
  const sig = crypto.createHmac("sha256", SECRET).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

export function verifyToken(token) {
  const [h,p,s] = String(token || "").split(".");
  if (!h || !p || !s) return null;
  const expected = crypto.createHmac("sha256", SECRET).update(`${h}.${p}`).digest("base64url");
  if (expected !== s) return null;
  const payload = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
  if (payload.exp < Date.now()) return null;
  return payload;
}

export async function login(email, password) {
  const user = await getUserByEmail(email);
  if (!user || user.status !== "ACTIVE") throw new Error("INVALID_LOGIN");
  if (user.password_hash && user.password_hash !== crypto.createHash("sha256").update(password).digest("hex")) throw new Error("INVALID_LOGIN");
  const session = await createSession(user.id);
  const token = sign({ sub: user.id, role: "SERVICE", exp: Date.now() + 3600000 });
  return { token, refreshToken: session.refreshToken, sessionId: session.id };
}
