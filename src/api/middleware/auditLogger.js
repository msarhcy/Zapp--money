import { appendAuditTrail } from "../../finance/auditTrail.js";

export function auditLogger(actionResolver) {
  return async (req, res, next) => {
    const oldJson = res.json.bind(res);
    res.json = async (body) => {
      await appendAuditTrail({
        traceId: req.traceId || null,
        transactionId: req.params?.id || req.body?.transactionId || null,
        action: actionResolver(req),
        beforeState: {},
        afterState: { statusCode: res.statusCode, body },
        actor: req.actor?.id || "unknown",
      });
      return oldJson(body);
    };
    next();
  };
}
