import { Router } from "express";
import { UserController } from "../controllers";
import { parseMultipart, verifyRole, verifyToken } from "../middlewares";

import { loginAccountLimit, loginIpLimit, recoverLimit } from '../middlewares/rateLimit';

const router = Router();

router.post('/login', loginIpLimit, loginAccountLimit, UserController.login);
router.post('/accessToken', verifyToken('refreshToken'), UserController.accessToken);
router.post('/logout', verifyToken('refreshToken'), UserController.logout);

router.get('/list', verifyToken('accessToken'), verifyRole('Administrator'), UserController.getList);
router.get('/list/:page', verifyToken('accessToken'), verifyRole('Administrator'), UserController.getList);

router.get('/', verifyToken(), UserController.get);
router.get('/picture', verifyToken('accessToken'), UserController.getPicture);

router.get('/:id', verifyToken('accessToken'), verifyRole('Administrator'), UserController.get);
router.get('/:id/picture', verifyToken('accessToken'), UserController.getPicture);

router.post('/', parseMultipart, verifyToken('accessToken', false), UserController.registration);

// '/password' deve precedere '/:id', che altrimenti la intercetta
router.patch('/password', verifyToken('accessToken'), UserController.updatePassword);
router.patch('/:id/password', verifyToken('accessToken'), verifyRole('Administrator'), UserController.updatePassword);

router.patch('/:id', parseMultipart, verifyToken('accessToken'), verifyRole('Administrator'), UserController.update);
router.patch('/', parseMultipart, verifyToken('accessToken'), UserController.update);

router.post('/check-recover', recoverLimit, UserController.checkRecover);
router.post('/recover-password', recoverLimit, UserController.recoverPassword);
router.post('/reset-password', recoverLimit, UserController.resetPassword);

router.delete('/:id', verifyToken('accessToken'), verifyRole('Administrator'), UserController.delete);

export default router;