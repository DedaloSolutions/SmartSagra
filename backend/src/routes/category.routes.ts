import { Router } from "express";
import { CategoryController } from "../controllers";
import { parseMultipart, verifyRole, verifyToken } from "../middlewares";

const router = Router();

router.get('/list', verifyToken('accessToken'), verifyRole('Cashier'), CategoryController.getList);
router.get('/list/:page', verifyToken('accessToken'), verifyRole('Cashier'), CategoryController.getList);
router.get('/:id', verifyToken('accessToken'), verifyRole('Cashier'), CategoryController.get);
router.post('/', parseMultipart, verifyToken('accessToken'), verifyRole('Cashier'), CategoryController.insert);
router.patch('/:id', parseMultipart, verifyToken('accessToken'), verifyRole('Cashier'), CategoryController.update);
router.delete('/:id', verifyToken('accessToken'), verifyRole('Cashier'), CategoryController.delete);

export default router;