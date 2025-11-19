/**
 * Concurrency and Load Testing Scenarios
 * Tests system behavior under high concurrent load
 */

import { RadiusClient } from '../core/RadiusClient';
import { SessionSimulator, SessionConfig } from '../core/SessionSimulator';
import { TestResult } from '../types';

export class ConcurrencyTests {
  private client: RadiusClient;
  private results: TestResult[] = [];

  constructor(client: RadiusClient) {
    this.client = client;
  }

  /**
   * Run all concurrency tests
   */
  public async runAll(): Promise<TestResult[]> {
    this.results = [];

    await this.testParallelAuthentication();
    await this.testConcurrentSessions();
    await this.testHighLoad();
    await this.testRapidFireRequests();

    return this.results;
  }

  /**
   * Test parallel authentication requests
   */
  private async testParallelAuthentication(): Promise<void> {
    const testName = 'Parallel Authentication (50 users)';
    const startTime = Date.now();
    const concurrentUsers = 50;

    try {
      const promises = Array(concurrentUsers).fill(null).map((_, i) => 
        this.client.authenticate({
          username: 'testuser',
          password: 'test123',
          authType: 'PAP',
        })
      );

      const results = await Promise.all(promises);
      const duration = Date.now() - startTime;

      const successful = results.filter(r => r.code === 'Access-Accept').length;
      const failed = results.filter(r => r.code === 'Access-Reject').length;
      const avgResponseTime = duration / concurrentUsers;

      if (successful === concurrentUsers) {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: `All ${concurrentUsers} parallel authentications succeeded`,
          details: {
            concurrentUsers,
            successful,
            failed,
            avgResponseTime: `${avgResponseTime.toFixed(2)}ms`,
          },
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: `Only ${successful}/${concurrentUsers} authentications succeeded`,
          details: {
            concurrentUsers,
            successful,
            failed,
            avgResponseTime: `${avgResponseTime.toFixed(2)}ms`,
          },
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
   * Test concurrent active sessions
   */
  private async testConcurrentSessions(): Promise<void> {
    const testName = 'Concurrent Active Sessions (20 sessions)';
    const startTime = Date.now();
    const sessionCount = 20;

    try {
      const sessions: SessionSimulator[] = [];

      // Start all sessions
      for (let i = 0; i < sessionCount; i++) {
        const config: SessionConfig = {
          username: 'testuser',
          password: 'test123',
          duration: 30,
          interimInterval: 10,
          dataRateKbps: 512,
        };

        const session = new SessionSimulator(this.client, config);
        sessions.push(session);
        
        // Stagger session starts slightly
        await new Promise(resolve => setTimeout(resolve, 100));
        session.start().catch(err => console.error(`Session ${i} error:`, err));
      }

      // Let sessions run for a bit
      await new Promise(resolve => setTimeout(resolve, 15000));

      // Check how many are authenticated
      const authenticatedCount = sessions.filter(s => 
        s.getStats().authenticated
      ).length;

      // Stop all sessions
      await Promise.all(sessions.map(s => s.stop('Admin-Reset')));

      const duration = Date.now() - startTime;

      if (authenticatedCount >= sessionCount * 0.9) { // Allow 10% failure
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: `${authenticatedCount}/${sessionCount} sessions running concurrently`,
          details: {
            sessionCount,
            authenticatedCount,
            successRate: `${((authenticatedCount / sessionCount) * 100).toFixed(1)}%`,
          },
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: `Only ${authenticatedCount}/${sessionCount} sessions authenticated`,
          details: {
            sessionCount,
            authenticatedCount,
            successRate: `${((authenticatedCount / sessionCount) * 100).toFixed(1)}%`,
          },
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
   * Test high load with rapid sequential requests
   */
  private async testHighLoad(): Promise<void> {
    const testName = 'High Load (100 sequential auth requests)';
    const startTime = Date.now();
    const requestCount = 100;

    try {
      let successful = 0;
      let failed = 0;
      const responseTimes: number[] = [];

      for (let i = 0; i < requestCount; i++) {
        const reqStart = Date.now();
        
        try {
          const response = await this.client.authenticate({
            username: 'testuser',
            password: 'test123',
            authType: 'PAP',
          });

          responseTimes.push(Date.now() - reqStart);

          if (response.code === 'Access-Accept') {
            successful++;
          } else {
            failed++;
          }
        } catch (error) {
          failed++;
        }
      }

      const duration = Date.now() - startTime;
      const avgResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
      const maxResponseTime = Math.max(...responseTimes);
      const minResponseTime = Math.min(...responseTimes);
      const requestsPerSecond = (requestCount / (duration / 1000)).toFixed(2);

      if (successful >= requestCount * 0.95) { // Allow 5% failure
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: `${successful}/${requestCount} requests succeeded`,
          details: {
            requestCount,
            successful,
            failed,
            avgResponseTime: `${avgResponseTime.toFixed(2)}ms`,
            maxResponseTime: `${maxResponseTime}ms`,
            minResponseTime: `${minResponseTime}ms`,
            requestsPerSecond,
          },
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: `Only ${successful}/${requestCount} requests succeeded`,
          details: {
            requestCount,
            successful,
            failed,
            avgResponseTime: `${avgResponseTime.toFixed(2)}ms`,
          },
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
   * Test rapid-fire accounting requests
   */
  private async testRapidFireRequests(): Promise<void> {
    const testName = 'Rapid-Fire Accounting Requests';
    const startTime = Date.now();
    const requestCount = 50;

    try {
      const sessionId = `RAPID-${Date.now()}`;
      let successful = 0;
      let failed = 0;

      // Send burst of accounting requests
      const promises = Array(requestCount).fill(null).map((_, i) =>
        this.client.sendAccounting({
          statusType: 'Interim-Update',
          sessionId,
          username: 'testuser',
          macAddress: 'AA:BB:CC:DD:EE:FF',
          sessionTime: i * 10,
          inputOctets: i * 1024000,
          outputOctets: i * 512000,
        })
      );

      const results = await Promise.all(promises);
      const duration = Date.now() - startTime;

      successful = results.filter(r => r.success).length;
      failed = results.filter(r => !r.success).length;

      if (successful >= requestCount * 0.9) {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: `${successful}/${requestCount} accounting requests succeeded`,
          details: {
            requestCount,
            successful,
            failed,
            requestsPerSecond: (requestCount / (duration / 1000)).toFixed(2),
          },
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: `Only ${successful}/${requestCount} requests succeeded`,
          details: {
            requestCount,
            successful,
            failed,
          },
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
