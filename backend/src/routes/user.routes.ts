import { Router } from "express";
import { UserController } from "../controllers";
import { parseMultipart, verifyRole, verifyToken } from "../middlewares";

const router = Router();

router.post('/login', UserController.login);
router.post('/accessToken', verifyToken('refreshToken'), UserController.accessToken);
router.post('/logout', verifyToken('refreshToken'), UserController.logout);

router.get('/list', verifyToken('accessToken'), verifyRole('Administrator'), UserController.getList);
router.get('/list/:page', verifyToken('accessToken'), verifyRole('Administrator'), UserController.getList);

router.get('/', verifyToken(), UserController.get);
router.get('/picture', verifyToken('accessToken'), UserController.getPicture);

router.get('/:id', verifyToken('accessToken'), verifyRole('Administrator'), UserController.get);
router.get('/:id/picture', verifyToken('accessToken'), UserController.getPicture);

router.post('/', parseMultipart, verifyToken('accessToken', false), UserController.registration);

router.patch('/:id', parseMultipart, verifyToken('accessToken'), verifyRole('Administrator'), UserController.update);
router.patch('/', parseMultipart, verifyToken('accessToken'), UserController.update);

router.patch('/:id/password', verifyToken('accessToken'), verifyRole('Administrator'), UserController.updatePassword);
router.patch('/password', verifyToken('accessToken'), UserController.updatePassword);

router.post('/check-recover', UserController.checkRecover);
router.post('/recover-password', UserController.recoverPassword);
router.post('/reset-password', UserController.resetPassword);

router.delete('/:id', verifyToken('accessToken'), verifyRole('Administrator'), UserController.delete);

export default router;