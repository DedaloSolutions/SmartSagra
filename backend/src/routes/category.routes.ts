import { Router } from "express";
import { CategoryController } from "../controllers";
import { parseMultipart, verifyToken } from "../middlewares";

const router = Router();

router.get('/list', CategoryController.getList);
router.get('/list/:page', CategoryController.getList);
router.get('/:id', CategoryController.get);
router.post('/', parseMultipart, CategoryController.insert);
router.patch('/:id', parseMultipart, CategoryController.update);
router.delete('/:id', CategoryController.delete);

export default router;