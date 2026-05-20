import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";
import { logger } from "./logger";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.resolve(__dirname, "../../qa-validator.db");

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (_db) return _db;
  _db = new Database(DB_PATH);
  _db.pragma("journal_mode = WAL");
  _db.pragma("foreign_keys = ON");
  initSchema(_db);
  seedData(_db);
  logger.info({ path: DB_PATH }, "SQLite database initialised");
  return _db;
}

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS environments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('stage','qa')),
      base_url TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS credentials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      environment_id INTEGER NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
      username TEXT NOT NULL,
      password_reference_only TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS page_mappings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module_name TEXT NOT NULL,
      page_name TEXT NOT NULL,
      stage_path TEXT NOT NULL,
      qa_path TEXT NOT NULL,
      viewport TEXT DEFAULT '1280x720',
      design_screenshot_path TEXT,
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS journeys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      module_name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      steps_json TEXT,
      expected_results_json TEXT,
      is_destructive INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS validation_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','running','completed','failed')),
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT,
      summary_json TEXT
    );

    CREATE TABLE IF NOT EXISTS validation_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER NOT NULL REFERENCES validation_runs(id) ON DELETE CASCADE,
      page_mapping_id INTEGER REFERENCES page_mappings(id),
      journey_id INTEGER REFERENCES journeys(id),
      check_type TEXT NOT NULL CHECK(check_type IN ('visual','functional','accessibility','console','api')),
      status TEXT NOT NULL CHECK(status IN ('pass','fail','warning')),
      details_json TEXT,
      screenshot_paths_json TEXT,
      diff_image_path TEXT,
      suggested_defect_title TEXT,
      suggested_defect_description TEXT
    );

    CREATE TABLE IF NOT EXISTS generated_test_cases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_type TEXT,
      source_id INTEGER,
      title TEXT NOT NULL,
      preconditions TEXT,
      steps TEXT,
      expected_result TEXT,
      priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low','medium','high','critical')),
      type TEXT NOT NULL DEFAULT 'manual' CHECK(type IN ('manual','gherkin','playwright')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      diff_threshold_percent REAL NOT NULL DEFAULT 5.0,
      screenshot_viewport TEXT NOT NULL DEFAULT '1280x720',
      timeout_ms INTEGER NOT NULL DEFAULT 30000,
      block_production_urls INTEGER NOT NULL DEFAULT 1,
      default_read_only INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const settingsCount = (db.prepare("SELECT COUNT(*) as c FROM settings").get() as { c: number }).c;
  if (settingsCount === 0) {
    db.prepare("INSERT INTO settings (diff_threshold_percent, screenshot_viewport, timeout_ms, block_production_urls, default_read_only) VALUES (5.0, '1280x720', 30000, 1, 1)").run();
  }
}

function seedData(db: Database.Database): void {
  const envCount = (db.prepare("SELECT COUNT(*) as c FROM environments").get() as { c: number }).c;
  if (envCount > 0) return;

  db.prepare(`INSERT INTO environments (name, type, base_url) VALUES ('Stage Environment', 'stage', 'https://stage.example.com')`).run();
  db.prepare(`INSERT INTO environments (name, type, base_url) VALUES ('QA Environment', 'qa', 'https://qa.example.com')`).run();

  const stageEnvId = (db.prepare("SELECT id FROM environments WHERE type='stage' LIMIT 1").get() as { id: number }).id;
  const qaEnvId = (db.prepare("SELECT id FROM environments WHERE type='qa' LIMIT 1").get() as { id: number }).id;

  db.prepare(`INSERT INTO credentials (environment_id, username, password_reference_only) VALUES (?, 'qa-tester@example.com', '••••••••')`).run(stageEnvId);
  db.prepare(`INSERT INTO credentials (environment_id, username, password_reference_only) VALUES (?, 'qa-tester@example.com', '••••••••')`).run(qaEnvId);

  const pageMappings = [
    ["Auth", "Login Page", "/login", "/login", "1280x720", "Primary login flow — email/password"],
    ["Auth", "Registration", "/register", "/register", "1280x720", "New user registration"],
    ["Dashboard", "Home Dashboard", "/dashboard", "/app/dashboard", "1280x720", "Main dashboard with KPI cards"],
    ["Products", "Product Listing", "/products", "/app/products", "1280x720", "Paginated product catalogue"],
    ["Products", "Product Detail", "/products/1", "/app/products/1", "1280x720", "Single product detail view"],
    ["Checkout", "Cart", "/cart", "/app/cart", "1280x720", "Shopping cart page"],
    ["Account", "Profile Settings", "/account/settings", "/app/settings/profile", "1280x720", "User profile editor"],
  ];
  for (const [mod, page, sp, qp, vp, notes] of pageMappings) {
    db.prepare(`INSERT INTO page_mappings (module_name, page_name, stage_path, qa_path, viewport, notes) VALUES (?,?,?,?,?,?)`).run(mod, page, sp, qp, vp, notes);
  }

  const journeys = [
    ["Login Flow", "Auth", "Verify user can log in with valid credentials and is redirected to dashboard", JSON.stringify(["Navigate to /login", "Enter valid email", "Enter valid password", "Click Sign In button", "Verify redirect to dashboard"]), JSON.stringify(["User is authenticated", "Dashboard page loads", "User name visible in header"]), 0],
    ["Add to Cart", "Products", "Verify product can be added to cart and cart count updates", JSON.stringify(["Navigate to /products", "Click on first product", "Click Add to Cart", "Check cart icon count"]), JSON.stringify(["Cart count increments by 1", "Toast confirmation appears", "Product appears in cart"]), 0],
    ["Profile Update", "Account", "Verify user can update profile details", JSON.stringify(["Navigate to /account/settings", "Update display name", "Click Save Changes"]), JSON.stringify(["Success toast shown", "Name updated in header", "Changes persist on refresh"]), 0],
    ["Delete Account (DESTRUCTIVE)", "Account", "Verify account deletion flow works correctly", JSON.stringify(["Navigate to /account/settings", "Click Delete Account", "Confirm deletion"]), JSON.stringify(["Account deleted", "Redirected to homepage", "Cannot log back in"]), 1],
  ];
  for (const [name, mod, desc, steps, expected, destructive] of journeys) {
    db.prepare(`INSERT INTO journeys (name, module_name, description, steps_json, expected_results_json, is_destructive) VALUES (?,?,?,?,?,?)`).run(name, mod, desc, steps, expected, destructive);
  }

  const runId = (db.prepare(`INSERT INTO validation_runs (run_name, status, started_at, completed_at, summary_json) VALUES ('Sprint 42 Validation', 'completed', datetime('now', '-1 hour'), datetime('now', '-30 minutes'), '{"total":14,"pass":10,"fail":3,"warning":1}') RETURNING id`).get() as { id: number }).id;

  const pageMappingRows = db.prepare("SELECT id FROM page_mappings").all() as { id: number }[];
  const mockResults: [number, string, string, string | null, string | null][] = [
    [pageMappingRows[0]?.id ?? 1, "visual", "pass", null, null],
    [pageMappingRows[0]?.id ?? 1, "functional", "pass", null, null],
    [pageMappingRows[1]?.id ?? 2, "visual", "fail", "Login button colour mismatch — #0057FF vs #0040CC", "Login button primary colour does not match approved Figma design (sprint-42-login.fig). Expected #0057FF, received #0040CC."],
    [pageMappingRows[1]?.id ?? 2, "functional", "warning", "Registration form validation differs from Stage", null],
    [pageMappingRows[2]?.id ?? 3, "visual", "pass", null, null],
    [pageMappingRows[2]?.id ?? 3, "console", "fail", "2 console errors detected", "Uncaught TypeError: Cannot read properties of undefined (reading 'id') at Dashboard.tsx:42"],
    [pageMappingRows[3]?.id ?? 4, "visual", "warning", "Diff 6.3% — above 5% threshold", null],
    [pageMappingRows[3]?.id ?? 4, "api", "pass", null, null],
  ];
  for (const [pmId, checkType, status, defectTitle, defectDesc] of mockResults) {
    db.prepare(`INSERT INTO validation_results (run_id, page_mapping_id, check_type, status, suggested_defect_title, suggested_defect_description) VALUES (?,?,?,?,?,?)`).run(runId, pmId, checkType, status, defectTitle, defectDesc);
  }

  const testCases = [
    ["Verify login with valid credentials redirects to dashboard", "manual", "high", "page", pageMappingRows[0]?.id ?? 1, "User exists in system\nUser is on login page", "1. Navigate to /login\n2. Enter valid email address\n3. Enter valid password\n4. Click 'Sign In' button", "User is redirected to dashboard within 2 seconds"],
    ["Verify login error message for invalid credentials", "manual", "high", "page", pageMappingRows[0]?.id ?? 1, "User is on login page", "1. Navigate to /login\n2. Enter invalid email\n3. Enter incorrect password\n4. Click 'Sign In' button", "Error message displayed: 'Invalid credentials'. User remains on login page."],
    ["Login page visual baseline check", "playwright", "medium", "page", pageMappingRows[0]?.id ?? 1, "QA environment is running\nApproved Figma screenshot uploaded", "1. Navigate to QA /login\n2. Take full-page screenshot\n3. Compare against approved design baseline", "Pixel diff is below 5% threshold"],
    ["Verify product listing loads all items", "gherkin", "medium", "page", pageMappingRows[3]?.id ?? 4, "User is authenticated\nProducts exist in database", "Given I am on the products page\nWhen the page fully loads\nThen I should see a list of products\nAnd each product should display name and price", "Products are displayed correctly"],
  ];
  for (const [title, type, priority, srcType, srcId, pre, steps, expected] of testCases) {
    db.prepare(`INSERT INTO generated_test_cases (title, type, priority, source_type, source_id, preconditions, steps, expected_result) VALUES (?,?,?,?,?,?,?,?)`).run(title, type, priority, srcType, srcId, pre, steps, expected);
  }

  const run2Id = (db.prepare(`INSERT INTO validation_runs (run_name, status, started_at, completed_at, summary_json) VALUES ('Sprint 43 Smoke Test', 'completed', datetime('now', '-2 days'), datetime('now', '-2 days', '+45 minutes'), '{"total":7,"pass":7,"fail":0,"warning":0}') RETURNING id`).get() as { id: number }).id;
  for (const pm of pageMappingRows.slice(0, 3)) {
    db.prepare(`INSERT INTO validation_results (run_id, page_mapping_id, check_type, status) VALUES (?,?,'visual','pass')`).run(run2Id, pm.id);
    db.prepare(`INSERT INTO validation_results (run_id, page_mapping_id, check_type, status) VALUES (?,?,'functional','pass')`).run(run2Id, pm.id);
  }
  db.prepare(`INSERT INTO validation_results (run_id, page_mapping_id, check_type, status) VALUES (?,'1','accessibility','pass')`).run(run2Id);

  const run3Id = (db.prepare(`INSERT INTO validation_runs (run_name, status, started_at) VALUES ('Sprint 44 Full Regression', 'running', datetime('now', '-5 minutes')) RETURNING id`).get() as { id: number }).id;
  logger.info({ runId, run2Id, run3Id }, "Seed data inserted");
}
