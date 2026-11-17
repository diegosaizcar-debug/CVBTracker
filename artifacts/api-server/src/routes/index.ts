import { Router, type IRouter } from "express";
import competitionRouter from "./competition";
import healthRouter from "./health";

const router: IRouter = Router();

router.use(healthRouter);
router.use(competitionRouter);

export default router;
