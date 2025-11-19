import { Router } from 'express';
import { getAllPackages, assignPackage, getUserPackages, purchasePackage } from '../controllers/package.controller';
import { validate, schemas } from '../middleware/validation';
import { requireAuth, requireAdminAuth } from '../middleware/auth';

const router = Router();

// Get all packages (public)
router.get('/', getAllPackages);

// Admin routes
router.post('/assign/:userId', requireAdminAuth, validate(schemas.assignPackage), assignPackage);

// User routes
router.get('/user/:userId', requireAuth, getUserPackages);

export default router;
