import { Router } from "express";
import { GroupController } from "../controllers";
import { verifyToken } from "../middlewares";

const router = Router();

router.get('/list', GroupController.getList);
router.get('/list/:page', GroupController.getList);
router.get('/:id', GroupController.get);
router.post('/', GroupController.insert);
router.patch('/:id', GroupController.update);
router.delete('/:id', GroupController.delete);

export default router;