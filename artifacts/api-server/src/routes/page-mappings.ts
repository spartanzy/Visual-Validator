import { Router, type IRouter } from "express";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import { getDb } from "../lib/db";
import {
  ListPageMappingsResponse,
  GetPageMappingResponse,
  GetPageMappingParams,
  CreatePageMappingBody,
  UpdatePageMappingParams,
  UpdatePageMappingBody,
  UpdatePageMappingResponse,
  DeletePageMappingParams,
} from "@workspace/api-zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, "../../../uploads/designs");

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

const router: IRouter = Router();

function toPM(row: Record<string, unknown>) {
  return {
    id: row.id,
    moduleName: row.module_name,
    pageName: row.page_name,
    stagePath: row.stage_path,
    qaPath: row.qa_path,
    viewport: row.viewport ?? null,
    designScreenshotPath: row.design_screenshot_path ?? null,
    notes: row.notes ?? null,
  };
}

router.get("/page-mappings", async (_req, res): Promise<void> => {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM page_mappings ORDER BY id").all() as Record<string, unknown>[];
  res.json(ListPageMappingsResponse.parse(rows.map(toPM)));
});

router.post("/page-mappings", async (req, res): Promise<void> => {
  const parsed = CreatePageMappingBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const db = getDb();
  const row = db.prepare(
    "INSERT INTO page_mappings (module_name, page_name, stage_path, qa_path, viewport, notes) VALUES (?,?,?,?,?,?) RETURNING *"
  ).get(
    parsed.data.moduleName, parsed.data.pageName, parsed.data.stagePath, parsed.data.qaPath,
    parsed.data.viewport ?? "1280x720", parsed.data.notes ?? null
  ) as Record<string, unknown>;
  res.status(201).json(GetPageMappingResponse.parse(toPM(row)));
});

router.get("/page-mappings/:id", async (req, res): Promise<void> => {
  const params = GetPageMappingParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const db = getDb();
  const row = db.prepare("SELECT * FROM page_mappings WHERE id=?").get(params.data.id) as Record<string, unknown> | undefined;
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(GetPageMappingResponse.parse(toPM(row)));
});

router.patch("/page-mappings/:id", async (req, res): Promise<void> => {
  const params = UpdatePageMappingParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const parsed = UpdatePageMappingBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const db = getDb();
  const e = db.prepare("SELECT * FROM page_mappings WHERE id=?").get(params.data.id) as Record<string, unknown> | undefined;
  if (!e) { res.status(404).json({ error: "Not found" }); return; }
  const updated = db.prepare(
    "UPDATE page_mappings SET module_name=?, page_name=?, stage_path=?, qa_path=?, viewport=?, design_screenshot_path=?, notes=? WHERE id=? RETURNING *"
  ).get(
    parsed.data.moduleName ?? e.module_name,
    parsed.data.pageName ?? e.page_name,
    parsed.data.stagePath ?? e.stage_path,
    parsed.data.qaPath ?? e.qa_path,
    parsed.data.viewport ?? e.viewport,
    parsed.data.designScreenshotPath ?? e.design_screenshot_path,
    parsed.data.notes ?? e.notes,
    params.data.id
  ) as Record<string, unknown>;
  res.json(UpdatePageMappingResponse.parse(toPM(updated)));
});

router.delete("/page-mappings/:id", async (req, res): Promise<void> => {
  const params = DeletePageMappingParams.safeParse({ id: Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const db = getDb();
  db.prepare("DELETE FROM page_mappings WHERE id=?").run(params.data.id);
  res.sendStatus(204);
});

router.post("/page-mappings/:id/upload-design", upload.single("screenshot"), async (req, res): Promise<void> => {
  const id = Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
  const db = getDb();
  const existing = db.prepare("SELECT * FROM page_mappings WHERE id=?").get(id) as Record<string, unknown> | undefined;
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  if (!req.file) { res.status(400).json({ error: "No file uploaded" }); return; }
  const filePath = `/api/uploads/designs/${req.file.filename}`;
  db.prepare("UPDATE page_mappings SET design_screenshot_path=? WHERE id=?").run(filePath, id);
  const updated = db.prepare("SELECT * FROM page_mappings WHERE id=?").get(id) as Record<string, unknown>;
  res.json(toPM(updated));
});

export default router;
