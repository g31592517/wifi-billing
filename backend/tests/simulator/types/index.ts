/**
 * Type definitions for the RADIUS simulator
 */

export interface TestResult {
  name: string;
  status: 'PASS' | 'FAIL' | 'ERROR' | 'WARN' | 'SKIP';
  duration: number;
  message: string;
  details?: any;
  error?: any;
}

export interface TestScenario {
  name: string;
  description: string;
  enabled: boolean;
  run: () => Promise<TestResult[]>;
}

export interface TestReport {
  timestamp: Date;
  duration: number;
  totalTests: number;
  passed: number;
  failed: number;
  errors: number;
  warnings: number;
  skipped: number;
  scenarios: ScenarioReport[];
  summary: TestSummary;
}

export interface ScenarioReport {
  name: string;
  description: string;
  duration: number;
  results: TestResult[];
  stats: {
    total: number;
    passed: number;
    failed: number;
    errors: number;
  };
}

export interface TestSummary {
  status: 'SUCCESS' | 'FAILURE' | 'PARTIAL';
  passRate: number;
  totalDuration: number;
  averageDuration: number;
  fastestTest: string;
  slowestTest: string;
}

export interface SimulatorConfig {
  radius: {
    server: string;
    authPort: number;
    acctPort: number;
    coaPort: number;
    secret: string;
    timeout: number;
    retries: number;
  };
  nas: {
    identifier: string;
    ipAddress: string;
    portType: string;
    portId: string;
  };
  simulation: {
    interimInterval: number;
    sessionDuration: number;
    dataRateKbps: number;
    burstRateKbps: number;
    concurrentSessions: number;
    delayBetweenRequests: number;
  };
  testUsers: TestUser[];
  scenarios: ScenarioConfig;
  reporting: ReportingConfig;
}

export interface TestUser {
  username: string;
  password: string;
  macAddress: string;
  expectedPackage?: string;
  expectedResult?: 'accept' | 'reject';
}

export interface ScenarioConfig {
  [key: string]: {
    enabled: boolean;
    description: string;
    [key: string]: any;
  };
}

export interface ReportingConfig {
  outputDir: string;
  logDir: string;
  format: string[];
  verbose: boolean;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  attribute?: string;
  expected?: any;
  actual?: any;
}

export interface SessionValidation {
  sessionId: string;
  username: string;
  validations: {
    authResponse: ValidationResult;
    accountingData: ValidationResult;
    vsaAttributes: ValidationResult;
    databaseRecords: ValidationResult;
  };
  overall: 'PASS' | 'FAIL';
}
