import { Router } from "express";
import { OrderController, PaymentController } from "../controllers";
import { verifyRole, verifyToken } from "../middlewares";

const router = Router();

router.get('/list', verifyToken('accessToken'), verifyRole('User'), OrderController.getList);
router.get('/list/:page', verifyToken('accessToken'), verifyRole('User'), OrderController.getList);
router.get('/kitchen', verifyToken('accessToken'), verifyRole('Cook', 'Administrator'), OrderController.getKitchen);
router.get('/:id', verifyToken('accessToken'), verifyRole('User', 'Cashier', 'Receptionist', 'Administrator'), OrderController.get);
router.get('/:id/payments', verifyToken('accessToken'), verifyRole('User', 'Cashier', 'Administrator'), PaymentController.getByOrder);
router.post('/:id/payments', verifyToken('accessToken'), verifyRole('User', 'Cashier', 'Administrator'), PaymentController.insert);
router.post('/', verifyToken('accessToken'), verifyRole('User', 'Cashier', 'Administrator'), OrderController.insert);
router.patch('/:id', verifyToken('accessToken'), verifyRole('Waiter', 'Administrator'), OrderController.update);
router.post('/:id/plates', verifyToken('accessToken'), verifyRole('User'), OrderController.addPlates);
router.patch('/:id/notes', verifyToken('accessToken'), verifyRole('Waiter', 'Administrator'), OrderController.updateNotes);
router.patch('/:id/status', verifyToken('accessToken'), verifyRole('Waiter', 'Cook', 'Administrator'), OrderController.updateStatus);
router.post('/:id/replace', verifyToken('accessToken'), verifyRole('Waiter', 'Administrator'), OrderController.replacePlate);
router.post('/:id/refund', verifyToken('accessToken'), verifyRole('Cashier', 'Administrator'), PaymentController.refund);
// router.delete('/:id', verifyToken('accessToken'), OrderController.delete);

export default router;