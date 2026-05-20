import { Router, type IRouter } from "express";
import { getDb } from "../lib/db";
import {
  ListCredentialsResponse,
  CreateCredentialBody,
  UpdateCredentialParams,
  UpdateCredentialBody,
  UpdateCredentialResponse,
  DeleteCredentialParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function toCred(row: Record<string, unknown>) {
  return {
    id: row.id,
    environmentId: row.environment_id,
    username: row.username,
    passwordReferenceOnly: row.password_reference_only ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get("/credentials", async (_req, res): Promise<void> => {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM credentials ORDER BY id").all() as Record<string, unknown>[];
  res.json(ListCredentialsResponse.parse(rows.map(toCred)));
});

router.post("/credentials", async (req, res): Promise<void> => {
  const parsed = CreateCredentialBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const db = getDb();
  const row = db.prepare(
    "INSERT INTO credentials (environment_id, username, password_reference_only) VALUES (?,?,?) RETURNING *"
  ).get(
    parsed.data.environmentId,
    parsed.data.username,
    parsed.data.passwordReferenceOnly ?? null
  ) as Record<string, unknown>;
  res.status(201).json(toCred(row));
});

router.patch("/credentials/:id", async (req, res): Promise<void> => {
  const params = UpdateCredentialParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const parsed = UpdateCredentialBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const db = getDb();
  const existing = db.prepare("SELECT * FROM credentials WHERE id=?").get(params.data.id) as Record<string, unknown> | undefined;
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const updated = db.prepare(
    "UPDATE credentials SET username=?, password_reference_only=?, updated_at=datetime('now') WHERE id=? RETURNING *"
  ).get(
    parsed.data.username ?? existing.username,
    parsed.data.passwordReferenceOnly ?? existing.password_reference_only,
    params.data.id
  ) as Record<string, unknown>;
  res.json(UpdateCredentialResponse.parse(toCred(updated)));
});

router.delete("/credentials/:id", async (req, res): Promise<void> => {
  const params = DeleteCredentialParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const db = getDb();
  db.prepare("DELETE FROM credentials WHERE id=?").run(params.data.id);
  res.sendStatus(204);
});

export default router;
