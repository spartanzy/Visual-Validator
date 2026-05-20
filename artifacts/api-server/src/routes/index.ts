import { Router, type IRouter } from "express";
import healthRouter from "./health";
import environmentsRouter from "./environments";
import credentialsRouter from "./credentials";
import pageMappingsRouter from "./page-mappings";
import journeysRouter from "./journeys";
import validationRunsRouter from "./validation-runs";
import testCasesRouter from "./test-cases";
import settingsRouter from "./settings";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(environmentsRouter);
router.use(credentialsRouter);
router.use(pageMappingsRouter);
router.use(journeysRouter);
router.use(validationRunsRouter);
router.use(testCasesRouter);
router.use(settingsRouter);
router.use(dashboardRouter);

export default router;
