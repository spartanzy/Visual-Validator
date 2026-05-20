import { Router, type IRouter } from "express";
import { getDb } from "../lib/db";
import {
  GetSettingsResponse,
  UpdateSettingsBody,
  UpdateSettingsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

function toSettings(row: Record<string, unknown>) {
  return {
    id: row.id,
    diffThresholdPercent: row.diff_threshold_percent,
    screenshotViewport: row.screenshot_viewport,
    timeoutMs: row.timeout_ms,
    blockProductionUrls: row.block_production_urls,
    defaultReadOnly: row.default_read_only,
    updatedAt: row.updated_at,
  };
}

router.get("/settings", async (_req, res): Promise<void> => {
  const db = getDb();
  const row = db.prepare("SELECT * FROM settings LIMIT 1").get() as Record<string, unknown>;
  res.json(GetSettingsResponse.parse(toSettings(row)));
});

router.put("/settings", async (req, res): Promise<void> => {
  const parsed = UpdateSettingsBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const db = getDb();
  const e = db.prepare("SELECT * FROM settings LIMIT 1").get() as Record<string, unknown>;
  const updated = db.prepare(
    "UPDATE settings SET diff_threshold_percent=?, screenshot_viewport=?, timeout_ms=?, block_production_urls=?, default_read_only=?, updated_at=datetime('now') WHERE id=? RETURNING *"
  ).get(
    parsed.data.diffThresholdPercent ?? e.diff_threshold_percent,
    parsed.data.screenshotViewport ?? e.screenshot_viewport,
    parsed.data.timeoutMs ?? e.timeout_ms,
    parsed.data.blockProductionUrls ?? e.block_production_urls,
    parsed.data.defaultReadOnly ?? e.default_read_only,
    e.id
  ) as Record<string, unknown>;
  res.json(UpdateSettingsResponse.parse(toSettings(updated)));
});

export default router;
