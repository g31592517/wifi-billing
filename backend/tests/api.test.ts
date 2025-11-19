import request from 'supertest';
import app from '../src/app';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

describe('API Endpoints', () => {
  let authToken: string;
  let adminToken: string;
  let testUser: any;
  let adminUser: any;
  let testPackage: any;

  beforeAll(async () => {
    // Create test users
    const passwordHash = await bcrypt.hash('testpass', 10);
    testUser = await prisma.user.create({
      data: {
        username: 'testuser',
        email: 'test@example.com',
        passwordHash,
      },
    });

    const adminPasswordHash = await bcrypt.hash('adminpass', 10);
    adminUser = await prisma.user.create({
      data: {
        username: 'admin',
        email: 'admin@example.com',
        passwordHash: adminPasswordHash,
        role: 'ADMIN',
      },
    });

    // Create test package
    testPackage = await prisma.package.create({
      data: {
        name: 'Test Package',
        durationHours: 24,
        priceKes: 5000,
        dataLimitMb: 1024,
      },
    });

    // Get auth tokens
    const userLoginResponse = await request(app)
      .post('/api/auth/login')
      .send({
        username: 'testuser',
        password: 'testpass',
      });
    authToken = userLoginResponse.body.token;

    const adminLoginResponse = await request(app)
      .post('/api/auth/login')
      .send({
        username: 'admin',
        password: 'adminpass',
      });
    adminToken = adminLoginResponse.body.token;
  });

  afterAll(async () => {
    // Cleanup
    await prisma.userPackage.deleteMany();
    await prisma.package.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe('Authentication', () => {
    it('should register a new user', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'newuser',
          email: 'newuser@example.com',
          password: 'password123',
        });

      expect(response.status).toBe(201);
      expect(response.body.user.username).toBe('newuser');
      expect(response.body.token).toBeDefined();
    });

    it('should login with valid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          username: 'testuser',
          password: 'testpass',
        });

      expect(response.status).toBe(200);
      expect(response.body.user.username).toBe('testuser');
      expect(response.body.token).toBeDefined();
    });

    it('should reject invalid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          username: 'testuser',
          password: 'wrongpass',
        });

      expect(response.status).toBe(401);
    });

    it('should get user profile with valid token', async () => {
      const response = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.user.username).toBe('testuser');
    });
  });

  describe('Packages', () => {
    it('should get all packages', async () => {
      const response = await request(app)
        .get('/api/packages');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.packages)).toBe(true);
    });

    it('should assign package to user (admin only)', async () => {
      const response = await request(app)
        .post(`/api/packages/assign/${testUser.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          packageId: testPackage.id,
          macAddress: '00:11:22:33:44:55',
        });

      expect(response.status).toBe(201);
      expect(response.body.userPackage.packageId).toBe(testPackage.id);
    });

    it('should reject package assignment from non-admin', async () => {
      const response = await request(app)
        .post(`/api/packages/assign/${testUser.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          packageId: testPackage.id,
        });

      expect(response.status).toBe(403);
    });
  });

  describe('Vouchers', () => {
    let voucherCode: string;

    it('should generate vouchers (admin only)', async () => {
      const response = await request(app)
        .post('/api/vouchers/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          packageId: testPackage.id,
          count: 1,
          expiresInDays: 30,
        });

      expect(response.status).toBe(201);
      expect(response.body.vouchers).toHaveLength(1);
      voucherCode = response.body.vouchers[0].code;
    });

    it('should redeem voucher', async () => {
      const response = await request(app)
        .post('/api/vouchers/redeem')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          code: voucherCode,
        });

      expect(response.status).toBe(200);
      expect(response.body.userPackage.packageId).toBe(testPackage.id);
    });

    it('should reject already used voucher', async () => {
      const response = await request(app)
        .post('/api/vouchers/redeem')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          code: voucherCode,
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('already been used');
    });
  });

  describe('Users', () => {
    it('should save MAC address', async () => {
      const response = await request(app)
        .post('/api/users/save-mac')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          macAddress: '00:11:22:33:44:66',
        });

      expect(response.status).toBe(200);
      expect(response.body.user.macAddress).toBe('00:11:22:33:44:66');
    });

    it('should get user status', async () => {
      const response = await request(app)
        .get(`/api/users/${testUser.id}/status`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.hasActivePackage).toBeDefined();
    });
  });

  describe('Payments', () => {
    it('should initiate STK push', async () => {
      const response = await request(app)
        .post('/api/payments/initiate-stk-push')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          phoneNumber: '254712345678',
          packageId: testPackage.id,
          amount: testPackage.priceKes,
        });

      expect(response.status).toBe(200);
      expect(response.body.checkoutRequestId).toBeDefined();
    });

    it('should reject invalid amount', async () => {
      const response = await request(app)
        .post('/api/payments/initiate-stk-push')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          phoneNumber: '254712345678',
          packageId: testPackage.id,
          amount: 1000, // Wrong amount
        });

      expect(response.status).toBe(400);
    });
  });
});
