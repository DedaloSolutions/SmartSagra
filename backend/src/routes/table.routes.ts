import { Router } from "express";
import { TableController } from "../controllers";
import { verifyRole, verifyToken } from "../middlewares";

const router = Router();

router.get('/list', verifyToken('accessToken'), verifyRole('Receptionist', 'Waiter', 'Administrator'), TableController.getList);
router.get('/list/:page', verifyToken('accessToken'), verifyRole('Receptionist', 'Waiter', 'Administrator'), TableController.getList);
router.get('/:id', verifyToken('accessToken'), verifyRole('Receptionist', 'Waiter', 'Administrator'), TableController.get);
router.post('/', verifyToken('accessToken'), verifyRole('Administrator'), TableController.insert); // Emit to Administrator, Receptionist and Waiter associated
router.patch('/:id', verifyToken('accessToken'), verifyRole('Administrator', 'Waiter'), TableController.update); // Emit to Administrator, Receptionist and Waiter previously and currently associated
router.delete('/:id', verifyToken('accessToken'), verifyRole('Administrator'), TableController.delete); // Emit to Administrator, Receptionist and Waiter associated

export default router;


// TODO: UPDATE: Administrator e Waiter possono modificare diversi parametri