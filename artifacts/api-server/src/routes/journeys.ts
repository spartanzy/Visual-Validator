import { Router, type IRouter } from "express";
import { getDb } from "../lib/db";
import {
  ListJourneysResponse,
  GetJourneyResponse,
  GetJourneyParams,
  CreateJourneyBody,
  UpdateJourneyParams,
  UpdateJourneyBody,
  UpdateJourneyResponse,
  DeleteJourneyParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function toJourney(row: Record<string, unknown>) {
  return {
    id: row.id,
    name: row.name,
    moduleName: row.module_name,
    description: row.description,
    stepsJson: row.steps_json ?? null,
    expectedResultsJson: row.expected_results_json ?? null,
    isDestructive: row.is_destructive,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get("/journeys", async (_req, res): Promise<void> => {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM journeys ORDER BY id").all() as Record<string, unknown>[];
  res.json(ListJourneysResponse.parse(rows.map(toJourney)));
});

router.post("/journeys", async (req, res): Promise<void> => {
  const parsed = CreateJourneyBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const db = getDb();
  const row = db.prepare(
    "INSERT INTO journeys (name, module_name, description, steps_json, expected_results_json, is_destructive) VALUES (?,?,?,?,?,?) RETURNING *"
  ).get(
    parsed.data.name, parsed.data.moduleName, parsed.data.description,
    parsed.data.stepsJson ?? null, parsed.data.expectedResultsJson ?? null,
    parsed.data.isDestructive ?? 0
  ) as Record<string, unknown>;
  res.status(201).json(GetJourneyResponse.parse(toJourney(row)));
});

router.get("/journeys/:id", async (req, res): Promise<void> => {
  const params = GetJourneyParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const db = getDb();
  const row = db.prepare("SELECT * FROM journeys WHERE id=?").get(params.data.id) as Record<string, unknown> | undefined;
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(GetJourneyResponse.parse(toJourney(row)));
});

router.patch("/journeys/:id", async (req, res): Promise<void> => {
  const params = UpdateJourneyParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const parsed = UpdateJourneyBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const db = getDb();
  const e = db.prepare("SELECT * FROM journeys WHERE id=?").get(params.data.id) as Record<string, unknown> | undefined;
  if (!e) { res.status(404).json({ error: "Not found" }); return; }
  const updated = db.prepare(
    "UPDATE journeys SET name=?, module_name=?, description=?, steps_json=?, expected_results_json=?, is_destructive=?, updated_at=datetime('now') WHERE id=? RETURNING *"
  ).get(
    parsed.data.name ?? e.name,
    parsed.data.moduleName ?? e.module_name,
    parsed.data.description ?? e.description,
    parsed.data.stepsJson ?? e.steps_json,
    parsed.data.expectedResultsJson ?? e.expected_results_json,
    parsed.data.isDestructive ?? e.is_destructive,
    params.data.id
  ) as Record<string, unknown>;
  res.json(UpdateJourneyResponse.parse(toJourney(updated)));
});

router.delete("/journeys/:id", async (req, res): Promise<void> => {
  const params = DeleteJourneyParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const db = getDb();
  db.prepare("DELETE FROM journeys WHERE id=?").run(params.data.id);
  res.sendStatus(204);
});

export default router;
