#!/usr/bin/env node
/**
 * Master Test Runner
 * Runs comprehensive RADIUS simulation and M-Pesa mock tests
 * Generates detailed reports
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync, spawn } from 'child_process';

interface TestSuiteResult {
  name: string;
  passed: number;
  failed: number;
  errors: number;
  duration: number;
  details: any[];
}

interface MasterTestReport {
  timestamp: Date;
  totalDuration: number;
  suites: TestSuiteResult[];
  summary: {
    totalTests: number;
    totalPassed: number;
    totalFailed: number;
    totalErrors: number;
    overallStatus: 'SUCCESS' | 'PARTIAL' | 'FAILURE';
  };
}

class MasterTestRunner {
  private report: MasterTestReport;
  private serverProcess: any;
  private startTime: Date;

  constructor() {
    this.startTime = new Date();
    this.report = {
      timestamp: this.startTime,
      totalDuration: 0,
      suites: [],
      summary: {
        totalTests: 0,
        totalPassed: 0,
        totalFailed: 0,
        totalErrors: 0,
        overallStatus: 'SUCCESS',
      },
    };
  }

  /**
   * Check if RADIUS server is running
   */
  private async checkServerRunning(): Promise<boolean> {
    try {
      const result = execSync('lsof -i :1812 -i :1813 2>/dev/null | grep LISTEN', { encoding: 'utf-8' });
      return result.length > 0;
    } catch {
      return false;
    }
  }

  /**
   * Start RADIUS server in background
   */
  private async startServer(): Promise<void> {
    console.log('🚀 Starting RADIUS server...\n');
    
    this.serverProcess = spawn('npm', ['run', 'dev'], {
      cwd: path.join(__dirname, '..'),
      detached: true,
      stdio: 'ignore',
    });

    // Wait for server to start
    await new Promise(resolve => setTimeout(resolve, 5000));

    const running = await this.checkServerRunning();
    if (running) {
      console.log('✅ RADIUS server started successfully\n');
    } else {
      console.log('⚠️  RADIUS server may not have started properly\n');
    }
  }

  /**
   * Stop RADIUS server
   */
  private stopServer(): void {
    if (this.serverProcess) {
      try {
        process.kill(-this.serverProcess.pid);
        console.log('\n✅ RADIUS server stopped\n');
      } catch (error) {
        console.log('\n⚠️  Could not stop server process\n');
      }
    }
  }

  /**
   * Run RADIUS simulator tests
   */
  private async runRadiusSimulator(): Promise<void> {
    console.log('\n' + '='.repeat(80));
    console.log('🧪 RUNNING RADIUS SIMULATOR TESTS');
    console.log('='.repeat(80) + '\n');

    const suiteStart = Date.now();

    try {
      // Note: We'll run the simulator in a simpler way since it's complex
      console.log('📡 Attempting to run RADIUS simulator...\n');
      
      // Check if simulator exists
      const simulatorPath = path.join(__dirname, 'simulator', 'run-simulator.ts');
      if (!fs.existsSync(simulatorPath)) {
        console.log('⚠️  Simulator not found at expected path, skipping...\n');
        this.report.suites.push({
          name: 'RADIUS Simulator',
          passed: 0,
          failed: 0,
          errors: 1,
          duration: Date.now() - suiteStart,
          details: [{ error: 'Simulator script not found' }],
        });
        return;
      }

      // Try to run simulator (may fail due to dependencies)
      try {
        const output = execSync('npx tsx tests/simulator/run-simulator.ts', {
          cwd: path.join(__dirname, '..'),
          encoding: 'utf-8',
          timeout: 120000, // 2 minutes
        });

        console.log(output);

        // Parse output for results (simplified)
        const passed = (output.match(/✅/g) || []).length;
        const failed = (output.match(/❌/g) || []).length;

        this.report.suites.push({
          name: 'RADIUS Simulator',
          passed,
          failed,
          errors: 0,
          duration: Date.now() - suiteStart,
          details: [{ output: 'See console output above' }],
        });

      } catch (execError: any) {
        console.log('⚠️  Simulator encountered issues, this is expected if types are not fully resolved\n');
        console.log(execError.message);
        
        this.report.suites.push({
          name: 'RADIUS Simulator',
          passed: 0,
          failed: 0,
          errors: 1,
          duration: Date.now() - suiteStart,
          details: [{ note: 'Simulator needs type definitions installed' }],
        });
      }

    } catch (error: any) {
      console.error('❌ RADIUS Simulator Error:', error.message);
      
      this.report.suites.push({
        name: 'RADIUS Simulator',
        passed: 0,
        failed: 0,
        errors: 1,
        duration: Date.now() - suiteStart,
        details: [{ error: error.message }],
      });
    }
  }

  /**
   * Run M-Pesa mock tests
   */
  private async runMPesaTests(): Promise<void> {
    console.log('\n' + '='.repeat(80));
    console.log('💰 RUNNING M-PESA MOCK TESTS');
    console.log('='.repeat(80) + '\n');

    const suiteStart = Date.now();

    try {
      const output = execSync('npx tsx tests/mpesa-mock-tests.ts', {
        cwd: path.join(__dirname, '..'),
        encoding: 'utf-8',
        timeout: 60000,
      });

      console.log(output);

      // Parse results
      const passMatch = output.match(/✅\s+(\d+)/);
      const failMatch = output.match(/❌\s+(\d+)/);
      const errorMatch = output.match(/💥\s+(\d+)/);

      const passed = passMatch ? parseInt(passMatch[1]) : 0;
      const failed = failMatch ? parseInt(failMatch[1]) : 0;
      const errors = errorMatch ? parseInt(errorMatch[1]) : 0;

      this.report.suites.push({
        name: 'M-Pesa Mock Tests',
        passed,
        failed,
        errors,
        duration: Date.now() - suiteStart,
        details: [{ output: 'See console output above' }],
      });

    } catch (error: any) {
      console.error('❌ M-Pesa Tests Error:', error.message);
      
      this.report.suites.push({
        name: 'M-Pesa Mock Tests',
        passed: 0,
        failed: 0,
        errors: 1,
        duration: Date.now() - suiteStart,
        details: [{ error: error.message }],
      });
    }
  }

  /**
   * Calculate final summary
   */
  private calculateSummary(): void {
    this.report.totalDuration = Date.now() - this.startTime.getTime();

    this.report.suites.forEach(suite => {
      this.report.summary.totalTests += suite.passed + suite.failed + suite.errors;
      this.report.summary.totalPassed += suite.passed;
      this.report.summary.totalFailed += suite.failed;
      this.report.summary.totalErrors += suite.errors;
    });

    if (this.report.summary.totalErrors > 0) {
      this.report.summary.overallStatus = 'FAILURE';
    } else if (this.report.summary.totalFailed > 0) {
      this.report.summary.overallStatus = 'PARTIAL';
    } else {
      this.report.summary.overallStatus = 'SUCCESS';
    }
  }

  /**
   * Generate reports
   */
  private async generateReports(): Promise<void> {
    const reportsDir = path.join(__dirname, '..', 'reports');
    
    // Create reports directory
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }

    // JSON Report
    const jsonPath = path.join(reportsDir, `test-report-${Date.now()}.json`);
    fs.writeFileSync(jsonPath, JSON.stringify(this.report, null, 2));
    console.log(`\n📄 JSON Report saved: ${jsonPath}`);

    // Text Summary
    const textPath = path.join(reportsDir, `test-summary-${Date.now()}.txt`);
    const textContent = this.generateTextSummary();
    fs.writeFileSync(textPath, textContent);
    console.log(`📄 Text Summary saved: ${textPath}`);
  }

  /**
   * Generate text summary
   */
  private generateTextSummary(): string {
    let summary = '================================================================================\n';
    summary += '                    RADIUS ISP BILLING - TEST REPORT                           \n';
    summary += '================================================================================\n\n';
    summary += `Timestamp: ${this.report.timestamp.toISOString()}\n`;
    summary += `Total Duration: ${(this.report.totalDuration / 1000).toFixed(2)}s\n\n`;

    summary += '--- TEST SUITES ---\n\n';
    this.report.suites.forEach(suite => {
      summary += `${suite.name}:\n`;
      summary += `  Passed: ${suite.passed}\n`;
      summary += `  Failed: ${suite.failed}\n`;
      summary += `  Errors: ${suite.errors}\n`;
      summary += `  Duration: ${(suite.duration / 1000).toFixed(2)}s\n\n`;
    });

    summary += '--- OVERALL SUMMARY ---\n\n';
    summary += `Total Tests: ${this.report.summary.totalTests}\n`;
    summary += `✅ Passed: ${this.report.summary.totalPassed}\n`;
    summary += `❌ Failed: ${this.report.summary.totalFailed}\n`;
    summary += `💥 Errors: ${this.report.summary.totalErrors}\n`;
    summary += `\nStatus: ${this.report.summary.overallStatus}\n`;
    summary += '\n================================================================================\n';

    return summary;
  }

  /**
   * Print console summary
   */
  private printSummary(): void {
    console.log('\n' + '='.repeat(80));
    console.log('📊 FINAL TEST SUMMARY');
    console.log('='.repeat(80));
    
    console.log(`\n📅 Timestamp: ${this.report.timestamp.toISOString()}`);
    console.log(`⏱️  Total Duration: ${(this.report.totalDuration / 1000).toFixed(2)}s\n`);

    console.log('--- Test Suites ---\n');
    this.report.suites.forEach(suite => {
      const icon = suite.errors > 0 ? '💥' : suite.failed > 0 ? '⚠️' : '✅';
      console.log(`${icon} ${suite.name}`);
      console.log(`   Passed: ${suite.passed} | Failed: ${suite.failed} | Errors: ${suite.errors}`);
      console.log(`   Duration: ${(suite.duration / 1000).toFixed(2)}s\n`);
    });

    console.log('--- Overall ---\n');
    console.log(`Total Tests: ${this.report.summary.totalTests}`);
    console.log(`✅ Passed: ${this.report.summary.totalPassed}`);
    console.log(`❌ Failed: ${this.report.summary.totalFailed}`);
    console.log(`💥 Errors: ${this.report.summary.totalErrors}`);
    
    const statusIcon = this.report.summary.overallStatus === 'SUCCESS' ? '🎉' : 
                       this.report.summary.overallStatus === 'PARTIAL' ? '⚠️' : '❌';
    console.log(`\n${statusIcon} Overall Status: ${this.report.summary.overallStatus}`);
    console.log('='.repeat(80) + '\n');
  }

  /**
   * Main execution
   */
  async run(): Promise<void> {
    try {
      console.log('\n' + '='.repeat(80));
      console.log('🧪 RADIUS ISP BILLING - COMPREHENSIVE TEST SUITE');
      console.log('='.repeat(80) + '\n');

      // Check if server is already running
      const serverRunning = await this.checkServerRunning();
      
      if (!serverRunning) {
        console.log('⚠️  RADIUS server not detected, starting in background...\n');
        await this.startServer();
      } else {
        console.log('✅ RADIUS server already running\n');
      }

      // Seed database
      console.log('🌱 Seeding database...\n');
      try {
        execSync('npm run seed', { 
          cwd: path.join(__dirname, '..'),
          stdio: 'inherit',
        });
        console.log('✅ Database seeded\n');
      } catch {
        console.log('⚠️  Database seed skipped or already seeded\n');
      }

      // Run test suites
      await this.runRadiusSimulator();
      await this.runMPesaTests();

      // Calculate and generate reports
      this.calculateSummary();
      await this.generateReports();
      this.printSummary();

      // Cleanup
      if (!serverRunning && this.serverProcess) {
        this.stopServer();
      }

      // Exit with appropriate code
      const exitCode = this.report.summary.overallStatus === 'SUCCESS' ? 0 : 1;
      process.exit(exitCode);

    } catch (error: any) {
      console.error('\n💥 Fatal Error:', error.message);
      console.error(error.stack);
      
      if (this.serverProcess) {
        this.stopServer();
      }
      
      process.exit(1);
    }
  }
}

// Execute
const runner = new MasterTestRunner();
runner.run();
