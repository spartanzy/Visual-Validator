import { Router, type IRouter } from "express";
import { getDb } from "../lib/db";
import { GetDashboardSummaryResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const db = getDb();

  const totalRuns = (db.prepare("SELECT COUNT(*) as c FROM validation_runs").get() as { c: number }).c;
  const totalPageMappings = (db.prepare("SELECT COUNT(*) as c FROM page_mappings").get() as { c: number }).c;
  const totalJourneys = (db.prepare("SELECT COUNT(*) as c FROM journeys").get() as { c: number }).c;
  const totalEnvironments = (db.prepare("SELECT COUNT(*) as c FROM environments").get() as { c: number }).c;
  const totalTestCases = (db.prepare("SELECT COUNT(*) as c FROM generated_test_cases").get() as { c: number }).c;

  const completedRuns = db.prepare(
    "SELECT summary_json FROM validation_runs WHERE status='completed' AND summary_json IS NOT NULL"
  ).all() as { summary_json: string }[];

  let passRate = 0;
  if (completedRuns.length > 0) {
    let totalResults = 0, totalPass = 0;
    for (const run of completedRuns) {
      const summary = JSON.parse(run.summary_json) as { total?: number; pass?: number };
      totalResults += summary.total ?? 0;
      totalPass += summary.pass ?? 0;
    }
    passRate = totalResults > 0 ? Math.round((totalPass / totalResults) * 100) : 0;
  }

  const recentRunRows = db.prepare(
    "SELECT * FROM validation_runs ORDER BY id DESC LIMIT 5"
  ).all() as Record<string, unknown>[];
  const recentRuns = recentRunRows.map(r => ({
    id: r.id,
    runName: r.run_name,
    status: r.status,
    startedAt: r.started_at,
    completedAt: r.completed_at ?? null,
    summaryJson: r.summary_json ?? null,
  }));

  res.json(GetDashboardSummaryResponse.parse({
    totalRuns,
    passRate,
    totalPageMappings,
    totalJourneys,
    totalEnvironments,
    totalTestCases,
    recentRuns,
  }));
});

export default router;
