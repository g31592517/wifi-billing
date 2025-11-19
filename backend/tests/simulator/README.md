# 🧪 MikroTik RADIUS Simulator

A comprehensive testing framework that simulates real MikroTik router behavior to test your RADIUS server implementation without physical hardware.

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running Tests](#running-tests)
- [Test Scenarios](#test-scenarios)
- [Understanding Results](#understanding-results)
- [Advanced Usage](#advanced-usage)
- [Troubleshooting](#troubleshooting)

---

## 🎯 Overview

This simulator provides exhaustive testing of RADIUS server functionality by emulating MikroTik RouterOS behavior across authentication, accounting, and dynamic session management (CoA/DM). It's designed to catch edge cases and ensure your RADIUS implementation handles real-world scenarios correctly.

**What it tests:**
- ✅ RADIUS Authentication (PAP & CHAP)
- ✅ RADIUS Accounting (Start, Interim, Stop)
- ✅ Session lifecycle management
- ✅ Data usage tracking
- ✅ Concurrent user sessions
- ✅ High load scenarios
- ✅ CoA/Disconnect-Message handling
- ✅ Vendor-Specific Attributes (VSA)
- ✅ Error conditions and edge cases

---

## 🚀 Features

### Realistic Router Simulation
- Authentic MikroTik packet structure
- Correct RADIUS attribute encoding
- Proper timing and intervals
- MAC address and IP generation
- Realistic data usage patterns

### Comprehensive Test Coverage
- **Authentication Tests**: 9 test cases covering valid/invalid credentials, PAP/CHAP, special characters, concurrent auth
- **Accounting Tests**: 7 test cases covering complete session lifecycle, interim updates, timeouts, high data usage
- **Concurrency Tests**: 4 test cases testing parallel authentications, concurrent sessions, high load
- **Edge Case Tests**: Malformed packets, zero data sessions, delayed accounting

### Advanced Features
- Multi-format reports (JSON, HTML)
- Detailed logging
- Performance metrics
- Configurable test parameters
- CI/CD integration ready
- MongoDB validation (optional)

---

## 📦 Installation

### Prerequisites
```bash
# Node.js 18+ and npm
node --version  # v18.0.0 or higher
npm --version

# Your RADIUS server should be running
# Typically on ports 1812 (auth), 1813 (acct), 1700 (CoA)
```

### Install Dependencies

```bash
cd backend/tests/simulator
npm install
```

Required packages (already in backend package.json):
- `radius` - RADIUS packet encoding/decoding
- `dgram` - UDP socket communication (Node.js built-in)
- `@types/node` - TypeScript definitions

---

## ⚙️ Configuration

### Configuration File

Edit `config/simulator.config.json`:

```json
{
  "radius": {
    "server": "127.0.0.1",         // Your RADIUS server IP
    "authPort": 1812,              // Authentication port
    "acctPort": 1813,              // Accounting port
    "coaPort": 1700,               // CoA/DM port
    "secret": "testing123",        // Shared secret
    "timeout": 5000,               // Response timeout (ms)
    "retries": 3                   // Retry attempts
  },
  "nas": {
    "identifier": "mikrotik-sim-01",  // NAS identifier
    "ipAddress": "192.168.1.1",       // NAS IP address
    "portType": "Wireless-802.11",    // NAS port type
    "portId": "0"                     // Port ID
  },
  "simulation": {
    "interimInterval": 300,         // Interim update interval (seconds)
    "sessionDuration": 3600,        // Default session duration (seconds)
    "dataRateKbps": 512,            // Simulated data rate
    "burstRateKbps": 1024,          // Burst data rate
    "concurrentSessions": 10,       // Number of concurrent sessions
    "delayBetweenRequests": 100     // Delay between requests (ms)
  },
  "testUsers": [
    {
      "username": "testuser",
      "password": "test123",
      "macAddress": "AA:BB:CC:DD:EE:01",
      "expectedPackage": "hourly"
    }
  ],
  "scenarios": {
    "basicAuth": { "enabled": true },
    "accounting": { "enabled": true },
    "concurrency": { "enabled": true, "users": 50 },
    "coa": { "enabled": false },
    "malformed": { "enabled": false }
  },
  "reporting": {
    "outputDir": "./tests/simulator/reports",
    "logDir": "./tests/simulator/logs",
    "format": ["json", "html"],
    "verbose": true
  }
}
```

### Environment Variables

Alternatively, use environment variables:

```bash
export RADIUS_SERVER=127.0.0.1
export RADIUS_SECRET=testing123
export RADIUS_AUTH_PORT=1812
export RADIUS_ACCT_PORT=1813
export RADIUS_COA_PORT=1700
```

---

## 🏃 Running Tests

### Quick Start

```bash
# From backend/tests/simulator directory
npm run test

# Or directly
npx tsx run-simulator.ts
```

### Run Specific Scenarios

```bash
# Only authentication tests
npx tsx run-simulator.ts --scenarios=auth

# Only accounting tests
npx tsx run-simulator.ts --scenarios=accounting

# Multiple scenarios
npx tsx run-simulator.ts --scenarios=auth,accounting

# All scenarios
npx tsx run-simulator.ts --scenarios=all
```

### Verbose Output

```bash
# Detailed logging
npx tsx run-simulator.ts --verbose

# Debug mode
DEBUG=radius:* npx tsx run-simulator.ts
```

### CI/CD Mode

```bash
# Machine-readable output, exit codes
npx tsx run-simulator.ts --ci

# Generate only JSON report
npx tsx run-simulator.ts --format=json
```

---

## 📊 Test Scenarios

### 1. Authentication Tests

**Covers:**
- ✅ Valid user with PAP authentication
- ✅ Valid user with CHAP authentication
- ✅ Invalid password rejection
- ✅ Non-existent user rejection
- ✅ MAC address authentication
- ✅ Empty credentials handling
- ✅ Special characters in passwords
- ✅ Very long usernames
- ✅ Concurrent authentication (10+ users)

**Expected Behavior:**
- Valid credentials → `Access-Accept` with VSA attributes
- Invalid credentials → `Access-Reject`
- Server should include `Mikrotik-Rate-Limit`, `Session-Timeout`, etc.

### 2. Accounting Tests

**Covers:**
- ✅ Complete session flow (Start → Interim → Stop)
- ✅ Multiple interim updates with progressive data
- ✅ Session timeout handling
- ✅ Abnormal termination (NAS-Reboot, Lost-Carrier)
- ✅ High data usage (gigawords for >4GB)
- ✅ Zero data sessions
- ✅ Delayed accounting (Acct-Delay-Time)

**Expected Behavior:**
- All accounting requests → `Accounting-Response`
- Data usage properly tracked in MongoDB
- Session state correctly updated
- Quota enforcement working

### 3. Concurrency Tests

**Covers:**
- ✅ Parallel authentication (50 users simultaneously)
- ✅ Concurrent active sessions (20+ sessions)
- ✅ High load (100 sequential requests)
- ✅ Rapid-fire accounting bursts

**Expected Behavior:**
- No request timeouts
- All responses within acceptable time
- No data corruption or race conditions
- Server remains stable

### 4. CoA/Disconnect Tests (Optional)

**Covers:**
- ✅ Disconnect-Message reception
- ✅ CoA-Request handling
- ✅ Session state synchronization
- ✅ ACK/NAK responses

**Expected Behavior:**
- Simulator acknowledges CoA/DM packets
- Proper response codes
- Session properly terminated

---

## 📈 Understanding Results

### Console Output

```
🧪 MikroTik RADIUS Simulator v1.0
================================================================================

📡 RADIUS Server: 127.0.0.1
🔐 Auth Port: 1812
📊 Acct Port: 1813

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔐 AUTHENTICATION TESTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✅ Valid User - PAP Authentication
   Authentication successful. Session-Timeout: 3600 (45ms)

✅ Valid User - CHAP Authentication
   CHAP authentication successful (52ms)

✅ Invalid Password - Should Reject
   Correctly rejected invalid password (38ms)

📊 TEST SUMMARY
================================================================================
Total Tests: 25
✅ Passed: 23
❌ Failed: 2
💥 Errors: 0
⚠️  Warnings: 0

📈 Pass Rate: 92.0%
⏱️  Total Duration: 45.23s

🎉 TESTS COMPLETED!
```

### JSON Report

Located in `./reports/report-[timestamp].json`:

```json
{
  "timestamp": "2025-01-09T12:00:00.000Z",
  "duration": 45230,
  "totalTests": 25,
  "passed": 23,
  "failed": 2,
  "errors": 0,
  "summary": {
    "status": "PARTIAL",
    "passRate": 92.0,
    "fastestTest": "MAC Authentication (28ms)",
    "slowestTest": "High Load Test (12500ms)"
  },
  "scenarios": [
    {
      "name": "Authentication Tests",
      "results": [...]
    }
  ]
}
```

### HTML Report

Open `./reports/report-[timestamp].html` in a browser for a visual dashboard with:
- Pass/fail statistics
- Test duration graphs
- Detailed error information
- Scenario breakdowns

---

## 🔬 Advanced Usage

### Custom Test Scenarios

Create your own test in `scenarios/`:

```typescript
import { RadiusClient } from '../core/RadiusClient';
import { TestResult } from '../types';

export class CustomTests {
  private client: RadiusClient;

  constructor(client: RadiusClient) {
    this.client = client;
  }

  public async runAll(): Promise<TestResult[]> {
    const results: TestResult[] = [];
    
    // Your custom test logic
    const response = await this.client.authenticate({
      username: 'myuser',
      password: 'mypass',
      authType: 'PAP',
    });

    results.push({
      name: 'My Custom Test',
      status: response.code === 'Access-Accept' ? 'PASS' : 'FAIL',
      duration: 100,
      message: 'Custom test completed',
      details: response,
    });

    return results;
  }
}
```

### Database Validation

Add MongoDB validation to verify data integrity:

```typescript
import mongoose from 'mongoose';
import { Session } from '../../../database/models';

// In your test
const session = await Session.findOne({ sessionId: 'test-session-id' });
console.assert(session.uploadBytes === expectedUploadBytes);
```

### Continuous Integration

GitHub Actions example (`.github/workflows/radius-tests.yml`):

```yaml
name: RADIUS Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    
    services:
      mongodb:
        image: mongo:6
        ports:
          - 27017:27017
    
    steps:
      - uses: actions/checkout@v2
      
      - name: Setup Node.js
        uses: actions/setup-node@v2
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: npm install
        working-directory: backend
      
      - name: Start RADIUS server
        run: npm run dev &
        working-directory: backend
      
      - name: Wait for server
        run: sleep 10
      
      - name: Run simulator tests
        run: npx tsx run-simulator.ts --ci
        working-directory: backend/tests/simulator
      
      - name: Upload test reports
        uses: actions/upload-artifact@v2
        with:
          name: test-reports
          path: backend/tests/simulator/reports/
```

---

## 🐛 Troubleshooting

### Connection Refused

```
Error: ECONNREFUSED
```

**Solution:**
- Ensure RADIUS server is running
- Check server IP and ports in config
- Verify firewall allows UDP traffic

```bash
# Test connectivity
nc -u 127.0.0.1 1812
```

### Authentication Timeout

```
Error: Authentication timeout
```

**Solution:**
- Increase `timeout` value in config
- Check server is responding
- Verify shared secret matches

```bash
# Check RADIUS server logs
tail -f logs/combined.log | grep RADIUS
```

### All Tests Failing

**Solution:**
1. Verify test user exists in database
2. Check password matches
3. Ensure MongoDB is running
4. Review server logs for errors

```bash
# Check test user
mongosh
> use radius_isp_billing
> db.users.findOne({ username: 'testuser' })
```

### CoA Not Working

**Solution:**
- Ensure CoA port (1700) is open
- Verify NAS IP is whitelisted
- Check shared secret for CoA

### Performance Issues

**Solution:**
- Reduce concurrent session count
- Increase delays between requests
- Check system resources (CPU, memory)
- Disable verbose logging

---

## 📚 API Reference

### RadiusClient

```typescript
class RadiusClient {
  constructor(radiusConfig: RadiusConfig, nasConfig: NasConfig)
  
  async initialize(): Promise<void>
  async authenticate(request: AuthRequest): Promise<AuthResponse>
  async sendAccounting(request: AccountingRequest): Promise<AccountingResponse>
  close(): void
  
  // Events
  on('auth-response', (response: AuthResponse) => void)
  on('acct-response', (response: AccountingResponse) => void)
  on('coa-received', (packet: any) => void)
  on('error', (error: Error) => void)
}
```

### SessionSimulator

```typescript
class SessionSimulator {
  constructor(client: RadiusClient, config: SessionConfig)
  
  async start(): Promise<void>
  async stop(cause?: string): Promise<void>
  getStats(): SessionStats
  
  // Events
  on('authenticated', (data: any) => void)
  on('acct-start', (data: any) => void)
  on('interim-update', (data: any) => void)
  on('session-stopped', (data: any) => void)
}
```

---

## 🤝 Contributing

To add new test scenarios:

1. Create test class in `scenarios/`
2. Implement `runAll()` method returning `TestResult[]`
3. Register in `run-simulator.ts`
4. Add configuration to `simulator.config.json`
5. Document in this README

---

## 📄 License

MIT License - Part of RADIUS ISP Billing Platform

---

## 🙏 Support

For issues or questions:
- Check logs in `./logs/`
- Review test reports in `./reports/`
- Consult main project README
- Check RADIUS server logs

---

**🎉 Happy Testing!**

Your RADIUS implementation is now thoroughly testable without physical hardware.
