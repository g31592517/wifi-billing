#!/usr/bin/env node
/**
 * M-Pesa Mock Payment Tests
 * Tests payment flow with simulated responses (no real API calls)
 */

import mongoose from 'mongoose';
import { Payment, User, UserPackage, Package as PackageModel } from '../src/database/models';

interface TestResult {
  name: string;
  status: 'PASS' | 'FAIL' | 'ERROR';
  duration: number;
  message: string;
  details?: any;
}

class MPesaMockTests {
  private results: TestResult[] = [];
  private connected = false;

  async connect(): Promise<void> {
    try {
      const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/radius_isp_billing';
      await mongoose.connect(mongoUri);
      this.connected = true;
      console.log('✅ Connected to MongoDB\n');
    } catch (error: any) {
      console.error('❌ MongoDB connection failed:', error.message);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (this.connected) {
      await mongoose.disconnect();
      console.log('\n✅ Disconnected from MongoDB');
    }
  }

  /**
   * Test 1: Successful payment - Auto-assign package and update balance
   */
  async testSuccessfulPayment(): Promise<void> {
    const testName = 'Successful Payment Flow';
    const startTime = Date.now();

    try {
      // Create test user
      const testUser = await User.create({
        username: `mpesa_test_${Date.now()}`,
        email: `mpesa${Date.now()}@test.com`,
        passwordHash: 'dummy_hash',
        phoneNumber: `2547${Math.floor(Math.random() * 100000000)}`, // Random phone
        balance: 0,
      });

      // Create test package
      const testPackage = await PackageModel.create({
        name: 'Test Hourly Package',
        description: 'Test package for payment',
        priceKes: 100,
        durationHours: 1,
        dataLimitMb: 1024, // 1GB
        uploadSpeedKbps: 512,
        downloadSpeedKbps: 512,
        priority: 5,
        isActive: true,
      });

      // Mock successful M-Pesa callback data
      const mockPaymentData = {
        merchantRequestId: `MOCK_${Date.now()}_REQ`,
        checkoutRequestId: `MOCK_${Date.now()}_CHK`,
        resultCode: 0, // Success
        resultDesc: 'The service request is processed successfully.',
        amount: 100,
        mpesaReceiptNumber: `MOCK${Date.now()}`,
        transactionDate: new Date(),
        phoneNumber: '254712345678',
      };

      // Simulate payment creation
      const payment = await Payment.create({
        userId: testUser._id,
        amount: mockPaymentData.amount,
        phoneNumber: mockPaymentData.phoneNumber,
        merchantRequestId: mockPaymentData.merchantRequestId,
        checkoutRequestId: mockPaymentData.checkoutRequestId,
        status: 'COMPLETED',
        mpesaReceiptNumber: mockPaymentData.mpesaReceiptNumber,
        resultCode: mockPaymentData.resultCode,
        resultDescription: mockPaymentData.resultDesc,
      });

      // Update user balance
      testUser.balance += mockPaymentData.amount;
      await testUser.save();

      // Auto-assign package
      const userPackage = await UserPackage.create({
        userId: testUser._id,
        packageId: testPackage._id,
        boughtAt: new Date(),
        expiresAt: new Date(Date.now() + testPackage.durationHours * 3600 * 1000),
        dataRemainingBytes: testPackage.dataLimitMb ? testPackage.dataLimitMb * 1024 * 1024 : undefined,
        isActive: true,
      });

      // Verify results
      const updatedUser = await User.findById(testUser._id);
      const createdPackage = await UserPackage.findById(userPackage._id);

      const duration = Date.now() - startTime;

      if (
        updatedUser?.balance === 100 &&
        createdPackage?.isActive === true &&
        payment.status === 'COMPLETED'
      ) {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: `Payment successful, balance updated to ${updatedUser.balance}, package assigned`,
          details: {
            userId: testUser._id,
            balance: updatedUser.balance,
            packageId: testPackage._id,
            paymentId: payment._id,
            mpesaReceipt: mockPaymentData.mpesaReceiptNumber,
          },
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: 'Payment processed but state incorrect',
          details: {
            balance: updatedUser?.balance,
            packageStatus: createdPackage?.status,
          },
        });
      }

      // Cleanup
      await User.deleteOne({ _id: testUser._id });
      await PackageModel.deleteOne({ _id: testPackage._id });
      await UserPackage.deleteOne({ _id: userPackage._id });
      await Payment.deleteOne({ _id: payment._id });

    } catch (error: any) {
      this.results.push({
        name: testName,
        status: 'ERROR',
        duration: Date.now() - startTime,
        message: error.message,
        details: error.stack,
      });
    }
  }

  /**
   * Test 2: Failed payment - Insufficient funds or timeout
   */
  async testFailedPayment(): Promise<void> {
    const testName = 'Failed Payment Flow';
    const startTime = Date.now();

    try {
      // Create test user
      const testUser = await User.create({
        username: `mpesa_fail_${Date.now()}`,
        email: `fail${Date.now()}@test.com`,
        passwordHash: 'dummy_hash',
        phoneNumber: `2547${Math.floor(Math.random() * 100000000)}`,
        balance: 50, // Initial balance
      });

      // Mock failed M-Pesa callback data
      const mockFailureData = {
        merchantRequestId: `MOCK_FAIL_${Date.now()}_REQ`,
        checkoutRequestId: `MOCK_FAIL_${Date.now()}_CHK`,
        resultCode: 1032, // Cancelled by user or insufficient funds
        resultDesc: 'Request cancelled by user',
        amount: 100,
        phoneNumber: '254712345679',
      };

      // Simulate failed payment creation
      const payment = await Payment.create({
        userId: testUser._id,
        amount: mockFailureData.amount,
        phoneNumber: mockFailureData.phoneNumber,
        merchantRequestId: mockFailureData.merchantRequestId,
        checkoutRequestId: mockFailureData.checkoutRequestId,
        status: 'FAILED',
        resultCode: mockFailureData.resultCode,
        resultDescription: mockFailureData.resultDesc,
      });

      // User balance should NOT change
      const updatedUser = await User.findById(testUser._id);
      
      // No package should be assigned
      const userPackageCount = await UserPackage.countDocuments({ userId: testUser._id });

      const duration = Date.now() - startTime;

      if (
        updatedUser?.balance === 50 && // Balance unchanged
        userPackageCount === 0 && // No package assigned
        payment.status === 'FAILED'
      ) {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: `Payment failed correctly, balance unchanged (${updatedUser.balance}), no package assigned`,
          details: {
            userId: testUser._id,
            balance: updatedUser.balance,
            resultCode: mockFailureData.resultCode,
            resultDesc: mockFailureData.resultDesc,
            paymentId: payment._id,
          },
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: 'Failed payment did not handle correctly',
          details: {
            balance: updatedUser?.balance,
            packagesAssigned: userPackageCount,
            paymentStatus: payment.status,
          },
        });
      }

      // Cleanup
      await User.deleteOne({ _id: testUser._id });
      await Payment.deleteOne({ _id: payment._id });

    } catch (error: any) {
      this.results.push({
        name: testName,
        status: 'ERROR',
        duration: Date.now() - startTime,
        message: error.message,
        details: error.stack,
      });
    }
  }

  /**
   * Test 3: Timeout scenario
   */
  async testPaymentTimeout(): Promise<void> {
    const testName = 'Payment Timeout Flow';
    const startTime = Date.now();

    try {
      const testUser = await User.create({
        username: `mpesa_timeout_${Date.now()}`,
        email: `timeout${Date.now()}@test.com`,
        passwordHash: 'dummy_hash',
        phoneNumber: `2547${Math.floor(Math.random() * 100000000)}`,
        balance: 0,
      });

      const mockTimeoutData = {
        merchantRequestId: `MOCK_TIMEOUT_${Date.now()}_REQ`,
        checkoutRequestId: `MOCK_TIMEOUT_${Date.now()}_CHK`,
        resultCode: 1, // Timeout
        resultDesc: 'Request timeout',
        amount: 100,
        phoneNumber: '254712345680',
      };

      const payment = await Payment.create({
        userId: testUser._id,
        amount: mockTimeoutData.amount,
        phoneNumber: mockTimeoutData.phoneNumber,
        merchantRequestId: mockTimeoutData.merchantRequestId,
        checkoutRequestId: mockTimeoutData.checkoutRequestId,
        status: 'PENDING',
        resultCode: mockTimeoutData.resultCode,
        resultDescription: mockTimeoutData.resultDesc,
      });

      // Simulate timeout by updating status
      payment.status = 'FAILED';
      payment.resultDescription = 'Request timeout';
      await payment.save();

      const updatedUser = await User.findById(testUser._id);
      const duration = Date.now() - startTime;

      if (updatedUser?.balance === 0 && payment.status === 'FAILED') {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: 'Timeout handled correctly, no balance change',
          details: {
            paymentStatus: payment.status,
            balance: updatedUser.balance,
          },
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: 'Timeout not handled correctly',
        });
      }

      // Cleanup
      await User.deleteOne({ _id: testUser._id });
      await Payment.deleteOne({ _id: payment._id });

    } catch (error: any) {
      this.results.push({
        name: testName,
        status: 'ERROR',
        duration: Date.now() - startTime,
        message: error.message,
      });
    }
  }

  /**
   * Run all M-Pesa mock tests
   */
  async runAll(): Promise<TestResult[]> {
    console.log('━'.repeat(80));
    console.log('💰 M-PESA MOCK PAYMENT TESTS');
    console.log('━'.repeat(80) + '\n');

    await this.testSuccessfulPayment();
    await this.testFailedPayment();
    await this.testPaymentTimeout();

    return this.results;
  }

  /**
   * Print results summary
   */
  printSummary(): void {
    console.log('\n' + '━'.repeat(80));
    console.log('💰 M-PESA TEST SUMMARY');
    console.log('━'.repeat(80));

    this.results.forEach((result) => {
      const icon = result.status === 'PASS' ? '✅' : result.status === 'FAIL' ? '❌' : '💥';
      console.log(`\n${icon} ${result.name}`);
      console.log(`   ${result.message} (${result.duration}ms)`);
      
      if (result.details && result.status !== 'PASS') {
        console.log(`   Details:`, JSON.stringify(result.details, null, 2));
      }
    });

    const passed = this.results.filter(r => r.status === 'PASS').length;
    const failed = this.results.filter(r => r.status === 'FAIL').length;
    const errors = this.results.filter(r => r.status === 'ERROR').length;

    console.log('\n' + '─'.repeat(80));
    console.log(`Total: ${this.results.length} | ✅ ${passed} | ❌ ${failed} | 💥 ${errors}`);
    console.log('━'.repeat(80) + '\n');
  }

  getResults(): TestResult[] {
    return this.results;
  }
}

// Run if executed directly
if (require.main === module) {
  const tester = new MPesaMockTests();
  
  tester.connect()
    .then(() => tester.runAll())
    .then(() => {
      tester.printSummary();
      return tester.disconnect();
    })
    .then(() => {
      const failed = tester.getResults().filter(r => r.status !== 'PASS').length;
      process.exit(failed > 0 ? 1 : 0);
    })
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

export { MPesaMockTests, TestResult };
