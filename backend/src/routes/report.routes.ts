import { Router } from "express";
import { ReportController } from "../controllers";
import { verifyRole, verifyToken } from "../middlewares";

const router = Router();

router.get('/', verifyToken('accessToken'), verifyRole('Administrator'), ReportController.get);

export default router;
