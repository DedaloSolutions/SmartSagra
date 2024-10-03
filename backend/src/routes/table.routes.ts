import { Router } from "express";
import { TableController } from "../controllers";
import { verifyRole, verifyToken } from "../middlewares";

const router = Router();

router.get('/list', verifyToken('accessToken'), verifyRole('Receptionist', 'Waiter', 'Administrator'), TableController.getList);
router.get('/list/:page', verifyToken('accessToken'), verifyRole('Receptionist', 'Waiter', 'Administrator'), TableController.getList);
router.get('/:id', verifyToken('accessToken'), verifyRole('Receptionist', 'Waiter', 'Administrator'), TableController.get);
router.post('/', verifyToken('accessToken'), verifyRole('Administrator'), TableController.insert); 
router.patch('/:id', verifyToken('accessToken'), verifyRole('Administrator', 'Waiter'), TableController.update); // TODO: Receptionist e Waiter possono modificare diversi parametri
router.delete('/:id', verifyToken('accessToken'), verifyRole('Administrator'), TableController.delete);

export default router;