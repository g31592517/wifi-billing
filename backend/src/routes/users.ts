import { Router } from 'express';
import { getUserPackages } from '../controllers/package.controller';
import { getProfile, changePassword } from '../controllers/auth.controller';
import { validate, schemas } from '../middleware/validation';
import { requireAuth, requireAdminAuth } from '../middleware/auth';

const router = Router();

// User routes
router.get('/profile', requireAuth, getProfile);
router.post('/change-password', requireAuth, changePassword);
router.get('/packages', requireAuth, getUserPackages);

export default router;
