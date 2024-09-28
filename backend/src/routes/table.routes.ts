import { Router } from "express";
import { TableController } from "../controllers";
import { verifyToken } from "../middlewares";

const router = Router();

router.get('/list', TableController.getList);
router.get('/list/:page', TableController.getList);
router.get('/:id', TableController.get);
router.post('/', TableController.insert);
router.patch('/:id', TableController.update);
router.delete('/:id', TableController.delete);

export default router;