import * as dgram from 'dgram';
import * as radius from 'radius';
import { RadiusService } from '../src/services/radiusService';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

describe('RADIUS Service', () => {
  let radiusService: RadiusService;
  let testUser: any;
  let testPackage: any;
  let testUserPackage: any;

  beforeAll(async () => {
    // Initialize RADIUS service for testing
    radiusService = new RadiusService({
      authPort: 11812, // Use different ports for testing
      acctPort: 11813,
      secret: 'testing123',
      allowedNasIps: ['127.0.0.1'],
    });

    await radiusService.start();

    // Create test data
    const passwordHash = await bcrypt.hash('testpass', 10);
    testUser = await prisma.user.create({
      data: {
        username: 'testuser',
        email: 'test@example.com',
        passwordHash,
        macAddress: '00:11:22:33:44:55',
      },
    });

    testPackage = await prisma.package.create({
      data: {
        name: 'Test Package',
        durationHours: 24,
        priceKes: 5000,
        dataLimitMb: 1024,
      },
    });

    testUserPackage = await prisma.userPackage.create({
      data: {
        userId: testUser.id,
        packageId: testPackage.id,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        dataRemainingBytes: BigInt(1024 * 1024 * 1024),
        macAddress: '00:11:22:33:44:55',
      },
    });
  });

  afterAll(async () => {
    // Cleanup
    await prisma.userPackage.deleteMany();
    await prisma.package.deleteMany();
    await prisma.user.deleteMany();
    await radiusService.stop();
    await prisma.$disconnect();
  });

  describe('Authentication', () => {
    it('should accept valid password authentication', (done) => {
      const client = dgram.createSocket('udp4');
      
      const packet = radius.encode({
        code: 'Access-Request',
        secret: 'testing123',
        attributes: {
          'User-Name': 'testuser',
          'User-Password': 'testpass',
          'Calling-Station-Id': '00:11:22:33:44:55',
          'NAS-IP-Address': '127.0.0.1',
        },
      });

      client.send(packet, 11812, '127.0.0.1', (err) => {
        if (err) {
          done(err);
          return;
        }
      });

      client.on('message', (msg) => {
        const response = radius.decode({ packet: msg, secret: 'testing123' });
        expect(response.code).toBe('Access-Accept');
        expect(response.attributes['Reply-Message']).toContain('Welcome');
        client.close();
        done();
      });

      setTimeout(() => {
        client.close();
        done(new Error('Timeout waiting for RADIUS response'));
      }, 5000);
    });

    it('should accept valid MAC-based authentication', (done) => {
      const client = dgram.createSocket('udp4');
      
      const packet = radius.encode({
        code: 'Access-Request',
        secret: 'testing123',
        attributes: {
          'Calling-Station-Id': '00:11:22:33:44:55',
          'NAS-IP-Address': '127.0.0.1',
        },
      });

      client.send(packet, 11812, '127.0.0.1', (err) => {
        if (err) {
          done(err);
          return;
        }
      });

      client.on('message', (msg) => {
        const response = radius.decode({ packet: msg, secret: 'testing123' });
        expect(response.code).toBe('Access-Accept');
        expect(response.attributes['Reply-Message']).toContain('Auto-login successful');
        client.close();
        done();
      });

      setTimeout(() => {
        client.close();
        done(new Error('Timeout waiting for RADIUS response'));
      }, 5000);
    });

    it('should reject invalid credentials', (done) => {
      const client = dgram.createSocket('udp4');
      
      const packet = radius.encode({
        code: 'Access-Request',
        secret: 'testing123',
        attributes: {
          'User-Name': 'testuser',
          'User-Password': 'wrongpass',
          'NAS-IP-Address': '127.0.0.1',
        },
      });

      client.send(packet, 11812, '127.0.0.1', (err) => {
        if (err) {
          done(err);
          return;
        }
      });

      client.on('message', (msg) => {
        const response = radius.decode({ packet: msg, secret: 'testing123' });
        expect(response.code).toBe('Access-Reject');
        client.close();
        done();
      });

      setTimeout(() => {
        client.close();
        done(new Error('Timeout waiting for RADIUS response'));
      }, 5000);
    });
  });

  describe('Accounting', () => {
    it('should handle accounting start', (done) => {
      const client = dgram.createSocket('udp4');
      
      const packet = radius.encode({
        code: 'Accounting-Request',
        secret: 'testing123',
        attributes: {
          'Acct-Status-Type': 'Start',
          'Acct-Session-Id': 'test-session-123',
          'Calling-Station-Id': '00:11:22:33:44:55',
          'NAS-IP-Address': '127.0.0.1',
        },
      });

      client.send(packet, 11813, '127.0.0.1', (err) => {
        if (err) {
          done(err);
          return;
        }
      });

      client.on('message', async (msg) => {
        const response = radius.decode({ packet: msg, secret: 'testing123' });
        expect(response.code).toBe('Accounting-Response');
        
        // Check if usage log was created
        const usageLog = await prisma.usageLog.findFirst({
          where: { acctSessionId: 'test-session-123' },
        });
        expect(usageLog).toBeTruthy();
        expect(usageLog?.status).toBe('ACTIVE');
        
        client.close();
        done();
      });

      setTimeout(() => {
        client.close();
        done(new Error('Timeout waiting for accounting response'));
      }, 5000);
    });
  });
});
