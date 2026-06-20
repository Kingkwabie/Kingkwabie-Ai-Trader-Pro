import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import replitAuthRouter from "./replit-auth.js";
import marketsRouter from "./markets.js";
import dashboardRouter from "./dashboard.js";
import depositsRouter from "./deposits.js";
import withdrawalsRouter from "./withdrawals.js";
import botsRouter from "./bots.js";
import transactionsRouter from "./transactions.js";
import tradingRouter from "./trading.js";
import settingsRouter from "./settings.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(replitAuthRouter);
router.use("/auth", authRouter);
router.use("/markets", marketsRouter);
router.use("/dashboard", dashboardRouter);
router.use("/deposits", depositsRouter);
router.use("/withdrawals", withdrawalsRouter);
router.use("/bots", botsRouter);
router.use("/transactions", transactionsRouter);
router.use("/trading", tradingRouter);
router.use("/settings", settingsRouter);

export default router;
