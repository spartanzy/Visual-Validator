import { Router, type IRouter } from "express";
import { getDb } from "../lib/db";
import {
  ListGeneratedTestCasesResponse,
  CreateGeneratedTestCaseBody,
  DeleteGeneratedTestCaseParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function toCase(row: Record<string, unknown>) {
  return {
    id: row.id,
    sourceType: row.source_type ?? null,
    sourceId: row.source_id ?? null,
    title: row.title,
    preconditions: row.preconditions ?? null,
    steps: row.steps ?? null,
    expectedResult: row.expected_result ?? null,
    priority: row.priority,
    type: row.type,
    createdAt: row.created_at,
  };
}

router.get("/generated-test-cases", async (_req, res): Promise<void> => {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM generated_test_cases ORDER BY id DESC").all() as Record<string, unknown>[];
  res.json(ListGeneratedTestCasesResponse.parse(rows.map(toCase)));
});

router.post("/generated-test-cases", async (req, res): Promise<void> => {
  const parsed = CreateGeneratedTestCaseBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const db = getDb();
  const row = db.prepare(
    "INSERT INTO generated_test_cases (title, type, priority, source_type, source_id, preconditions, steps, expected_result) VALUES (?,?,?,?,?,?,?,?) RETURNING *"
  ).get(
    parsed.data.title, parsed.data.type, parsed.data.priority,
    parsed.data.sourceType ?? null, parsed.data.sourceId ?? null,
    parsed.data.preconditions ?? null, parsed.data.steps ?? null,
    parsed.data.expectedResult ?? null
  ) as Record<string, unknown>;
  res.status(201).json(toCase(row));
});

router.delete("/generated-test-cases/:id", async (req, res): Promise<void> => {
  const params = DeleteGeneratedTestCaseParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const db = getDb();
  db.prepare("DELETE FROM generated_test_cases WHERE id=?").run(params.data.id);
  res.sendStatus(204);
});

export default router;
