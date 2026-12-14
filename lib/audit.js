import { db } from "./db";

// Record who did what. Pass a transaction client as `tx` to log atomically.
export function log(user, action, entity, entityId, detail, tx = db) {
  return tx.auditLog.create({
    data: {
      userId: user?.id ?? null,
      action,
      entity,
      entityId: entityId == null ? null : String(entityId),
      detail: detail == null ? null : typeof detail === "string" ? detail : JSON.stringify(detail),
    },
  });
}
