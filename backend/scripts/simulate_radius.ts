#!/usr/bin/env tsx

import * as dgram from 'dgram';
import * as radius from 'radius';

const RADIUS_SERVER = '127.0.0.1';
const AUTH_PORT = 1812;
const ACCT_PORT = 1813;
const SECRET = 'testing123';

interface RadiusTestOptions {
  username?: string;
  password?: string;
  macAddress?: string;
  nasIp?: string;
}

function sendAuthRequest(options: RadiusTestOptions): Promise<any> {
  return new Promise((resolve, reject) => {
    const client = dgram.createSocket('udp4');
    
    const attributes: any = {
      'NAS-IP-Address': options.nasIp || '192.168.1.1',
    };

    if (options.username) {
      attributes['User-Name'] = options.username;
    }

    if (options.password) {
      attributes['User-Password'] = options.password;
    }

    if (options.macAddress) {
      attributes['Calling-Station-Id'] = options.macAddress;
    }

    const packet = radius.encode({
      code: 'Access-Request',
      secret: SECRET,
      attributes,
    });

    console.log('📤 Sending Access-Request:', attributes);

    client.send(packet, AUTH_PORT, RADIUS_SERVER, (err) => {
      if (err) {
        client.close();
        reject(err);
        return;
      }
    });

    client.on('message', (msg) => {
      try {
        const response = radius.decode({ packet: msg, secret: SECRET });
        console.log('📥 Received response:', {
          code: response.code,
          attributes: response.attributes,
        });
        client.close();
        resolve(response);
      } catch (error) {
        client.close();
        reject(error);
      }
    });

    client.on('error', (err) => {
      client.close();
      reject(err);
    });

    setTimeout(() => {
      client.close();
      reject(new Error('Timeout waiting for RADIUS response'));
    }, 5000);
  });
}

function sendAcctRequest(type: string, sessionId: string, options: RadiusTestOptions = {}): Promise<any> {
  return new Promise((resolve, reject) => {
    const client = dgram.createSocket('udp4');
    
    const attributes: any = {
      'Acct-Status-Type': type,
      'Acct-Session-Id': sessionId,
      'NAS-IP-Address': options.nasIp || '192.168.1.1',
    };

    if (options.macAddress) {
      attributes['Calling-Station-Id'] = options.macAddress;
    }

    if (type === 'Interim-Update' || type === 'Stop') {
      attributes['Acct-Input-Octets'] = Math.floor(Math.random() * 1000000);
      attributes['Acct-Output-Octets'] = Math.floor(Math.random() * 1000000);
      attributes['Acct-Session-Time'] = Math.floor(Math.random() * 3600);
    }

    const packet = radius.encode({
      code: 'Accounting-Request',
      secret: SECRET,
      attributes,
    });

    console.log(`📤 Sending Accounting-Request (${type}):`, attributes);

    client.send(packet, ACCT_PORT, RADIUS_SERVER, (err) => {
      if (err) {
        client.close();
        reject(err);
        return;
      }
    });

    client.on('message', (msg) => {
      try {
        const response = radius.decode({ packet: msg, secret: SECRET });
        console.log('📥 Received accounting response:', response.code);
        client.close();
        resolve(response);
      } catch (error) {
        client.close();
        reject(error);
      }
    });

    client.on('error', (err) => {
      client.close();
      reject(err);
    });

    setTimeout(() => {
      client.close();
      reject(new Error('Timeout waiting for accounting response'));
    }, 5000);
  });
}

async function runTests() {
  console.log('🧪 Starting RADIUS simulation tests...\n');

  try {
    // Test 1: Password authentication
    console.log('🔐 Test 1: Password Authentication');
    await sendAuthRequest({
      username: 'admin',
      password: 'admin123',
      macAddress: '00:11:22:33:44:55',
    });
    console.log('✅ Password auth test completed\n');

    // Test 2: MAC-based authentication
    console.log('🔐 Test 2: MAC-based Authentication');
    await sendAuthRequest({
      macAddress: '00:11:22:33:44:55',
    });
    console.log('✅ MAC auth test completed\n');

    // Test 3: Invalid credentials
    console.log('🔐 Test 3: Invalid Credentials');
    try {
      await sendAuthRequest({
        username: 'invalid',
        password: 'wrong',
      });
    } catch (error) {
      console.log('✅ Invalid credentials test completed (expected rejection)\n');
    }

    // Test 4: Accounting flow
    console.log('📊 Test 4: Accounting Flow');
    const sessionId = `test-session-${Date.now()}`;
    
    // Start
    await sendAcctRequest('Start', sessionId, {
      macAddress: '00:11:22:33:44:55',
    });
    
    // Interim update
    await new Promise(resolve => setTimeout(resolve, 1000));
    await sendAcctRequest('Interim-Update', sessionId, {
      macAddress: '00:11:22:33:44:55',
    });
    
    // Stop
    await new Promise(resolve => setTimeout(resolve, 1000));
    await sendAcctRequest('Stop', sessionId, {
      macAddress: '00:11:22:33:44:55',
    });
    
    console.log('✅ Accounting flow test completed\n');

    console.log('🎉 All RADIUS tests completed successfully!');

  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  runTests();
}

export { sendAuthRequest, sendAcctRequest };
