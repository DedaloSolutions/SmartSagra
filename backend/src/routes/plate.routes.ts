import { Router } from "express";
import { PlateController } from "../controllers";
import { parseMultipart, verifyToken } from "../middlewares";

const router = Router();

router.get('/list', PlateController.getList);
router.get('/list/:page', PlateController.getList);
router.get('/:id', PlateController.get);
router.post('/', parseMultipart, PlateController.insert);
router.patch('/:id', parseMultipart, PlateController.update);
router.delete('/:id', PlateController.delete);

export default router;