import { Router, type IRouter } from "express";
import { getDb } from "../lib/db";
import {
  ListEnvironmentsResponse,
  GetEnvironmentResponse,
  GetEnvironmentParams,
  CreateEnvironmentBody,
  UpdateEnvironmentParams,
  UpdateEnvironmentBody,
  UpdateEnvironmentResponse,
  DeleteEnvironmentParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function toEnv(row: Record<string, unknown>) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    baseUrl: row.base_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get("/environments", async (req, res): Promise<void> => {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM environments ORDER BY id").all() as Record<string, unknown>[];
  res.json(ListEnvironmentsResponse.parse(rows.map(toEnv)));
});

router.post("/environments", async (req, res): Promise<void> => {
  const parsed = CreateEnvironmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const db = getDb();
  const row = db.prepare(
    "INSERT INTO environments (name, type, base_url) VALUES (?,?,?) RETURNING *"
  ).get(parsed.data.name, parsed.data.type, parsed.data.baseUrl) as Record<string, unknown>;
  res.status(201).json(GetEnvironmentResponse.parse(toEnv(row)));
});

router.get("/environments/:id", async (req, res): Promise<void> => {
  const params = GetEnvironmentParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const db = getDb();
  const row = db.prepare("SELECT * FROM environments WHERE id=?").get(params.data.id) as Record<string, unknown> | undefined;
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(GetEnvironmentResponse.parse(toEnv(row)));
});

router.patch("/environments/:id", async (req, res): Promise<void> => {
  const params = UpdateEnvironmentParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const parsed = UpdateEnvironmentBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const db = getDb();
  const existing = db.prepare("SELECT * FROM environments WHERE id=?").get(params.data.id) as Record<string, unknown> | undefined;
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const updated = db.prepare(
    "UPDATE environments SET name=?, type=?, base_url=?, updated_at=datetime('now') WHERE id=? RETURNING *"
  ).get(
    parsed.data.name ?? existing.name,
    parsed.data.type ?? existing.type,
    parsed.data.baseUrl ?? existing.base_url,
    params.data.id
  ) as Record<string, unknown>;
  res.json(UpdateEnvironmentResponse.parse(toEnv(updated)));
});

router.delete("/environments/:id", async (req, res): Promise<void> => {
  const params = DeleteEnvironmentParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const db = getDb();
  db.prepare("DELETE FROM environments WHERE id=?").run(params.data.id);
  res.sendStatus(204);
});

export default router;
