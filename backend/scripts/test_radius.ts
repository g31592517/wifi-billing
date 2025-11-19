/**
 * RADIUS Server Test Script
 * Tests authentication and accounting functionality
 */

import * as dgram from 'dgram';
import * as radius from 'radius';

const RADIUS_SERVER = process.env.RADIUS_SERVER || 'localhost';
const RADIUS_SECRET = process.env.RADIUS_SECRET || 'testing123';
const AUTH_PORT = parseInt(process.env.RADIUS_AUTH_PORT || '1812');
const ACCT_PORT = parseInt(process.env.RADIUS_ACCT_PORT || '1813');

interface TestResult {
  test: string;
  success: boolean;
  message: string;
  duration: number;
}

const results: TestResult[] = [];

/**
 * Test RADIUS Authentication
 */
async function testAuthentication(username: string, password: string): Promise<TestResult> {
  const startTime = Date.now();
  
  return new Promise((resolve) => {
    const client = dgram.createSocket('udp4');
    
    const packet = {
      code: 'Access-Request',
      secret: RADIUS_SECRET,
      identifier: Math.floor(Math.random() * 256),
      attributes: [
        ['User-Name', username],
        ['User-Password', password],
        ['NAS-IP-Address', '192.168.1.1'],
        ['Calling-Station-Id', '00:11:22:33:44:55'],
        ['NAS-Identifier', 'test-nas'],
      ],
    };

    const encoded = radius.encode(packet);

    client.send(encoded, AUTH_PORT, RADIUS_SERVER, (err) => {
      if (err) {
        resolve({
          test: `Authentication: ${username}`,
          success: false,
          message: `Failed to send: ${err.message}`,
          duration: Date.now() - startTime,
        });
        client.close();
      }
    });

    client.on('message', (msg) => {
      try {
        const response = radius.decode({ packet: msg, secret: RADIUS_SECRET });
        const duration = Date.now() - startTime;
        
        if (response.code === 'Access-Accept') {
          resolve({
            test: `Authentication: ${username}`,
            success: true,
            message: `Access-Accept received (${duration}ms)`,
            duration,
          });
        } else {
          resolve({
            test: `Authentication: ${username}`,
            success: false,
            message: `Access-Reject received`,
            duration,
          });
        }
      } catch (error: any) {
        resolve({
          test: `Authentication: ${username}`,
          success: false,
          message: `Decode error: ${error.message}`,
          duration: Date.now() - startTime,
        });
      } finally {
        client.close();
      }
    });

    setTimeout(() => {
      client.close();
      resolve({
        test: `Authentication: ${username}`,
        success: false,
        message: 'Timeout waiting for response',
        duration: Date.now() - startTime,
      });
    }, 5000);
  });
}

/**
 * Test RADIUS Accounting
 */
async function testAccounting(type: 'Start' | 'Stop', sessionId: string): Promise<TestResult> {
  const startTime = Date.now();
  
  return new Promise((resolve) => {
    const client = dgram.createSocket('udp4');
    
    const packet = {
      code: 'Accounting-Request',
      secret: RADIUS_SECRET,
      identifier: Math.floor(Math.random() * 256),
      attributes: [
        ['Acct-Status-Type', type],
        ['Acct-Session-Id', sessionId],
        ['User-Name', 'testuser'],
        ['NAS-IP-Address', '192.168.1.1'],
        ['Calling-Station-Id', '00:11:22:33:44:55'],
        ['Acct-Input-Octets', 1024000],
        ['Acct-Output-Octets', 512000],
        ['Acct-Session-Time', 300],
      ],
    };

    const encoded = radius.encode(packet);

    client.send(encoded, ACCT_PORT, RADIUS_SERVER, (err) => {
      if (err) {
        resolve({
          test: `Accounting: ${type}`,
          success: false,
          message: `Failed to send: ${err.message}`,
          duration: Date.now() - startTime,
        });
        client.close();
      }
    });

    client.on('message', (msg) => {
      try {
        const response = radius.decode({ packet: msg, secret: RADIUS_SECRET });
        const duration = Date.now() - startTime;
        
        if (response.code === 'Accounting-Response') {
          resolve({
            test: `Accounting: ${type}`,
            success: true,
            message: `Accounting-Response received (${duration}ms)`,
            duration,
          });
        } else {
          resolve({
            test: `Accounting: ${type}`,
            success: false,
            message: `Unexpected response: ${response.code}`,
            duration,
          });
        }
      } catch (error: any) {
        resolve({
          test: `Accounting: ${type}`,
          success: false,
          message: `Decode error: ${error.message}`,
          duration: Date.now() - startTime,
        });
      } finally {
        client.close();
      }
    });

    setTimeout(() => {
      client.close();
      resolve({
        test: `Accounting: ${type}`,
        success: false,
        message: 'Timeout waiting for response',
        duration: Date.now() - startTime,
      });
    }, 5000);
  });
}

/**
 * Run all tests
 */
async function runTests() {
  console.log('🧪 Starting RADIUS Server Tests\n');
  console.log(`Server: ${RADIUS_SERVER}`);
  console.log(`Auth Port: ${AUTH_PORT}`);
  console.log(`Acct Port: ${ACCT_PORT}\n`);
  console.log('=' .repeat(60));

  // Test 1: Valid user authentication
  console.log('\n📋 Test 1: Valid User Authentication');
  const test1 = await testAuthentication('testuser', 'test123');
  results.push(test1);
  console.log(`${test1.success ? '✅' : '❌'} ${test1.message}`);

  // Test 2: Invalid user authentication
  console.log('\n📋 Test 2: Invalid User Authentication');
  const test2 = await testAuthentication('invaliduser', 'wrongpass');
  results.push(test2);
  console.log(`${test2.success ? '❌ Should have failed!' : '✅'} ${test2.message}`);

  // Test 3: Admin authentication
  console.log('\n📋 Test 3: Admin Authentication');
  const test3 = await testAuthentication('admin', 'admin123');
  results.push(test3);
  console.log(`${test3.success ? '✅' : '❌'} ${test3.message}`);

  // Generate random session ID
  const sessionId = `test-${Date.now()}`;

  // Test 4: Accounting Start
  console.log('\n📋 Test 4: Accounting Start');
  const test4 = await testAccounting('Start', sessionId);
  results.push(test4);
  console.log(`${test4.success ? '✅' : '❌'} ${test4.message}`);

  // Wait a bit
  await new Promise(resolve => setTimeout(resolve, 1000));

  // Test 5: Accounting Stop
  console.log('\n📋 Test 5: Accounting Stop');
  const test5 = await testAccounting('Stop', sessionId);
  results.push(test5);
  console.log(`${test5.success ? '✅' : '❌'} ${test5.message}`);

  // Print summary
  console.log('\n' + '='.repeat(60));
  console.log('\n📊 Test Summary\n');
  
  const passed = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;
  const avgDuration = results.reduce((sum, r) => sum + r.duration, 0) / results.length;

  console.log(`Total Tests: ${results.length}`);
  console.log(`Passed: ${passed} ✅`);
  console.log(`Failed: ${failed} ❌`);
  console.log(`Average Duration: ${avgDuration.toFixed(2)}ms`);

  console.log('\n' + '='.repeat(60));
  
  if (failed === 0) {
    console.log('\n🎉 All tests passed!\n');
  } else {
    console.log('\n⚠️  Some tests failed. Check the logs above.\n');
  }

  process.exit(failed > 0 ? 1 : 0);
}

// Run tests
runTests().catch((error) => {
  console.error('❌ Test execution failed:', error);
  process.exit(1);
});
