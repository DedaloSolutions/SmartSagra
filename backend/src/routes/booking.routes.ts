import { Router } from "express";
import { BookingController } from "../controllers";
import { verifyRole, verifyToken } from "../middlewares";

const router = Router();

router.get('/shifts', verifyToken('accessToken'), verifyRole('User', 'Receptionist', 'Administrator'), BookingController.getShifts);
router.get('/mine', verifyToken('accessToken'), verifyRole('User'), BookingController.getMine);
router.get('/list', verifyToken('accessToken'), verifyRole('Receptionist', 'Administrator'), BookingController.getList);
router.post('/', verifyToken('accessToken'), verifyRole('User', 'Receptionist', 'Administrator'), BookingController.insert);
router.patch('/:id', verifyToken('accessToken'), verifyRole('Receptionist', 'Administrator'), BookingController.update);
router.post('/:id/cancel', verifyToken('accessToken'), verifyRole('User', 'Receptionist', 'Administrator'), BookingController.cancel);
router.get('/:id/orders', verifyToken('accessToken'), verifyRole('Receptionist', 'Administrator'), BookingController.getOrders);
router.post('/:id/arrive', verifyToken('accessToken'), verifyRole('Receptionist', 'Administrator'), BookingController.arrive);

export default router;
