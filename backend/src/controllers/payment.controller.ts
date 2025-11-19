import { Request, Response } from 'express';
import { Payment, User, UserPackage, Package } from '../database/models';
import { mpesaService } from '../services/mpesaService.enhanced';
import { logger } from '../utils/logger';
import { AuthenticatedRequest } from '../middleware/auth';

/**
 * Initiate M-Pesa STK Push payment
 */
export const initiatePayment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { packageId, phoneNumber } = req.body;
    const userId = req.user!.id;

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const pkg = await Package.findById(packageId);
    if (!pkg) {
      res.status(404).json({ error: 'Package not found' });
      return;
    }

    // Check if M-Pesa is configured
    if (!mpesaService.isConfigured()) {
      res.status(503).json({ error: 'M-Pesa payment not configured' });
      return;
    }

    const amount = pkg.priceKes; // Amount in cents
    const formattedPhone = mpesaService.formatPhoneNumber(phoneNumber || user.phoneNumber);

    // Create payment record
    const payment = await Payment.create({
      userId: user._id,
      packageId: pkg._id,
      amount,
      phoneNumber: formattedPhone,
      provider: 'MPESA',
      status: 'PENDING',
    });

    try {
      // Initiate STK Push
      const stkResponse = await mpesaService.initiateStkPush({
        phoneNumber: formattedPhone,
        amount,
        accountReference: `PKG-${pkg._id}`,
        transactionDesc: `Payment for ${pkg.name}`,
      });

      // Update payment with M-Pesa IDs
      payment.checkoutRequestId = stkResponse.CheckoutRequestID;
      payment.merchantRequestId = stkResponse.MerchantRequestID;
      payment.rawResponse = stkResponse;
      await payment.save();

      logger.info(`STK Push initiated for user ${user.username}: ${stkResponse.CheckoutRequestID}`);

      res.status(201).json({
        message: 'Payment initiated successfully',
        payment: {
          id: payment._id,
          checkoutRequestId: stkResponse.CheckoutRequestID,
          amount: payment.amount,
          status: payment.status,
        },
        mpesaResponse: {
          merchantRequestId: stkResponse.MerchantRequestID,
          checkoutRequestId: stkResponse.CheckoutRequestID,
          customerMessage: stkResponse.CustomerMessage,
        },
      });

    } catch (error) {
      payment.status = 'FAILED';
      payment.failureReason = 'Failed to initiate STK Push';
      await payment.save();
      throw error;
    }

  } catch (error) {
    logger.error('Initiate payment error:', error);
    res.status(500).json({ error: 'Failed to initiate payment' });
  }
};

/**
 * M-Pesa callback handler
 */
export const mpesaCallback = async (req: Request, res: Response): Promise<void> => {
  try {
    const callbackData = req.body;

    logger.info('M-Pesa callback received:', JSON.stringify(callbackData));

    // Validate callback
    if (!mpesaService.validateCallback(callbackData)) {
      res.status(400).json({ error: 'Invalid callback data' });
      return;
    }

    // Process callback
    await mpesaService.processCallback(callbackData);

    const { stkCallback } = callbackData.Body;
    const { CheckoutRequestID, ResultCode } = stkCallback;

    // Find payment
    const payment = await Payment.findOne({ checkoutRequestId: CheckoutRequestID });

    if (payment && ResultCode === 0 && payment.userId && payment.packageId) {
      // Payment successful - assign package to user
      const user = await User.findById(payment.userId);
      const pkg = await Package.findById(payment.packageId);

      if (user && pkg) {
        // Credit user balance OR directly assign package
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + pkg.durationHours);

        const dataRemainingBytes = pkg.dataLimitMb
          ? pkg.dataLimitMb * 1024 * 1024
          : null;

        await UserPackage.create({
          userId: user._id,
          packageId: pkg._id,
          expiresAt,
          dataRemainingBytes,
          macAddress: user.macAddress,
          isActive: true,
          autoRenew: false,
        });

        logger.info(`Package ${pkg.name} auto-assigned to user ${user.username} after payment`);
      }
    }

    // Acknowledge receipt
    res.json({ ResultCode: 0, ResultDesc: 'Accepted' });

  } catch (error) {
    logger.error('M-Pesa callback error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Check payment status
 */
export const checkPaymentStatus = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { paymentId } = req.params;

    const payment = await Payment.findById(paymentId)
      .populate('userId', 'username email')
      .populate('packageId', 'name priceKes');

    if (!payment) {
      res.status(404).json({ error: 'Payment not found' });
      return;
    }

    // Verify user owns this payment
    if (payment.userId && payment.userId.toString() !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'Unauthorized' });
      return;
    }

    res.json({ payment });

  } catch (error) {
    logger.error('Check payment status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Get user's payment history
 */
export const getPaymentHistory = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { limit = 10, skip = 0 } = req.query;

    const payments = await Payment.find({ userId })
      .populate('packageId', 'name priceKes')
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip(Number(skip));

    const total = await Payment.countDocuments({ userId });

    res.json({
      payments,
      total,
      limit: Number(limit),
      skip: Number(skip),
    });

  } catch (error) {
    logger.error('Get payment history error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Query STK Push status
 */
export const queryStkStatus = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { checkoutRequestId } = req.params;

    const payment = await Payment.findOne({ checkoutRequestId });

    if (!payment) {
      res.status(404).json({ error: 'Payment not found' });
      return;
    }

    // Verify user owns this payment
    if (payment.userId && payment.userId.toString() !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'Unauthorized' });
      return;
    }

    // Query M-Pesa for status
    const status = await mpesaService.queryStkPushStatus(checkoutRequestId);

    res.json({ payment, mpesaStatus: status });

  } catch (error) {
    logger.error('Query STK status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Get all payments (Admin only)
 */
export const getAllPayments = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { limit = 50, skip = 0, status } = req.query;

    const query: any = {};
    if (status) {
      query.status = status;
    }

    const payments = await Payment.find(query)
      .populate('userId', 'username email phoneNumber')
      .populate('packageId', 'name priceKes')
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip(Number(skip));

    const total = await Payment.countDocuments(query);

    res.json({
      payments,
      total,
      limit: Number(limit),
      skip: Number(skip),
    });

  } catch (error) {
    logger.error('Get all payments error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Manual payment confirmation (Admin only)
 */
export const confirmPayment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { paymentId } = req.params;
    const { transactionRef } = req.body;

    const payment = await Payment.findById(paymentId);

    if (!payment) {
      res.status(404).json({ error: 'Payment not found' });
      return;
    }

    if (payment.status === 'COMPLETED') {
      res.status(400).json({ error: 'Payment already completed' });
      return;
    }

    payment.status = 'COMPLETED';
    payment.providerRef = transactionRef || 'MANUAL_CONFIRMATION';
    await payment.save();

    // Assign package to user
    if (payment.userId && payment.packageId) {
      const user = await User.findById(payment.userId);
      const pkg = await Package.findById(payment.packageId);

      if (user && pkg) {
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + pkg.durationHours);

        const dataRemainingBytes = pkg.dataLimitMb
          ? pkg.dataLimitMb * 1024 * 1024
          : null;

        await UserPackage.create({
          userId: user._id,
          packageId: pkg._id,
          expiresAt,
          dataRemainingBytes,
          macAddress: user.macAddress,
          isActive: true,
          autoRenew: false,
        });

        logger.info(`Package ${pkg.name} manually assigned to user ${user.username} by admin`);
      }
    }

    res.json({
      message: 'Payment confirmed successfully',
      payment,
    });

  } catch (error) {
    logger.error('Confirm payment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
