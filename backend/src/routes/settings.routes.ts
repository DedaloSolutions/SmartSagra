import { Router } from "express";
import { SettingsController } from "../controllers";
import { verifyRole, verifyToken } from "../middlewares";

const router = Router();

router.get('/', verifyToken('accessToken'), SettingsController.get);
router.patch('/', verifyToken('accessToken'), verifyRole('Administrator'), SettingsController.update);

export default router;
