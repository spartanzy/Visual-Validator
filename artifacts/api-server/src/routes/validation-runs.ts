import { Router, type IRouter } from "express";
import { getDb } from "../lib/db";
import { logger } from "../lib/logger";
import {
  ListValidationRunsResponse,
  GetValidationRunResponse,
  GetValidationRunParams,
  CreateValidationRunBody,
  ListValidationResultsParams,
  ListValidationResultsResponse,
  DeleteValidationRunParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function toRun(row: Record<string, unknown>) {
  return {
    id: row.id,
    runName: row.run_name,
    status: row.status,
    startedAt: row.started_at,
    completedAt: row.completed_at ?? null,
    summaryJson: row.summary_json ?? null,
  };
}

function toResult(row: Record<string, unknown>) {
  return {
    id: row.id,
    runId: row.run_id,
    pageMappingId: row.page_mapping_id ?? null,
    journeyId: row.journey_id ?? null,
    checkType: row.check_type,
    status: row.status,
    detailsJson: row.details_json ?? null,
    screenshotPathsJson: row.screenshot_paths_json ?? null,
    diffImagePath: row.diff_image_path ?? null,
    suggestedDefectTitle: row.suggested_defect_title ?? null,
    suggestedDefectDescription: row.suggested_defect_description ?? null,
  };
}

router.get("/validation-runs", async (_req, res): Promise<void> => {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM validation_runs ORDER BY id DESC").all() as Record<string, unknown>[];
  res.json(ListValidationRunsResponse.parse(rows.map(toRun)));
});

router.post("/validation-runs", async (req, res): Promise<void> => {
  const parsed = CreateValidationRunBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const db = getDb();
  const row = db.prepare(
    "INSERT INTO validation_runs (run_name, status) VALUES (?, 'pending') RETURNING *"
  ).get(parsed.data.runName) as Record<string, unknown>;
  const runId = row.id as number;
  res.status(201).json(GetValidationRunResponse.parse(toRun(row)));
  setImmediate(() => simulateRun(runId, parsed.data.pageMappingIds ?? null, parsed.data.journeyIds ?? null));
});

router.get("/validation-runs/:id", async (req, res): Promise<void> => {
  const params = GetValidationRunParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const db = getDb();
  const row = db.prepare("SELECT * FROM validation_runs WHERE id=?").get(params.data.id) as Record<string, unknown> | undefined;
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(GetValidationRunResponse.parse(toRun(row)));
});

router.delete("/validation-runs/:id", async (req, res): Promise<void> => {
  const params = DeleteValidationRunParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const db = getDb();
  db.prepare("DELETE FROM validation_runs WHERE id=?").run(params.data.id);
  res.sendStatus(204);
});

router.get("/validation-runs/:id/results", async (req, res): Promise<void> => {
  const params = ListValidationResultsParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const db = getDb();
  const rows = db.prepare("SELECT * FROM validation_results WHERE run_id=? ORDER BY id").all(params.data.id) as Record<string, unknown>[];
  res.json(ListValidationResultsResponse.parse(rows.map(toResult)));
});

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function simulateRun(runId: number, _pageMappingIds: string | null, _journeyIds: string | null): Promise<void> {
  const db = getDb();
  db.prepare("UPDATE validation_runs SET status='running' WHERE id=?").run(runId);
  logger.info({ runId }, "Mock validation run started");

  await sleep(2000);

  const pageMappings = db.prepare("SELECT * FROM page_mappings ORDER BY id LIMIT 5").all() as Record<string, unknown>[];
  const journeys = db.prepare("SELECT * FROM journeys WHERE is_destructive=0 ORDER BY id LIMIT 3").all() as Record<string, unknown>[];

  type CheckConfig = { checkType: string; status: string; defectTitle: string | null; defectDesc: string | null };
  const checkTypes: CheckConfig[] = [
    { checkType: "visual", status: Math.random() > 0.3 ? "pass" : "fail", defectTitle: "Visual regression detected", defectDesc: "Pixel diff exceeds 5% threshold on this page" },
    { checkType: "functional", status: Math.random() > 0.2 ? "pass" : "warning", defectTitle: null, defectDesc: null },
    { checkType: "console", status: Math.random() > 0.4 ? "pass" : "fail", defectTitle: "Console errors detected", defectDesc: "Uncaught TypeError in page initialisation" },
    { checkType: "api", status: Math.random() > 0.2 ? "pass" : "warning", defectTitle: null, defectDesc: null },
    { checkType: "accessibility", status: Math.random() > 0.3 ? "pass" : "warning", defectTitle: null, defectDesc: null },
  ];

  let total = 0, pass = 0, fail = 0, warning = 0;

  for (const pm of pageMappings) {
    for (const check of checkTypes) {
      const status = ["pass", "fail", "warning"][Math.floor(Math.random() * 3)] as string;
      const isActualFail = status === "fail";
      const isActualWarn = status === "warning";
      db.prepare(
        "INSERT INTO validation_results (run_id, page_mapping_id, check_type, status, suggested_defect_title, suggested_defect_description) VALUES (?,?,?,?,?,?)"
      ).run(
        runId, pm.id, check.checkType, status,
        isActualFail ? check.defectTitle : null,
        isActualFail ? check.defectDesc : null
      );
      total++;
      if (status === "pass") pass++;
      else if (isActualFail) fail++;
      else if (isActualWarn) warning++;
      await sleep(100);
    }
  }

  for (const j of journeys) {
    const status = ["pass", "pass", "fail"][Math.floor(Math.random() * 3)] as string;
    db.prepare(
      "INSERT INTO validation_results (run_id, journey_id, check_type, status) VALUES (?,?,'functional',?)"
    ).run(runId, j.id, status);
    total++;
    if (status === "pass") pass++;
    else fail++;
    await sleep(200);
  }

  const passRate = total > 0 ? Math.round((pass / total) * 100) : 0;
  const summaryJson = JSON.stringify({ total, pass, fail, warning, passRate });
  db.prepare(
    "UPDATE validation_runs SET status='completed', completed_at=datetime('now'), summary_json=? WHERE id=?"
  ).run(summaryJson, runId);
  logger.info({ runId, total, pass, fail }, "Mock validation run completed");
}

export default router;
