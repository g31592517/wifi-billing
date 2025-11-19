/**
 * MikroTik RADIUS Client Simulator
 * Simulates real MikroTik router RADIUS communication
 */

import * as dgram from 'dgram';
import * as radius from 'radius';
import * as crypto from 'crypto';
import { EventEmitter } from 'events';

export interface RadiusConfig {
  server: string;
  authPort: number;
  acctPort: number;
  coaPort: number;
  secret: string;
  timeout: number;
  retries: number;
}

export interface NasConfig {
  identifier: string;
  ipAddress: string;
  portType: string;
  portId: string;
}

export interface AuthRequest {
  username: string;
  password: string;
  macAddress?: string;
  callingStationId?: string;
  calledStationId?: string;
  framedIpAddress?: string;
  authType?: 'PAP' | 'CHAP';
}

export interface AuthResponse {
  code: string;
  attributes: any;
  replyMessage?: string;
  sessionTimeout?: number;
  idleTimeout?: number;
  rateLimit?: string;
  totalLimit?: number;
  group?: string;
  rawPacket?: any;
}

export interface AccountingRequest {
  statusType: 'Start' | 'Interim-Update' | 'Stop';
  sessionId: string;
  username: string;
  macAddress: string;
  framedIpAddress?: string;
  sessionTime?: number;
  inputOctets?: number;
  outputOctets?: number;
  inputGigawords?: number;
  outputGigawords?: number;
  inputPackets?: number;
  outputPackets?: number;
  terminateCause?: string;
  delayTime?: number;
}

export interface AccountingResponse {
  code: string;
  success: boolean;
  rawPacket?: any;
}

export class RadiusClient extends EventEmitter {
  private config: RadiusConfig;
  private nasConfig: NasConfig;
  private authSocket: dgram.Socket | null = null;
  private acctSocket: dgram.Socket | null = null;
  private coaSocket: dgram.Socket | null = null;
  private requestId = 0;

  constructor(config: RadiusConfig, nasConfig: NasConfig) {
    super();
    this.config = config;
    this.nasConfig = nasConfig;
  }

  /**
   * Initialize sockets
   */
  public async initialize(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        // Create auth socket
        this.authSocket = dgram.createSocket('udp4');
        
        // Create accounting socket
        this.acctSocket = dgram.createSocket('udp4');
        
        // Create CoA listening socket
        this.coaSocket = dgram.createSocket('udp4');
        
        // Bind CoA socket to listen for disconnect messages
        this.coaSocket.bind(this.config.coaPort, () => {
          this.emit('info', `CoA socket listening on port ${this.config.coaPort}`);
        });

        // Handle CoA messages
        this.coaSocket.on('message', (msg, rinfo) => {
          this.handleCoAMessage(msg, rinfo);
        });

        this.coaSocket.on('error', (err) => {
          this.emit('error', `CoA socket error: ${err.message}`);
        });

        resolve();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Send authentication request (PAP or CHAP)
   */
  public async authenticate(request: AuthRequest): Promise<AuthResponse> {
    return new Promise((resolve, reject) => {
      if (!this.authSocket) {
        reject(new Error('Auth socket not initialized'));
        return;
      }

      const identifier = this.getNextIdentifier();
      const attributes: any[] = [
        ['User-Name', request.username],
        ['NAS-IP-Address', this.nasConfig.ipAddress],
        ['NAS-Identifier', this.nasConfig.identifier],
        ['NAS-Port-Type', this.nasConfig.portType],
        ['Calling-Station-Id', request.macAddress || this.generateMacAddress()],
        ['Service-Type', 'Login-User'],
      ];

      // Add authentication type
      if (request.authType === 'CHAP') {
        // CHAP authentication
        const chapId = Math.floor(Math.random() * 256);
        const chapChallenge = crypto.randomBytes(16);
        const chapPassword = this.generateChapPassword(chapId, request.password, chapChallenge);
        
        attributes.push(['CHAP-Password', chapPassword]);
        attributes.push(['CHAP-Challenge', chapChallenge]);
      } else {
        // PAP authentication (default)
        attributes.push(['User-Password', request.password]);
      }

      // Add optional attributes
      if (request.calledStationId) {
        attributes.push(['Called-Station-Id', request.calledStationId]);
      }

      if (request.framedIpAddress) {
        attributes.push(['Framed-IP-Address', request.framedIpAddress]);
      }

      // Add Message-Authenticator for security
      attributes.push(['Message-Authenticator', Buffer.alloc(16)]);

      const packet = {
        code: 'Access-Request',
        secret: this.config.secret,
        identifier,
        attributes,
      };

      const encoded = radius.encode(packet);

      const timeout = setTimeout(() => {
        reject(new Error('Authentication timeout'));
      }, this.config.timeout);

      this.authSocket.once('message', (msg) => {
        clearTimeout(timeout);
        try {
          const response = radius.decode({ packet: msg, secret: this.config.secret });
          
          const authResponse: AuthResponse = {
            code: response.code,
            attributes: response.attributes,
            rawPacket: response,
          };

          // Parse common attributes
          if (response.attributes['Reply-Message']) {
            authResponse.replyMessage = response.attributes['Reply-Message'].toString();
          }

          if (response.attributes['Session-Timeout']) {
            authResponse.sessionTimeout = parseInt(response.attributes['Session-Timeout']);
          }

          if (response.attributes['Idle-Timeout']) {
            authResponse.idleTimeout = parseInt(response.attributes['Idle-Timeout']);
          }

          // Parse MikroTik VSAs
          if (response.attributes['Vendor-Specific']) {
            const vsaData = response.attributes['Vendor-Specific'];
            // Parse Mikrotik-Rate-Limit, Mikrotik-Total-Limit, etc.
            authResponse.rateLimit = vsaData['Mikrotik-Rate-Limit'] || null;
            authResponse.totalLimit = vsaData['Mikrotik-Total-Limit'] || null;
            authResponse.group = vsaData['Mikrotik-Group'] || null;
          }

          this.emit('auth-response', authResponse);
          resolve(authResponse);
        } catch (error: any) {
          reject(new Error(`Failed to decode response: ${error.message}`));
        }
      });

      this.authSocket.send(encoded, this.config.authPort, this.config.server, (err) => {
        if (err) {
          clearTimeout(timeout);
          reject(err);
        }
      });
    });
  }

  /**
   * Send accounting request
   */
  public async sendAccounting(request: AccountingRequest): Promise<AccountingResponse> {
    return new Promise((resolve, reject) => {
      if (!this.acctSocket) {
        reject(new Error('Accounting socket not initialized'));
        return;
      }

      const identifier = this.getNextIdentifier();
      const attributes: any[] = [
        ['Acct-Status-Type', request.statusType],
        ['Acct-Session-Id', request.sessionId],
        ['User-Name', request.username],
        ['NAS-IP-Address', this.nasConfig.ipAddress],
        ['NAS-Identifier', this.nasConfig.identifier],
        ['Calling-Station-Id', request.macAddress],
        ['NAS-Port-Type', this.nasConfig.portType],
      ];

      // Add timing attributes
      if (request.sessionTime !== undefined) {
        attributes.push(['Acct-Session-Time', request.sessionTime]);
      }

      // Add data usage attributes
      if (request.inputOctets !== undefined) {
        attributes.push(['Acct-Input-Octets', request.inputOctets]);
      }

      if (request.outputOctets !== undefined) {
        attributes.push(['Acct-Output-Octets', request.outputOctets]);
      }

      // Add gigawords for large data transfers
      if (request.inputGigawords !== undefined) {
        attributes.push(['Acct-Input-Gigawords', request.inputGigawords]);
      }

      if (request.outputGigawords !== undefined) {
        attributes.push(['Acct-Output-Gigawords', request.outputGigawords]);
      }

      // Add packet counts
      if (request.inputPackets !== undefined) {
        attributes.push(['Acct-Input-Packets', request.inputPackets]);
      }

      if (request.outputPackets !== undefined) {
        attributes.push(['Acct-Output-Packets', request.outputPackets]);
      }

      // Add termination cause for Stop
      if (request.statusType === 'Stop' && request.terminateCause) {
        attributes.push(['Acct-Terminate-Cause', request.terminateCause]);
      }

      // Add delay time if specified
      if (request.delayTime !== undefined) {
        attributes.push(['Acct-Delay-Time', request.delayTime]);
      }

      // Add framed IP
      if (request.framedIpAddress) {
        attributes.push(['Framed-IP-Address', request.framedIpAddress]);
      }

      const packet = {
        code: 'Accounting-Request',
        secret: this.config.secret,
        identifier,
        attributes,
      };

      const encoded = radius.encode(packet);

      const timeout = setTimeout(() => {
        reject(new Error('Accounting timeout'));
      }, this.config.timeout);

      this.acctSocket.once('message', (msg) => {
        clearTimeout(timeout);
        try {
          const response = radius.decode({ packet: msg, secret: this.config.secret });
          
          const acctResponse: AccountingResponse = {
            code: response.code,
            success: response.code === 'Accounting-Response',
            rawPacket: response,
          };

          this.emit('acct-response', acctResponse);
          resolve(acctResponse);
        } catch (error: any) {
          reject(new Error(`Failed to decode response: ${error.message}`));
        }
      });

      this.acctSocket.send(encoded, this.config.acctPort, this.config.server, (err) => {
        if (err) {
          clearTimeout(timeout);
          reject(err);
        }
      });
    });
  }

  /**
   * Handle incoming CoA/Disconnect-Message
   */
  private handleCoAMessage(msg: Buffer, rinfo: dgram.RemoteInfo): void {
    try {
      const packet = radius.decode({ packet: msg, secret: this.config.secret });
      
      this.emit('coa-received', {
        code: packet.code,
        attributes: packet.attributes,
        from: rinfo,
      });

      // Send ACK response
      const response = {
        code: packet.code === 'Disconnect-Request' ? 'Disconnect-ACK' : 'CoA-ACK',
        secret: this.config.secret,
        identifier: packet.identifier,
        attributes: [],
      };

      const encoded = radius.encode(response);
      
      if (this.coaSocket) {
        this.coaSocket.send(encoded, rinfo.port, rinfo.address);
        this.emit('coa-ack-sent', { code: response.code, to: rinfo });
      }
    } catch (error: any) {
      this.emit('error', `Failed to handle CoA message: ${error.message}`);
    }
  }

  /**
   * Generate CHAP password
   */
  private generateChapPassword(chapId: number, password: string, challenge: Buffer): Buffer {
    const hash = crypto.createHash('md5');
    hash.update(Buffer.from([chapId]));
    hash.update(Buffer.from(password));
    hash.update(challenge);
    return Buffer.concat([Buffer.from([chapId]), hash.digest()]);
  }

  /**
   * Generate random MAC address
   */
  private generateMacAddress(): string {
    const bytes = crypto.randomBytes(6);
    return Array.from(bytes)
      .map(b => b.toString(16).padStart(2, '0').toUpperCase())
      .join(':');
  }

  /**
   * Get next request identifier
   */
  private getNextIdentifier(): number {
    this.requestId = (this.requestId + 1) % 256;
    return this.requestId;
  }

  /**
   * Close all sockets
   */
  public close(): void {
    if (this.authSocket) {
      this.authSocket.close();
      this.authSocket = null;
    }

    if (this.acctSocket) {
      this.acctSocket.close();
      this.acctSocket = null;
    }

    if (this.coaSocket) {
      this.coaSocket.close();
      this.coaSocket = null;
    }

    this.emit('closed');
  }
}
