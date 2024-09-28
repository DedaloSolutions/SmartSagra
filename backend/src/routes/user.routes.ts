import { Router } from "express";
import { UserController } from "../controllers";
import { verifyToken } from "../middlewares";

const router = Router();

router.post('/login', UserController.login);
router.post('/accessToken', verifyToken('refreshToken'), UserController.accessToken);
router.post('/logout', verifyToken('refreshToken'), UserController.logout);

router.get('/', verifyToken(), UserController.get);
router.get('/picture', verifyToken('accessToken'), UserController.getPicture);
router.get('/:id/picture', verifyToken('accessToken'), UserController.getPicture);

// router.patch('/:id/password', verifyToken('accessToken'), UserController.updatePassword);
router.patch('/password', verifyToken('accessToken'), UserController.updatePassword);

router.post('/check-recover', UserController.checkRecover);
router.post('/recover-password', UserController.recoverPassword);
router.post('/reset-password', UserController.resetPassword);

export default router;