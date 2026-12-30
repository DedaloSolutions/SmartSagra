import { Router } from "express";
import { CategoryController } from "../controllers";
import { parseMultipart, verifyRole, verifyToken } from "../middlewares";

const router = Router();

router.get('/list', verifyToken('accessToken'), verifyRole('User', 'Cashier', 'Administrator'), CategoryController.getList);
router.get('/list/:page', verifyToken('accessToken'), verifyRole('User', 'Cashier', 'Administrator'), CategoryController.getList);
router.get('/:id', verifyToken('accessToken'), verifyRole('Administrator'), CategoryController.get);
router.post('/', parseMultipart, verifyToken('accessToken'), verifyRole('Administrator'), CategoryController.insert);
router.patch('/order', verifyToken('accessToken'), verifyRole('Administrator'), CategoryController.updateOrder);
router.patch('/:id', parseMultipart, verifyToken('accessToken'), verifyRole('Administrator'), CategoryController.update);
router.delete('/:id', verifyToken('accessToken'), verifyRole('Administrator'), CategoryController.delete);

export default router;