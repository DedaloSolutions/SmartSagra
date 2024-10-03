import { Router } from "express";
import { GroupController } from "../controllers";
import { verifyRole, verifyToken } from "../middlewares";

const router = Router();

// router.get('/list', verifyToken('accessToken'), GroupController.getList);
// router.get('/list/:page', verifyToken('accessToken'), GroupController.getList);
// router.get('/:id', verifyToken('accessToken'), GroupController.get);
router.post('/', verifyToken('accessToken'), verifyRole('Receptionist', 'Administrator'), GroupController.insert);
router.patch('/:id', verifyToken('accessToken'), verifyRole('Waiter', 'Administrator'), GroupController.update);
router.delete('/:id', verifyToken('accessToken'), verifyRole('Waiter', 'Administrator'), GroupController.delete);

export default router;