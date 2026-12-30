import { Router } from "express";
import { PaymentController } from "../controllers";
import { verifyRole, verifyToken } from "../middlewares";

const router = Router();

router.get('/list/:page', verifyToken('accessToken'), verifyRole('Cashier', 'Administrator'), PaymentController.getList);
router.get('/today', verifyToken('accessToken'), verifyRole('Cashier', 'Administrator'), PaymentController.getToday);
router.get('/refunds', verifyToken('accessToken'), verifyRole('Cashier', 'Administrator'), PaymentController.getRefunds);
router.post('/:id/cancel', verifyToken('accessToken'), verifyRole('Cashier', 'Administrator'), PaymentController.cancel);

export default router;
