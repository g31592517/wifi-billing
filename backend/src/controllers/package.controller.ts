import { Request, Response } from 'express';
import { Package, UserPackage, User } from '../database/models';
import { logger } from '../utils/logger';
import { AuthenticatedRequest } from '../middleware/auth';

/**
 * Get all active packages
 */
export const getAllPackages = async (req: Request, res: Response): Promise<void> => {
  try {
    const packages = await Package.find({ isActive: true }).sort({ priceKes: 1 });

    res.json({ packages });
  } catch (error) {
    logger.error('Get packages error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Get package by ID
 */
export const getPackageById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const pkg = await Package.findById(id);

    if (!pkg) {
      res.status(404).json({ error: 'Package not found' });
      return;
    }

    res.json({ package: pkg });
  } catch (error) {
    logger.error('Get package error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Create new package (Admin only)
 */
export const createPackage = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const {
      name,
      description,
      durationHours,
      priceKes,
      dataLimitMb,
      uploadSpeedKbps,
      downloadSpeedKbps,
      burstUploadKbps,
      burstDownloadKbps,
      priority,
    } = req.body;

    const pkg = await Package.create({
      name,
      description,
      durationHours,
      priceKes,
      dataLimitMb,
      uploadSpeedKbps,
      downloadSpeedKbps,
      burstUploadKbps,
      burstDownloadKbps,
      priority: priority || 8,
      isActive: true,
    });

    logger.info(`Package created: ${name}`);

    res.status(201).json({
      message: 'Package created successfully',
      package: pkg,
    });
  } catch (error) {
    logger.error('Create package error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Update package (Admin only)
 */
export const updatePackage = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const pkg = await Package.findByIdAndUpdate(id, updates, { new: true });

    if (!pkg) {
      res.status(404).json({ error: 'Package not found' });
      return;
    }

    logger.info(`Package updated: ${pkg.name}`);

    res.json({
      message: 'Package updated successfully',
      package: pkg,
    });
  } catch (error) {
    logger.error('Update package error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Delete package (Admin only)
 */
export const deletePackage = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const pkg = await Package.findByIdAndUpdate(
      id,
      { isActive: false },
      { new: true }
    );

    if (!pkg) {
      res.status(404).json({ error: 'Package not found' });
      return;
    }

    logger.info(`Package deactivated: ${pkg.name}`);

    res.json({ message: 'Package deactivated successfully' });
  } catch (error) {
    logger.error('Delete package error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Assign package to user
 */
export const assignPackage = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { userId, packageId } = req.body;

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

    // Calculate expiry date
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + pkg.durationHours);

    // Calculate data remaining
    const dataRemainingBytes = pkg.dataLimitMb
      ? pkg.dataLimitMb * 1024 * 1024
      : null;

    const userPackage = await UserPackage.create({
      userId: user._id,
      packageId: pkg._id,
      expiresAt,
      dataRemainingBytes,
      macAddress: user.macAddress,
      isActive: true,
      autoRenew: false,
    });

    logger.info(`Package assigned: ${pkg.name} to user ${user.username}`);

    res.status(201).json({
      message: 'Package assigned successfully',
      userPackage,
    });
  } catch (error) {
    logger.error('Assign package error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Get user's active packages
 */
export const getUserPackages = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;

    const userPackages = await UserPackage.find({
      userId,
      isActive: true,
      expiresAt: { $gt: new Date() },
    }).populate('packageId');

    res.json({ packages: userPackages });
  } catch (error) {
    logger.error('Get user packages error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * Purchase package with balance
 */
export const purchasePackage = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { packageId } = req.body;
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

    // Check if user has sufficient balance
    if (user.balance < pkg.priceKes) {
      res.status(400).json({ error: 'Insufficient balance' });
      return;
    }

    // Deduct balance
    user.balance -= pkg.priceKes;
    await user.save();

    // Calculate expiry date
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + pkg.durationHours);

    // Calculate data remaining
    const dataRemainingBytes = pkg.dataLimitMb
      ? pkg.dataLimitMb * 1024 * 1024
      : null;

    const userPackage = await UserPackage.create({
      userId: user._id,
      packageId: pkg._id,
      expiresAt,
      dataRemainingBytes,
      macAddress: user.macAddress,
      isActive: true,
      autoRenew: false,
    });

    logger.info(`Package purchased: ${pkg.name} by user ${user.username}`);

    res.status(201).json({
      message: 'Package purchased successfully',
      userPackage,
      remainingBalance: user.balance,
    });
  } catch (error) {
    logger.error('Purchase package error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
