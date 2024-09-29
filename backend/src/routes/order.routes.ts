import { Router } from "express";
import { OrderController } from "../controllers";
import { verifyToken } from "../middlewares";

const router = Router();

router.get('/list', OrderController.getList);
router.get('/list/:page', OrderController.getList);
router.get('/:id', OrderController.get);
router.post('/', OrderController.insert);
router.patch('/:id', OrderController.update);
router.delete('/:id', OrderController.delete);

export default router;