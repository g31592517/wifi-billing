import { Router } from 'express';
import { initiatePayment, mpesaCallback, checkPaymentStatus, getPaymentHistory } from '../controllers/payment.controller';
import { validate, schemas } from '../middleware/validation';
import { requireAuth } from '../middleware/auth';

const router = Router();

// STK Push initiation (protected)
router.post('/initiate', requireAuth, validate(schemas.stkPush), initiatePayment);

// MPESA callback (public - called by MPESA)
router.post('/callback', mpesaCallback);

// Get payment status (protected)
router.get('/:paymentId/status', requireAuth, checkPaymentStatus);
router.get('/history', requireAuth, getPaymentHistory);

export default router;
