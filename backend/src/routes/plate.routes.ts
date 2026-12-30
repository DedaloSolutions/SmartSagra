import { Router } from "express";
import { PlateController } from "../controllers";
import { parseMultipart, verifyRole, verifyToken } from "../middlewares";

const router = Router();

router.get('/list', verifyToken('accessToken'), PlateController.getList);
router.get('/list/:page', verifyToken('accessToken'), PlateController.getList);
router.get('/:id', verifyToken('accessToken'), PlateController.get);
router.get('/:id/picture', verifyToken('accessToken'), PlateController.getPicture);
router.post('/', parseMultipart, verifyToken('accessToken'), verifyRole('Administrator'), PlateController.insert);
router.patch('/order', verifyToken('accessToken'), verifyRole('Administrator'), PlateController.updateOrder);
router.patch('/:id', parseMultipart, verifyToken('accessToken'), verifyRole('Administrator'), PlateController.update);
router.patch('/:id/sold-out', verifyToken('accessToken'), verifyRole('Cook', 'Administrator'), PlateController.updateSoldOut);
router.delete('/:id', verifyToken('accessToken'), verifyRole('Administrator'), PlateController.delete);

export default router;