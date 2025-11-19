import { Router } from 'express';
import { register, login, getProfile } from '../controllers/auth.controller';
import { validate, schemas } from '../middleware/validation';
import { requireAuth } from '../middleware/auth';

const router = Router();

// Public routes
router.post('/register', validate(schemas.register), register);
router.post('/login', validate(schemas.login), login);

// Protected routes
router.get('/profile', requireAuth, getProfile);

export default router;
