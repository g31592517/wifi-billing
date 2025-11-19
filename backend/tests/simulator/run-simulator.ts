#!/usr/bin/env node
/**
 * MikroTik RADIUS Simulator - Main Test Runner
 * 
 * Comprehensive testing suite for RADIUS server implementation
 * Simulates real MikroTik router behavior
 */

import * as fs from 'fs';
import * as path from 'path';
import { RadiusClient, RadiusConfig, NasConfig } from './core/RadiusClient';
import { AuthenticationTests } from './scenarios/AuthenticationTests';
import { AccountingTests } from './scenarios/AccountingTests';
import { ConcurrencyTests } from './scenarios/ConcurrencyTests';
import { TestReport, ScenarioReport, SimulatorConfig } from './types';

class RadiusSimulator {
  private config: SimulatorConfig;
  private client: RadiusClient;
  private startTime: Date;
  private report: TestReport;

  constructor(configPath: string = './config/simulator.config.json') {
    const configFile = path.join(__dirname, configPath);
    this.config = JSON.parse(fs.readFileSync(configFile, 'utf-8'));
    this.startTime = new Date();
    
    this.report = {
      timestamp: this.startTime,
      duration: 0,
      totalTests: 0,
      passed: 0,
      failed: 0,
      errors: 0,
      warnings: 0,
      skipped: 0,
      scenarios: [],
      summary: {
        status: 'SUCCESS',
        passRate: 0,
        totalDuration: 0,
        averageDuration: 0,
        fastestTest: '',
        slowestTest: '',
      },
    };

    // Initialize RADIUS client
    const radiusConfig: RadiusConfig = {
      server: this.config.radius.server,
      authPort: this.config.radius.authPort,
      acctPort: this.config.radius.acctPort,
      coaPort: this.config.radius.coaPort,
      secret: this.config.radius.secret,
      timeout: this.config.radius.timeout,
      retries: this.config.radius.retries,
    };

    const nasConfig: NasConfig = {
      identifier: this.config.nas.identifier,
      ipAddress: this.config.nas.ipAddress,
      portType: this.config.nas.portType,
      portId: this.config.nas.portId,
    };

    this.client = new RadiusClient(radiusConfig, nasConfig);
  }

  /**
   * Run all test scenarios
   */
  public async run(): Promise<void> {
    console.log('\n' + '='.repeat(80));
    console.log('🧪 MikroTik RADIUS Simulator v1.0');
    console.log('='.repeat(80));
    console.log(`\n📡 RADIUS Server: ${this.config.radius.server}`);
    console.log(`🔐 Auth Port: ${this.config.radius.authPort}`);
    console.log(`📊 Acct Port: ${this.config.radius.acctPort}`);
    console.log(`🔄 CoA Port: ${this.config.radius.coaPort}`);
    console.log(`🌐 NAS: ${this.config.nas.identifier} (${this.config.nas.ipAddress})\n`);

    try {
      // Initialize client
      await this.client.initialize();
      console.log('✅ RADIUS client initialized\n');

      // Run test scenarios
      if (this.config.scenarios.basicAuth.enabled) {
        await this.runAuthenticationTests();
      }

      if (this.config.scenarios.accounting.enabled) {
        await this.runAccountingTests();
      }

      if (this.config.scenarios.concurrency.enabled) {
        await this.runConcurrencyTests();
      }

      // Calculate final stats
      this.calculateSummary();

      // Generate reports
      await this.generateReports();

      // Print summary
      this.printSummary();

      // Cleanup
      this.client.close();

      // Exit with appropriate code
      process.exit(this.report.failed === 0 && this.report.errors === 0 ? 0 : 1);

    } catch (error: any) {
      console.error('\n❌ Fatal Error:', error.message);
      console.error(error.stack);
      process.exit(1);
    }
  }

  /**
   * Run authentication test scenario
   */
  private async runAuthenticationTests(): Promise<void> {
    console.log('━'.repeat(80));
    console.log('🔐 AUTHENTICATION TESTS');
    console.log('━'.repeat(80) + '\n');

    const authTests = new AuthenticationTests(this.client);
    const scenarioStart = Date.now();
    const results = await authTests.runAll();
    const scenarioDuration = Date.now() - scenarioStart;

    this.printTestResults(results);

    const scenarioReport: ScenarioReport = {
      name: 'Authentication Tests',
      description: 'Tests user authentication with various scenarios',
      duration: scenarioDuration,
      results,
      stats: this.calculateScenarioStats(results),
    };

    this.report.scenarios.push(scenarioReport);
  }

  /**
   * Run accounting test scenario
   */
  private async runAccountingTests(): Promise<void> {
    console.log('\n' + '━'.repeat(80));
    console.log('📊 ACCOUNTING TESTS');
    console.log('━'.repeat(80) + '\n');

    const acctTests = new AccountingTests(this.client);
    const scenarioStart = Date.now();
    const results = await acctTests.runAll();
    const scenarioDuration = Date.now() - scenarioStart;

    this.printTestResults(results);

    const scenarioReport: ScenarioReport = {
      name: 'Accounting Tests',
      description: 'Tests session lifecycle and data usage tracking',
      duration: scenarioDuration,
      results,
      stats: this.calculateScenarioStats(results),
    };

    this.report.scenarios.push(scenarioReport);
  }

  /**
   * Run concurrency test scenario
   */
  private async runConcurrencyTests(): Promise<void> {
    console.log('\n' + '━'.repeat(80));
    console.log('⚡ CONCURRENCY & LOAD TESTS');
    console.log('━'.repeat(80) + '\n');

    const concTests = new ConcurrencyTests(this.client);
    const scenarioStart = Date.now();
    const results = await concTests.runAll();
    const scenarioDuration = Date.now() - scenarioStart;

    this.printTestResults(results);

    const scenarioReport: ScenarioReport = {
      name: 'Concurrency Tests',
      description: 'Tests system behavior under high concurrent load',
      duration: scenarioDuration,
      results,
      stats: this.calculateScenarioStats(results),
    };

    this.report.scenarios.push(scenarioReport);
  }

  /**
   * Print test results
   */
  private printTestResults(results: any[]): void {
    results.forEach((result) => {
      const icon = result.status === 'PASS' ? '✅' : 
                   result.status === 'FAIL' ? '❌' : 
                   result.status === 'ERROR' ? '💥' :
                   result.status === 'WARN' ? '⚠️' : '⏭️';
      
      console.log(`${icon} ${result.name}`);
      console.log(`   ${result.message} (${result.duration}ms)`);
      
      if (result.status !== 'PASS' && result.details) {
        console.log(`   Details:`, JSON.stringify(result.details, null, 2));
      }
      console.log('');
    });
  }

  /**
   * Calculate scenario statistics
   */
  private calculateScenarioStats(results: any[]) {
    return {
      total: results.length,
      passed: results.filter(r => r.status === 'PASS').length,
      failed: results.filter(r => r.status === 'FAIL').length,
      errors: results.filter(r => r.status === 'ERROR').length,
    };
  }

  /**
   * Calculate summary statistics
   */
  private calculateSummary(): void {
    this.report.duration = Date.now() - this.startTime.getTime();

    // Aggregate all results
    const allResults: any[] = [];
    this.report.scenarios.forEach(scenario => {
      allResults.push(...scenario.results);
    });

    this.report.totalTests = allResults.length;
    this.report.passed = allResults.filter(r => r.status === 'PASS').length;
    this.report.failed = allResults.filter(r => r.status === 'FAIL').length;
    this.report.errors = allResults.filter(r => r.status === 'ERROR').length;
    this.report.warnings = allResults.filter(r => r.status === 'WARN').length;
    this.report.skipped = allResults.filter(r => r.status === 'SKIP').length;

    // Calculate pass rate
    this.report.summary.passRate = (this.report.passed / this.report.totalTests) * 100;
    this.report.summary.totalDuration = this.report.duration;
    this.report.summary.averageDuration = this.report.duration / this.report.totalTests;

    // Find fastest and slowest tests
    if (allResults.length > 0) {
      const sorted = [...allResults].sort((a, b) => a.duration - b.duration);
      this.report.summary.fastestTest = `${sorted[0].name} (${sorted[0].duration}ms)`;
      this.report.summary.slowestTest = `${sorted[sorted.length - 1].name} (${sorted[sorted.length - 1].duration}ms)`;
    }

    // Determine overall status
    if (this.report.errors > 0) {
      this.report.summary.status = 'FAILURE';
    } else if (this.report.failed > 0) {
      this.report.summary.status = 'PARTIAL';
    } else {
      this.report.summary.status = 'SUCCESS';
    }
  }

  /**
   * Generate test reports
   */
  private async generateReports(): Promise<void> {
    const outputDir = this.config.reporting.outputDir;

    // Create output directory if it doesn't exist
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Generate JSON report
    const jsonReport = path.join(outputDir, `report-${Date.now()}.json`);
    fs.writeFileSync(jsonReport, JSON.stringify(this.report, null, 2));
    console.log(`\n📄 JSON Report: ${jsonReport}`);

    // Generate HTML report if enabled
    if (this.config.reporting.format.includes('html')) {
      const htmlReport = await this.generateHTMLReport();
      const htmlPath = path.join(outputDir, `report-${Date.now()}.html`);
      fs.writeFileSync(htmlPath, htmlReport);
      console.log(`📄 HTML Report: ${htmlPath}`);
    }
  }

  /**
   * Generate HTML report
   */
  private async generateHTMLReport(): Promise<string> {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>RADIUS Simulator Test Report</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        h1 { color: #333; margin-bottom: 10px; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin: 30px 0; }
        .stat-card { padding: 20px; border-radius: 6px; text-align: center; }
        .stat-card.success { background: #d4edda; color: #155724; }
        .stat-card.error { background: #f8d7da; color: #721c24; }
        .stat-card.info { background: #d1ecf1; color: #0c5460; }
        .stat-value { font-size: 36px; font-weight: bold; }
        .stat-label { font-size: 14px; margin-top: 5px; }
        .scenario { margin: 30px 0; padding: 20px; background: #f9f9f9; border-radius: 6px; }
        .test-result { padding: 15px; margin: 10px 0; border-left: 4px solid #ccc; background: white; }
        .test-result.pass { border-color: #28a745; }
        .test-result.fail { border-color: #dc3545; }
        .test-result.error { border-color: #ffc107; }
        .test-name { font-weight: bold; margin-bottom: 5px; }
        .test-message { color: #666; font-size: 14px; }
        .duration { color: #999; font-size: 12px; }
    </style>
</head>
<body>
    <div class="container">
        <h1>🧪 RADIUS Simulator Test Report</h1>
        <p>Generated: ${this.report.timestamp.toISOString()}</p>
        
        <div class="summary">
            <div class="stat-card ${this.report.summary.status === 'SUCCESS' ? 'success' : 'error'}">
                <div class="stat-value">${this.report.summary.passRate.toFixed(1)}%</div>
                <div class="stat-label">Pass Rate</div>
            </div>
            <div class="stat-card info">
                <div class="stat-value">${this.report.passed}</div>
                <div class="stat-label">Passed</div>
            </div>
            <div class="stat-card ${this.report.failed > 0 ? 'error' : 'info'}">
                <div class="stat-value">${this.report.failed}</div>
                <div class="stat-label">Failed</div>
            </div>
            <div class="stat-card info">
                <div class="stat-value">${(this.report.duration / 1000).toFixed(1)}s</div>
                <div class="stat-label">Duration</div>
            </div>
        </div>

        ${this.report.scenarios.map(scenario => `
            <div class="scenario">
                <h2>${scenario.name}</h2>
                <p>${scenario.description}</p>
                <p><strong>Duration:</strong> ${scenario.duration}ms | 
                   <strong>Passed:</strong> ${scenario.stats.passed}/${scenario.stats.total}</p>
                
                ${scenario.results.map(result => `
                    <div class="test-result ${result.status.toLowerCase()}">
                        <div class="test-name">${result.name}</div>
                        <div class="test-message">${result.message}</div>
                        <div class="duration">${result.duration}ms</div>
                    </div>
                `).join('')}
            </div>
        `).join('')}
    </div>
</body>
</html>
    `;
  }

  /**
   * Print final summary
   */
  private printSummary(): void {
    console.log('\n' + '='.repeat(80));
    console.log('📊 TEST SUMMARY');
    console.log('='.repeat(80));
    console.log(`\nTotal Tests: ${this.report.totalTests}`);
    console.log(`✅ Passed: ${this.report.passed}`);
    console.log(`❌ Failed: ${this.report.failed}`);
    console.log(`💥 Errors: ${this.report.errors}`);
    console.log(`⚠️  Warnings: ${this.report.warnings}`);
    console.log(`\n📈 Pass Rate: ${this.report.summary.passRate.toFixed(1)}%`);
    console.log(`⏱️  Total Duration: ${(this.report.duration / 1000).toFixed(2)}s`);
    console.log(`⚡ Fastest Test: ${this.report.summary.fastestTest}`);
    console.log(`🐌 Slowest Test: ${this.report.summary.slowestTest}`);
    console.log(`\n${this.report.summary.status === 'SUCCESS' ? '🎉 ALL TESTS PASSED!' : '⚠️  SOME TESTS FAILED'}`);
    console.log('='.repeat(80) + '\n');
  }
}

// Run simulator
const simulator = new RadiusSimulator();
simulator.run();
