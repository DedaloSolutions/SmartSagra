import { Router } from 'express';
import { getAccounts } from '../demo';

const router = Router();

// Pubblica, perché serve alla schermata di accesso
router.get('/', (_, res) => { res.json({ accounts: getAccounts() }); });

export default router;
