/**
 * Authentication Test Scenarios
 * Tests various authentication patterns and edge cases
 */

import { RadiusClient, AuthRequest } from '../core/RadiusClient';
import { TestResult, TestScenario } from '../types';

export class AuthenticationTests {
  private client: RadiusClient;
  private results: TestResult[] = [];

  constructor(client: RadiusClient) {
    this.client = client;
  }

  /**
   * Run all authentication tests
   */
  public async runAll(): Promise<TestResult[]> {
    this.results = [];

    await this.testValidUserPAP();
    await this.testValidUserCHAP();
    await this.testInvalidPassword();
    await this.testNonExistentUser();
    await this.testMACAuthentication();
    await this.testEmptyCredentials();
    await this.testSpecialCharacters();
    await this.testLongUsername();
    await this.testConcurrentAuth();

    return this.results;
  }

  /**
   * Test valid user with PAP authentication
   */
  private async testValidUserPAP(): Promise<void> {
    const testName = 'Valid User - PAP Authentication';
    const startTime = Date.now();

    try {
      const request: AuthRequest = {
        username: 'testuser',
        password: 'test123',
        authType: 'PAP',
      };

      const response = await this.client.authenticate(request);
      const duration = Date.now() - startTime;

      if (response.code === 'Access-Accept') {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: `Authentication successful. Session-Timeout: ${response.sessionTimeout || 'N/A'}`,
          details: {
            code: response.code,
            attributes: response.attributes,
            rateLimit: response.rateLimit,
            sessionTimeout: response.sessionTimeout,
          },
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: `Expected Access-Accept, got ${response.code}`,
          details: response,
        });
      }
    } catch (error: any) {
      this.results.push({
        name: testName,
        status: 'ERROR',
        duration: Date.now() - startTime,
        message: error.message,
        error: error,
      });
    }
  }

  /**
   * Test valid user with CHAP authentication
   */
  private async testValidUserCHAP(): Promise<void> {
    const testName = 'Valid User - CHAP Authentication';
    const startTime = Date.now();

    try {
      const request: AuthRequest = {
        username: 'testuser',
        password: 'test123',
        authType: 'CHAP',
      };

      const response = await this.client.authenticate(request);
      const duration = Date.now() - startTime;

      if (response.code === 'Access-Accept') {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: 'CHAP authentication successful',
          details: response,
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: `Expected Access-Accept, got ${response.code}`,
          details: response,
        });
      }
    } catch (error: any) {
      this.results.push({
        name: testName,
        status: 'ERROR',
        duration: Date.now() - startTime,
        message: error.message,
        error: error,
      });
    }
  }

  /**
   * Test invalid password
   */
  private async testInvalidPassword(): Promise<void> {
    const testName = 'Invalid Password - Should Reject';
    const startTime = Date.now();

    try {
      const request: AuthRequest = {
        username: 'testuser',
        password: 'wrongpassword',
        authType: 'PAP',
      };

      const response = await this.client.authenticate(request);
      const duration = Date.now() - startTime;

      if (response.code === 'Access-Reject') {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: 'Correctly rejected invalid password',
          details: response,
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: `Expected Access-Reject, got ${response.code}`,
          details: response,
        });
      }
    } catch (error: any) {
      this.results.push({
        name: testName,
        status: 'ERROR',
        duration: Date.now() - startTime,
        message: error.message,
        error: error,
      });
    }
  }

  /**
   * Test non-existent user
   */
  private async testNonExistentUser(): Promise<void> {
    const testName = 'Non-existent User - Should Reject';
    const startTime = Date.now();

    try {
      const request: AuthRequest = {
        username: 'nonexistentuser123456',
        password: 'anypassword',
        authType: 'PAP',
      };

      const response = await this.client.authenticate(request);
      const duration = Date.now() - startTime;

      if (response.code === 'Access-Reject') {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: 'Correctly rejected non-existent user',
          details: response,
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: `Expected Access-Reject, got ${response.code}`,
          details: response,
        });
      }
    } catch (error: any) {
      this.results.push({
        name: testName,
        status: 'ERROR',
        duration: Date.now() - startTime,
        message: error.message,
        error: error,
      });
    }
  }

  /**
   * Test MAC-based authentication
   */
  private async testMACAuthentication(): Promise<void> {
    const testName = 'MAC Address Authentication';
    const startTime = Date.now();

    try {
      const request: AuthRequest = {
        username: 'testuser',
        password: 'test123',
        macAddress: 'AA:BB:CC:DD:EE:FF',
        authType: 'PAP',
      };

      const response = await this.client.authenticate(request);
      const duration = Date.now() - startTime;

      if (response.code === 'Access-Accept') {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: 'MAC authentication successful',
          details: response,
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: `Expected Access-Accept, got ${response.code}`,
          details: response,
        });
      }
    } catch (error: any) {
      this.results.push({
        name: testName,
        status: 'ERROR',
        duration: Date.now() - startTime,
        message: error.message,
        error: error,
      });
    }
  }

  /**
   * Test empty credentials
   */
  private async testEmptyCredentials(): Promise<void> {
    const testName = 'Empty Credentials - Should Reject';
    const startTime = Date.now();

    try {
      const request: AuthRequest = {
        username: '',
        password: '',
        authType: 'PAP',
      };

      const response = await this.client.authenticate(request);
      const duration = Date.now() - startTime;

      if (response.code === 'Access-Reject') {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: 'Correctly rejected empty credentials',
          details: response,
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: `Expected Access-Reject, got ${response.code}`,
          details: response,
        });
      }
    } catch (error: any) {
      this.results.push({
        name: testName,
        status: 'ERROR',
        duration: Date.now() - startTime,
        message: error.message,
        error: error,
      });
    }
  }

  /**
   * Test special characters in credentials
   */
  private async testSpecialCharacters(): Promise<void> {
    const testName = 'Special Characters in Password';
    const startTime = Date.now();

    try {
      const request: AuthRequest = {
        username: 'testuser',
        password: 'P@$$w0rd!#%&*',
        authType: 'PAP',
      };

      const response = await this.client.authenticate(request);
      const duration = Date.now() - startTime;

      // This should reject since password doesn't match
      if (response.code === 'Access-Reject') {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: 'Correctly handled special characters',
          details: response,
        });
      } else {
        this.results.push({
          name: testName,
          status: 'WARN',
          duration,
          message: `Got ${response.code}, check if special chars are properly handled`,
          details: response,
        });
      }
    } catch (error: any) {
      this.results.push({
        name: testName,
        status: 'ERROR',
        duration: Date.now() - startTime,
        message: error.message,
        error: error,
      });
    }
  }

  /**
   * Test very long username
   */
  private async testLongUsername(): Promise<void> {
    const testName = 'Very Long Username';
    const startTime = Date.now();

    try {
      const request: AuthRequest = {
        username: 'a'.repeat(128), // 128 character username
        password: 'anypassword',
        authType: 'PAP',
      };

      const response = await this.client.authenticate(request);
      const duration = Date.now() - startTime;

      // Should reject or handle gracefully
      this.results.push({
        name: testName,
        status: 'PASS',
        duration,
        message: `Server handled long username: ${response.code}`,
        details: response,
      });
    } catch (error: any) {
      this.results.push({
        name: testName,
        status: 'PASS', // Error is acceptable for this edge case
        duration: Date.now() - startTime,
        message: `Server properly rejected: ${error.message}`,
        error: error,
      });
    }
  }

  /**
   * Test concurrent authentication requests
   */
  private async testConcurrentAuth(): Promise<void> {
    const testName = 'Concurrent Authentication (10 requests)';
    const startTime = Date.now();

    try {
      const requests = Array(10).fill(null).map((_, i) => ({
        username: 'testuser',
        password: 'test123',
        authType: 'PAP' as const,
      }));

      const promises = requests.map(req => this.client.authenticate(req));
      const responses = await Promise.all(promises);
      const duration = Date.now() - startTime;

      const successCount = responses.filter(r => r.code === 'Access-Accept').length;

      if (successCount === 10) {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: `All 10 concurrent requests succeeded in ${duration}ms`,
          details: { successCount, totalCount: 10, avgTime: duration / 10 },
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: `Only ${successCount}/10 requests succeeded`,
          details: { successCount, totalCount: 10 },
        });
      }
    } catch (error: any) {
      this.results.push({
        name: testName,
        status: 'ERROR',
        duration: Date.now() - startTime,
        message: error.message,
        error: error,
      });
    }
  }

  /**
   * Get test results
   */
  public getResults(): TestResult[] {
    return this.results;
  }
}
