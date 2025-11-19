import * as dgram from 'dgram';
import * as radius from 'radius';
import bcrypt from 'bcryptjs';
import { User, UserPackage, Session, Router, Package } from '../database/models';
import { logger } from '../utils/logger';

interface RadiusConfig {
  authPort: number;
  acctPort: number;
  coaPort: number;
  secret: string;
  allowedNasIps: string[];
}

interface MikrotikVSA {
  'Mikrotik-Rate-Limit'?: string;
  'Mikrotik-Total-Limit'?: number;
  'Mikrotik-Total-Limit-Gigawords'?: number;
  'Mikrotik-Recv-Limit'?: number;
  'Mikrotik-Recv-Limit-Gigawords'?: number;
  'Mikrotik-Xmit-Limit'?: number;
  'Mikrotik-Xmit-Limit-Gigawords'?: number;
  'Mikrotik-Group'?: string;
  'Mikrotik-Wireless-Forward'?: number;
  'Mikrotik-Wireless-Skip-Dot1x'?: number;
}

interface AuthResponse {
  code: 'Access-Accept' | 'Access-Reject';
  attributes: any;
}

export class EnhancedRadiusService {
  private authServer: dgram.Socket;
  private acctServer: dgram.Socket;
  private coaServer: dgram.Socket;
  private config: RadiusConfig;

  constructor(config: RadiusConfig) {
    this.config = config;
    this.authServer = dgram.createSocket('udp4');
    this.acctServer = dgram.createSocket('udp4');
    this.coaServer = dgram.createSocket('udp4');
  }

  async start(): Promise<void> {
    // Authentication server (port 1812)
    this.authServer.on('message', this.handleAuthRequest.bind(this));
    this.authServer.on('error', (err) => {
      logger.error('RADIUS Auth Server Error:', err);
    });

    // Accounting server (port 1813)
    this.acctServer.on('message', this.handleAcctRequest.bind(this));
    this.acctServer.on('error', (err) => {
      logger.error('RADIUS Acct Server Error:', err);
    });

    // CoA server (port 1700)
    this.coaServer.on('message', this.handleCoaResponse.bind(this));
    this.coaServer.on('error', (err) => {
      logger.error('RADIUS CoA Server Error:', err);
    });

    return new Promise((resolve, reject) => {
      let serversStarted = 0;
      const onServerStart = () => {
        serversStarted++;
        if (serversStarted === 3) resolve();
      };

      this.authServer.bind(this.config.authPort, () => {
        logger.info(`🔐 RADIUS Auth Server listening on port ${this.config.authPort}`);
        onServerStart();
      });

      this.acctServer.bind(this.config.acctPort, () => {
        logger.info(`📊 RADIUS Accounting Server listening on port ${this.config.acctPort}`);
        onServerStart();
      });

      this.coaServer.bind(this.config.coaPort, () => {
        logger.info(`⚡ RADIUS CoA Server listening on port ${this.config.coaPort}`);
        onServerStart();
      });

      setTimeout(() => reject(new Error('RADIUS servers failed to start')), 5000);
    });
  }

  async stop(): Promise<void> {
    return new Promise((resolve) => {
      let serversClosed = 0;
      const onServerClose = () => {
        serversClosed++;
        if (serversClosed === 3) resolve();
      };

      this.authServer.close(onServerClose);
      this.acctServer.close(onServerClose);
      this.coaServer.close(onServerClose);
    });
  }

  /**
   * Handle RADIUS Authentication Request (Port 1812)
   */
  private async handleAuthRequest(msg: Buffer, rinfo: dgram.RemoteInfo): Promise<void> {
    try {
      logger.info(`📨 Auth request from ${rinfo.address}:${rinfo.port}`);

      if (!this.isNasAllowed(rinfo.address)) {
        logger.warn(`🚫 Rejected auth request from unauthorized NAS: ${rinfo.address}`);
        return;
      }

      const secret = await this.getSharedSecret(rinfo.address);
      const packet = radius.decode({ packet: msg, secret });

      if (packet.code !== 'Access-Request') {
        logger.warn(`⚠️ Unexpected packet type: ${packet.code}`);
        return;
      }

      logger.debug('📋 Access-Request attributes:', {
        username: packet.attributes['User-Name'],
        callingStationId: packet.attributes['Calling-Station-Id'],
        nasIpAddress: packet.attributes['NAS-IP-Address'],
      });

      const response = await this.processAuthRequest(packet, rinfo.address);

      const responseBuffer = radius.encode_response({
        packet,
        code: response.code,
        secret,
        attributes: response.attributes,
      });

      this.authServer.send(responseBuffer, rinfo.port, rinfo.address, (err) => {
        if (err) {
          logger.error('Failed to send auth response:', err);
        } else {
          logger.info(`✅ Sent ${response.code} to ${rinfo.address}:${rinfo.port}`);
        }
      });

    } catch (error) {
      logger.error('Error handling auth request:', error);
    }
  }

  /**
   * Process Authentication Request with MikroTik VSA support
   */
  private async processAuthRequest(packet: any, nasIp: string): Promise<AuthResponse> {
    const username = packet.attributes['User-Name'];
    const password = packet.attributes['User-Password'];
    const callingStationId = packet.attributes['Calling-Station-Id']?.toUpperCase();

    logger.info(`🔍 Processing auth for user: ${username}, MAC: ${callingStationId}`);

    // Try MAC-based authentication first
    if (callingStationId) {
      const macAuth = await this.authenticateByMac(callingStationId);
      if (macAuth.success && macAuth.userPackage && macAuth.package) {
        logger.info(`✅ MAC-based auth successful for ${callingStationId}`);
        return {
          code: 'Access-Accept',
          attributes: this.buildAuthAttributes(macAuth.userPackage, macAuth.package),
        };
      }
    }

    // Try password-based authentication
    if (username && password) {
      const passwordAuth = await this.authenticateByPassword(username, password);
      if (passwordAuth.success && passwordAuth.userPackage && passwordAuth.package) {
        logger.info(`✅ Password auth successful for ${username}`);

        // Update user's MAC address
        if (callingStationId && passwordAuth.userId) {
          await this.updateUserMac(passwordAuth.userId, callingStationId);
          
          // Update user package MAC
          await UserPackage.findByIdAndUpdate(passwordAuth.userPackage._id, {
            macAddress: callingStationId
          });
        }

        return {
          code: 'Access-Accept',
          attributes: this.buildAuthAttributes(passwordAuth.userPackage, passwordAuth.package),
        };
      }
    }

    logger.warn(`❌ Authentication failed for user: ${username}, MAC: ${callingStationId}`);
    return {
      code: 'Access-Reject',
      attributes: {
        'Reply-Message': 'Authentication failed. Please check your credentials or purchase a package.',
      },
    };
  }

  /**
   * Build RADIUS attributes including MikroTik VSAs
   */
  private buildAuthAttributes(userPackage: any, pkg: any): any {
    const remainingTime = Math.floor((new Date(userPackage.expiresAt).getTime() - Date.now()) / 1000);
    const sessionTimeout = Math.max(Math.min(remainingTime, 3600), 60); // Between 1 min and 1 hour
    const idleTimeout = 600; // 10 minutes

    // Build MikroTik rate limit string: upload/download [burst-upload/burst-download [priority [time]]]
    const rateLimit = `${pkg.uploadSpeedKbps}k/${pkg.downloadSpeedKbps}k` +
      (pkg.burstUploadKbps && pkg.burstDownloadKbps
        ? ` ${pkg.burstUploadKbps}k/${pkg.burstDownloadKbps}k ${pkg.priority || 8}`
        : '');

    const attributes: any = {
      'Reply-Message': `Welcome! Package: ${pkg.name}`,
      'Session-Timeout': sessionTimeout,
      'Idle-Timeout': idleTimeout,
      'Acct-Interim-Interval': 300, // 5 minutes
    };

    // Add MikroTik VSA attributes
    attributes['Mikrotik-Rate-Limit'] = rateLimit;

    // Add data limit if package has one
    if (pkg.dataLimitMb && userPackage.dataRemainingBytes !== null && userPackage.dataRemainingBytes !== undefined) {
      const dataRemainingMb = Math.floor(Number(userPackage.dataRemainingBytes) / (1024 * 1024));
      attributes['Mikrotik-Total-Limit'] = dataRemainingMb * 1024 * 1024; // in bytes
    }

    // Add group-based access control
    const userGroup = pkg.priceKes >= 100000 ? 'premium' : 'standard';
    attributes['Mikrotik-Group'] = userGroup;

    return attributes;
  }

  /**
   * MAC-based authentication
   */
  private async authenticateByMac(macAddress: string): Promise<{
    success: boolean;
    userPackage?: any;
    package?: any;
  }> {
    try {
      const userPackage = await UserPackage.findOne({
        macAddress: macAddress,
        isActive: true,
        expiresAt: { $gt: new Date() },
        $or: [
          { dataRemainingBytes: { $gt: 0 } },
          { dataRemainingBytes: null },
        ],
      }).populate('packageId');

      if (userPackage) {
        const pkg = await Package.findById(userPackage.packageId);
        return {
          success: true,
          userPackage,
          package: pkg,
        };
      }

      return { success: false };
    } catch (error) {
      logger.error('Error in MAC authentication:', error);
      return { success: false };
    }
  }

  /**
   * Password-based authentication
   */
  private async authenticateByPassword(username: string, password: string): Promise<{
    success: boolean;
    userId?: string;
    userPackage?: any;
    package?: any;
  }> {
    try {
      const user = await User.findOne({ username });

      if (!user) {
        return { success: false };
      }

      const isValidPassword = await bcrypt.compare(password, user.passwordHash);
      if (!isValidPassword) {
        return { success: false };
      }

      // Check for active package
      const activePackage = await UserPackage.findOne({
        userId: user._id,
        isActive: true,
        expiresAt: { $gt: new Date() },
        $or: [
          { dataRemainingBytes: { $gt: 0 } },
          { dataRemainingBytes: null },
        ],
      }).populate('packageId');

      if (activePackage) {
        const pkg = await Package.findById(activePackage.packageId);
        return {
          success: true,
          userId: String(user._id),
          userPackage: activePackage,
          package: pkg,
        };
      }

      // Allow admin users without packages
      if (user.role === 'ADMIN') {
        // Create a virtual package for admin
        const adminPackage = {
          name: 'Admin Access',
          uploadSpeedKbps: 10240,
          downloadSpeedKbps: 10240,
          priority: 1,
        };
        return {
          success: true,
          userId: String(user._id),
          userPackage: { expiresAt: new Date(Date.now() + 86400000) }, // 24 hours
          package: adminPackage,
        };
      }

      return { success: false };
    } catch (error) {
      logger.error('Error in password authentication:', error);
      return { success: false };
    }
  }

  /**
   * Handle RADIUS Accounting Request (Port 1813)
   */
  private async handleAcctRequest(msg: Buffer, rinfo: dgram.RemoteInfo): Promise<void> {
    try {
      logger.info(`📊 Accounting request from ${rinfo.address}:${rinfo.port}`);

      if (!this.isNasAllowed(rinfo.address)) {
        logger.warn(`🚫 Rejected accounting request from unauthorized NAS: ${rinfo.address}`);
        return;
      }

      const secret = await this.getSharedSecret(rinfo.address);
      const packet = radius.decode({ packet: msg, secret });

      if (packet.code !== 'Accounting-Request') {
        logger.warn(`⚠️ Unexpected packet type: ${packet.code}`);
        return;
      }

      await this.processAcctRequest(packet, rinfo.address);

      const responseBuffer = radius.encode_response({
        packet,
        code: 'Accounting-Response',
        secret,
      });

      this.acctServer.send(responseBuffer, rinfo.port, rinfo.address, (err) => {
        if (err) {
          logger.error('Failed to send accounting response:', err);
        } else {
          logger.info(`✅ Sent Accounting-Response to ${rinfo.address}:${rinfo.port}`);
        }
      });

    } catch (error) {
      logger.error('Error handling accounting request:', error);
    }
  }

  /**
   * Process Accounting Request
   */
  private async processAcctRequest(packet: any, nasIp: string): Promise<void> {
    const acctStatusType = packet.attributes['Acct-Status-Type'];
    const acctSessionId = packet.attributes['Acct-Session-Id'];

    logger.info(`📊 Accounting ${acctStatusType} for session ${acctSessionId}`);

    try {
      switch (acctStatusType) {
        case 'Start':
          await this.handleAcctStart(packet, nasIp);
          break;
        case 'Interim-Update':
          await this.handleAcctInterim(packet);
          break;
        case 'Stop':
          await this.handleAcctStop(packet);
          break;
        default:
          logger.warn(`Unknown accounting status type: ${acctStatusType}`);
      }
    } catch (error) {
      logger.error('Error processing accounting request:', error);
    }
  }

  /**
   * Handle Accounting Start
   */
  private async handleAcctStart(packet: any, nasIp: string): Promise<void> {
    const acctSessionId = packet.attributes['Acct-Session-Id'];
    const callingStationId = packet.attributes['Calling-Station-Id']?.toUpperCase();
    const calledStationId = packet.attributes['Called-Station-Id'];
    const acctUniqueId = packet.attributes['Acct-Unique-Id'];
    const framedIpAddress = packet.attributes['Framed-IP-Address'];

    // Find user by MAC address
    const userPackage = await UserPackage.findOne({
      macAddress: callingStationId,
      isActive: true,
      expiresAt: { $gt: new Date() },
    });

    await Session.create({
      userId: userPackage?.userId,
      userPackageId: userPackage?._id,
      nasIpAddress: nasIp,
      callingStationId,
      calledStationId,
      acctSessionId,
      acctUniqueId,
      framedIpAddress,
      status: 'ACTIVE',
    });

    logger.info(`📝 Created session for ${acctSessionId}`);
  }

  /**
   * Handle Accounting Interim Update
   */
  private async handleAcctInterim(packet: any): Promise<void> {
    const acctSessionId = packet.attributes['Acct-Session-Id'];
    const inputOctets = Number(packet.attributes['Acct-Input-Octets'] || 0);
    const outputOctets = Number(packet.attributes['Acct-Output-Octets'] || 0);
    const inputGigawords = Number(packet.attributes['Acct-Input-Gigawords'] || 0);
    const outputGigawords = Number(packet.attributes['Acct-Output-Gigawords'] || 0);
    const sessionTime = Number(packet.attributes['Acct-Session-Time'] || 0);

    // Calculate total octets including gigawords
    const totalInputOctets = inputOctets + (inputGigawords * Math.pow(2, 32));
    const totalOutputOctets = outputOctets + (outputGigawords * Math.pow(2, 32));

    const session = await Session.findOne({
      acctSessionId,
      status: 'ACTIVE',
    }).populate('userPackageId');

    if (session) {
      // Update session
      session.inputOctets = totalInputOctets;
      session.outputOctets = totalOutputOctets;
      session.inputGigawords = inputGigawords;
      session.outputGigawords = outputGigawords;
      session.sessionTime = sessionTime;
      await session.save();

      // Update data remaining if package has limit
      if (session.userPackageId) {
        const userPackage: any = await UserPackage.findById(session.userPackageId).populate('packageId');
        const pkg: any = await Package.findById(userPackage.packageId);

        if (pkg && pkg.dataLimitMb) {
          const totalUsage = totalInputOctets + totalOutputOctets;
          const dataLimitBytes = pkg.dataLimitMb * 1024 * 1024;
          const dataRemaining = Math.max(dataLimitBytes - totalUsage, 0);

          userPackage.dataRemainingBytes = dataRemaining;
          userPackage.isActive = dataRemaining > 0;
          await userPackage.save();

          logger.info(`📊 Updated data for session ${acctSessionId}: ${totalUsage} bytes used, ${dataRemaining} remaining`);

          // Trigger CoA disconnect if data limit reached
          if (dataRemaining === 0) {
            await this.sendDisconnectMessage(session.nasIpAddress, acctSessionId, session.callingStationId);
          }
        }
      }
    }
  }

  /**
   * Handle Accounting Stop
   */
  private async handleAcctStop(packet: any): Promise<void> {
    const acctSessionId = packet.attributes['Acct-Session-Id'];
    const inputOctets = Number(packet.attributes['Acct-Input-Octets'] || 0);
    const outputOctets = Number(packet.attributes['Acct-Output-Octets'] || 0);
    const inputGigawords = Number(packet.attributes['Acct-Input-Gigawords'] || 0);
    const outputGigawords = Number(packet.attributes['Acct-Output-Gigawords'] || 0);
    const sessionTime = Number(packet.attributes['Acct-Session-Time'] || 0);
    const terminateCause = packet.attributes['Acct-Terminate-Cause'];

    const totalInputOctets = inputOctets + (inputGigawords * Math.pow(2, 32));
    const totalOutputOctets = outputOctets + (outputGigawords * Math.pow(2, 32));

    await Session.updateOne(
      { acctSessionId, status: 'ACTIVE' },
      {
        $set: {
          inputOctets: totalInputOctets,
          outputOctets: totalOutputOctets,
          inputGigawords,
          outputGigawords,
          sessionTime,
          endedAt: new Date(),
          terminateCause,
          status: 'STOPPED',
        },
      }
    );

    logger.info(`🛑 Session stopped: ${acctSessionId}, Total: ${totalInputOctets + totalOutputOctets} bytes`);
  }

  /**
   * Send CoA Disconnect-Message (RFC 3576)
   */
  async sendDisconnectMessage(nasIp: string, sessionId: string, callingStationId: string): Promise<void> {
    try {
      const router = await Router.findOne({ ipAddress: nasIp, isActive: true });
      if (!router) {
        logger.error(`Router not found for IP: ${nasIp}`);
        return;
      }

      const packet = {
        code: 'Disconnect-Request',
        identifier: Math.floor(Math.random() * 256),
        attributes: {
          'Acct-Session-Id': sessionId,
          'Calling-Station-Id': callingStationId,
        },
      };

      const secret = router.sharedSecret;
      const message = radius.encode(packet as any, secret);

      logger.info(`⚡ Sending Disconnect-Message to ${nasIp}:${router.coaPort} for session ${sessionId}`);

      this.coaServer.send(message, router.coaPort, nasIp, (err) => {
        if (err) {
          logger.error('Failed to send Disconnect-Message:', err);
        } else {
          logger.info(`✅ Disconnect-Message sent to ${nasIp}`);
        }
      });

    } catch (error) {
      logger.error('Error sending Disconnect-Message:', error);
    }
  }

  /**
   * Send CoA Change of Authorization
   */
  async sendCoaRequest(nasIp: string, sessionId: string, callingStationId: string, newAttributes: any): Promise<void> {
    try {
      const router = await Router.findOne({ ipAddress: nasIp, isActive: true });
      if (!router) {
        logger.error(`Router not found for IP: ${nasIp}`);
        return;
      }

      const packet = {
        code: 'CoA-Request',
        identifier: Math.floor(Math.random() * 256),
        attributes: {
          'Acct-Session-Id': sessionId,
          'Calling-Station-Id': callingStationId,
          ...newAttributes,
        },
      };

      const secret = router.sharedSecret;
      const message = radius.encode(packet as any, secret);

      logger.info(`⚡ Sending CoA-Request to ${nasIp}:${router.coaPort} for session ${sessionId}`);

      this.coaServer.send(message, router.coaPort, nasIp, (err) => {
        if (err) {
          logger.error('Failed to send CoA-Request:', err);
        } else {
          logger.info(`✅ CoA-Request sent to ${nasIp}`);
        }
      });

    } catch (error) {
      logger.error('Error sending CoA-Request:', error);
    }
  }

  /**
   * Handle CoA/DM responses from NAS
   */
  private async handleCoaResponse(msg: Buffer, rinfo: dgram.RemoteInfo): Promise<void> {
    try {
      const secret = await this.getSharedSecret(rinfo.address);
      const packet = radius.decode({ packet: msg, secret });

      logger.info(`⚡ CoA response from ${rinfo.address}: ${packet.code}`);

      if (packet.code === 'CoA-ACK' || packet.code === 'Disconnect-ACK') {
        logger.info(`✅ CoA/Disconnect acknowledged by ${rinfo.address}`);
      } else if (packet.code === 'CoA-NAK' || packet.code === 'Disconnect-NAK') {
        logger.warn(`❌ CoA/Disconnect rejected by ${rinfo.address}`);
      }

    } catch (error) {
      logger.error('Error handling CoA response:', error);
    }
  }

  private async updateUserMac(userId: string, macAddress: string): Promise<void> {
    try {
      await User.findByIdAndUpdate(userId, { macAddress });
      logger.info(`📱 Updated MAC address for user ${userId}: ${macAddress}`);
    } catch (error) {
      logger.error('Error updating user MAC:', error);
    }
  }

  private isNasAllowed(nasIp: string): boolean {
    return this.config.allowedNasIps.length === 0 || this.config.allowedNasIps.includes(nasIp);
  }

  private async getSharedSecret(nasIp: string): Promise<string> {
    try {
      const router = await Router.findOne({ ipAddress: nasIp, isActive: true });
      if (router) {
        // Update last seen
        router.lastSeen = new Date();
        await router.save();
        return router.sharedSecret;
      }
      return this.config.secret;
    } catch (error) {
      logger.error('Error getting shared secret:', error);
      return this.config.secret;
    }
  }
}
