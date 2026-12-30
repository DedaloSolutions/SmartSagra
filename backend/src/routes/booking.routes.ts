import { Router } from "express";
import { BookingController } from "../controllers";
import { verifyBookings, verifyRole, verifyToken } from "../middlewares";

const router = Router();

router.get('/shifts', verifyToken('accessToken'), verifyRole('User', 'Receptionist', 'Administrator'), verifyBookings, BookingController.getShifts);
router.get('/mine', verifyToken('accessToken'), verifyRole('User'), verifyBookings, BookingController.getMine);
router.get('/list', verifyToken('accessToken'), verifyRole('Receptionist', 'Administrator'), BookingController.getList);
router.get('/upcoming', verifyToken('accessToken'), verifyRole('Administrator'), BookingController.countUpcoming);
router.post('/', verifyToken('accessToken'), verifyRole('User', 'Receptionist', 'Administrator'), verifyBookings, BookingController.insert);
router.patch('/:id', verifyToken('accessToken'), verifyRole('Receptionist', 'Administrator'), verifyBookings, BookingController.update);
router.post('/:id/cancel', verifyToken('accessToken'), verifyRole('User', 'Receptionist', 'Administrator'), verifyBookings, BookingController.cancel);
router.get('/:id/orders', verifyToken('accessToken'), verifyRole('Receptionist', 'Administrator'), verifyBookings, BookingController.getOrders);
router.post('/:id/arrive', verifyToken('accessToken'), verifyRole('Receptionist', 'Administrator'), verifyBookings, BookingController.arrive);

export default router;
