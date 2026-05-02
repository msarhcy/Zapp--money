import { Router } from "express";
import { authorize } from "../middleware/auth.js";
import { createAccount, getAccountsForUser } from "../../accounts/accountService.js";
import { grantPermission } from "../../accounts/accountPermissions.js";

export function accountsRoutes() {
  const r = Router();
  r.get("/", authorize("READ"), async (req, res) => {
    const rows = await getAccountsForUser(req.actor.id);
    res.json({ accounts: rows });
  });
  r.post("/", authorize("SERVICE"), async (req, res) => {
    const acc = await createAccount({ ownerUserId: req.actor.id, type: req.body.type, currency: req.body.currency });
    await grantPermission({ accountId: acc.id, userId: req.actor.id, role: "OWNER" });
    res.json({ account: acc });
  });
  return r;
}
