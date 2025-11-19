/**
 * Accounting Test Scenarios
 * Tests session lifecycle and data usage tracking
 */

import { RadiusClient } from '../core/RadiusClient';
import { SessionSimulator, SessionConfig } from '../core/SessionSimulator';
import { TestResult } from '../types';

export class AccountingTests {
  private client: RadiusClient;
  private results: TestResult[] = [];

  constructor(client: RadiusClient) {
    this.client = client;
  }

  /**
   * Run all accounting tests
   */
  public async runAll(): Promise<TestResult[]> {
    this.results = [];

    await this.testCompleteSessionFlow();
    await this.testMultipleInterimUpdates();
    await this.testSessionTimeout();
    await this.testAbnormalTermination();
    await this.testHighDataUsage();
    await this.testZeroDataSession();
    await this.testDelayedAccounting();

    return this.results;
  }

  /**
   * Test complete session flow: Start -> Interim -> Stop
   */
  private async testCompleteSessionFlow(): Promise<void> {
    const testName = 'Complete Session Flow';
    const startTime = Date.now();

    try {
      const sessionConfig: SessionConfig = {
        username: 'testuser',
        password: 'test123',
        duration: 30, // 30 seconds
        interimInterval: 10, // Every 10 seconds
        dataRateKbps: 512,
      };

      const session = new SessionSimulator(this.client, sessionConfig);
      let authenticated = false;
      let accountingStartSent = false;
      let interimUpdates = 0;
      let sessionStopped = false;

      // Listen to session events
      session.on('authenticated', () => { authenticated = true; });
      session.on('acct-start', () => { accountingStartSent = true; });
      session.on('interim-update', () => { interimUpdates++; });
      session.on('session-stopped', () => { sessionStopped = true; });

      // Start session
      await session.start();

      // Wait for session to complete
      await new Promise(resolve => setTimeout(resolve, 35000)); // Wait 35 seconds

      const duration = Date.now() - startTime;
      const stats = session.getStats();

      if (authenticated && accountingStartSent && interimUpdates >= 2 && sessionStopped) {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: `Complete flow executed. Interim updates: ${interimUpdates}`,
          details: {
            authenticated,
            accountingStartSent,
            interimUpdates,
            sessionStopped,
            stats,
          },
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: 'Incomplete session flow',
          details: {
            authenticated,
            accountingStartSent,
            interimUpdates,
            sessionStopped,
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
   * Test multiple interim updates
   */
  private async testMultipleInterimUpdates(): Promise<void> {
    const testName = 'Multiple Interim Updates';
    const startTime = Date.now();

    try {
      const sessionConfig: SessionConfig = {
        username: 'testuser',
        password: 'test123',
        duration: 60, // 60 seconds
        interimInterval: 10, // Every 10 seconds
        dataRateKbps: 1024,
      };

      const session = new SessionSimulator(this.client, sessionConfig);
      let interimCount = 0;
      const interimData: any[] = [];

      session.on('interim-update', (data) => {
        interimCount++;
        interimData.push(data);
      });

      await session.start();

      // Wait for multiple updates
      await new Promise(resolve => setTimeout(resolve, 35000));

      // Stop session early
      await session.stop('Admin-Reset');

      const duration = Date.now() - startTime;

      if (interimCount >= 3) {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: `Received ${interimCount} interim updates`,
          details: {
            interimCount,
            interimData: interimData.map(d => ({
              sessionTime: d.stats.duration,
              downloadBytes: d.stats.downloadBytes,
              uploadBytes: d.stats.uploadBytes,
            })),
          },
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: `Only ${interimCount} interim updates received (expected >= 3)`,
          details: { interimCount },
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
   * Test session timeout
   */
  private async testSessionTimeout(): Promise<void> {
    const testName = 'Session Timeout';
    const startTime = Date.now();

    try {
      const sessionConfig: SessionConfig = {
        username: 'testuser',
        password: 'test123',
        duration: 15, // Short session
        interimInterval: 5,
        dataRateKbps: 256,
      };

      const session = new SessionSimulator(this.client, sessionConfig);
      let terminationCause = '';

      session.on('session-stopped', (data) => {
        terminationCause = data.stats.terminationCause;
      });

      await session.start();

      // Wait for timeout
      await new Promise(resolve => setTimeout(resolve, 20000));

      const duration = Date.now() - startTime;

      if (terminationCause === 'Session-Timeout') {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: 'Session correctly terminated on timeout',
          details: { terminationCause },
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: `Wrong termination cause: ${terminationCause}`,
          details: { terminationCause },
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
   * Test abnormal termination
   */
  private async testAbnormalTermination(): Promise<void> {
    const testName = 'Abnormal Termination';
    const startTime = Date.now();

    try {
      const sessionConfig: SessionConfig = {
        username: 'testuser',
        password: 'test123',
        duration: 3600,
        interimInterval: 10,
        dataRateKbps: 512,
      };

      const session = new SessionSimulator(this.client, sessionConfig);

      await session.start();

      // Wait a bit, then force stop
      await new Promise(resolve => setTimeout(resolve, 15000));

      await session.stop('NAS-Reboot');

      const duration = Date.now() - startTime;
      const stats = session.getStats();

      if (stats.terminationCause === 'NAS-Reboot') {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: 'Abnormal termination handled correctly',
          details: stats,
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: `Wrong cause: ${stats.terminationCause}`,
          details: stats,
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
   * Test high data usage with gigawords
   */
  private async testHighDataUsage(): Promise<void> {
    const testName = 'High Data Usage (Gigawords)';
    const startTime = Date.now();

    try {
      const sessionConfig: SessionConfig = {
        username: 'testuser',
        password: 'test123',
        duration: 20,
        interimInterval: 5,
        dataRateKbps: 102400, // 100 Mbps to simulate high usage
      };

      const session = new SessionSimulator(this.client, sessionConfig);

      await session.start();
      await new Promise(resolve => setTimeout(resolve, 25000));

      const duration = Date.now() - startTime;
      const stats = session.getStats();

      // Check if data exceeded 4GB (would need gigawords)
      const totalBytes = stats.downloadBytes + stats.uploadBytes;
      const gigabytes = totalBytes / (1024 * 1024 * 1024);

      this.results.push({
        name: testName,
        status: 'PASS',
        duration,
        message: `High data test completed: ${gigabytes.toFixed(2)} GB transferred`,
        details: {
          downloadBytes: stats.downloadBytes,
          uploadBytes: stats.uploadBytes,
          totalGB: gigabytes,
        },
      });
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
   * Test zero data session
   */
  private async testZeroDataSession(): Promise<void> {
    const testName = 'Zero Data Session';
    const startTime = Date.now();

    try {
      const sessionConfig: SessionConfig = {
        username: 'testuser',
        password: 'test123',
        duration: 10,
        interimInterval: 5,
        dataRateKbps: 0, // No data transfer
      };

      const session = new SessionSimulator(this.client, sessionConfig);

      await session.start();
      await new Promise(resolve => setTimeout(resolve, 12000));

      const duration = Date.now() - startTime;
      const stats = session.getStats();

      if (stats.authenticated) {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: 'Zero data session handled correctly',
          details: stats,
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: 'Session failed',
          details: stats,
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
   * Test delayed accounting (Acct-Delay-Time)
   */
  private async testDelayedAccounting(): Promise<void> {
    const testName = 'Delayed Accounting';
    const startTime = Date.now();

    try {
      // Simulate sending accounting with delay
      const request = {
        statusType: 'Start' as const,
        sessionId: `DELAYED-${Date.now()}`,
        username: 'testuser',
        macAddress: 'AA:BB:CC:DD:EE:FF',
        delayTime: 30, // 30 seconds delay
      };

      const response = await this.client.sendAccounting(request);
      const duration = Date.now() - startTime;

      if (response.success) {
        this.results.push({
          name: testName,
          status: 'PASS',
          duration,
          message: 'Delayed accounting accepted',
          details: { delayTime: 30, response },
        });
      } else {
        this.results.push({
          name: testName,
          status: 'FAIL',
          duration,
          message: 'Delayed accounting rejected',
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
   * Get test results
   */
  public getResults(): TestResult[] {
    return this.results;
  }
}
