import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

export const validate = (schema: z.ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({
          error: 'Validation failed',
          details: error.errors,
        });
        return;
      }
      next(error);
    }
  };
};

// Common validation schemas
export const schemas = {
  register: z.object({
    body: z.object({
      username: z.string().min(3).max(50),
      email: z.string().email(),
      password: z.string().min(6),
    }),
  }),

  login: z.object({
    body: z.object({
      username: z.string(),
      password: z.string(),
    }),
  }),

  assignPackage: z.object({
    body: z.object({
      packageId: z.string(),
      macAddress: z.string().optional(),
    }),
    params: z.object({
      userId: z.string(),
    }),
  }),

  stkPush: z.object({
    body: z.object({
      phoneNumber: z.string().regex(/^254\d{9}$/, 'Invalid phone number format'),
      packageId: z.string(),
      amount: z.number().positive(),
    }),
  }),

  redeemVoucher: z.object({
    body: z.object({
      code: z.string(),
    }),
  }),

  generateVoucher: z.object({
    body: z.object({
      packageId: z.string(),
      count: z.number().min(1).max(100).default(1),
      expiresInDays: z.number().min(1).max(365).default(30),
    }),
  }),

  saveMac: z.object({
    body: z.object({
      macAddress: z.string().regex(/^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/, 'Invalid MAC address format'),
    }),
  }),
};
