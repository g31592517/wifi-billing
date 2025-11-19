/**
 * Session Simulator - Simulates complete user session lifecycle
 * Handles authentication, accounting start, interim updates, and stop
 */

import { EventEmitter } from 'events';
import { RadiusClient, AuthRequest, AccountingRequest } from './RadiusClient';
import * as crypto from 'crypto';

export interface SessionConfig {
  username: string;
  password: string;
  macAddress?: string;
  duration?: number; // seconds
  interimInterval?: number; // seconds
  dataRateKbps?: number;
  burstRateKbps?: number;
  authType?: 'PAP' | 'CHAP';
}

export interface SessionStats {
  sessionId: string;
  username: string;
  startTime: Date;
  endTime?: Date;
  duration: number;
  uploadBytes: number;
  downloadBytes: number;
  uploadPackets: number;
  downloadPackets: number;
  interimUpdates: number;
  authenticated: boolean;
  terminationCause?: string;
}

export class SessionSimulator extends EventEmitter {
  private client: RadiusClient;
  private config: SessionConfig;
  private sessionId: string;
  private stats: SessionStats;
  private interimTimer?: NodeJS.Timer;
  private sessionTimer?: NodeJS.Timer;
  private isActive = false;

  constructor(client: RadiusClient, config: SessionConfig) {
    super();
    this.client = client;
    this.config = config;
    this.sessionId = this.generateSessionId();
    
    this.stats = {
      sessionId: this.sessionId,
      username: config.username,
      startTime: new Date(),
      duration: 0,
      uploadBytes: 0,
      downloadBytes: 0,
      uploadPackets: 0,
      downloadPackets: 0,
      interimUpdates: 0,
      authenticated: false,
    };
  }

  /**
   * Start complete session simulation
   */
  public async start(): Promise<void> {
    try {
      // Step 1: Authenticate
      this.emit('log', `[${this.config.username}] Starting authentication...`);
      
      const authRequest: AuthRequest = {
        username: this.config.username,
        password: this.config.password,
        macAddress: this.config.macAddress || this.generateMacAddress(),
        authType: this.config.authType || 'PAP',
      };

      const authResponse = await this.client.authenticate(authRequest);
      
      if (authResponse.code === 'Access-Accept') {
        this.stats.authenticated = true;
        this.emit('log', `[${this.config.username}] ✅ Authentication successful`);
        this.emit('authenticated', { username: this.config.username, response: authResponse });

        // Step 2: Send Accounting-Start
        await this.sendAccountingStart();

        // Step 3: Start interim updates
        this.startInterimUpdates();

        // Step 4: Schedule session end
        this.scheduleSessionEnd();

        this.isActive = true;
      } else {
        this.emit('log', `[${this.config.username}] ❌ Authentication failed: ${authResponse.code}`);
        this.emit('auth-failed', { username: this.config.username, response: authResponse });
        this.stats.authenticated = false;
      }
    } catch (error: any) {
      this.emit('error', `[${this.config.username}] Authentication error: ${error.message}`);
      this.stats.authenticated = false;
    }
  }

  /**
   * Send Accounting-Start
   */
  private async sendAccountingStart(): Promise<void> {
    try {
      const request: AccountingRequest = {
        statusType: 'Start',
        sessionId: this.sessionId,
        username: this.config.username,
        macAddress: this.config.macAddress || this.generateMacAddress(),
        framedIpAddress: this.generateIpAddress(),
      };

      const response = await this.client.sendAccounting(request);
      
      if (response.success) {
        this.emit('log', `[${this.config.username}] ✅ Accounting-Start sent`);
        this.emit('acct-start', { username: this.config.username, sessionId: this.sessionId });
      } else {
        this.emit('log', `[${this.config.username}] ⚠️  Accounting-Start failed`);
      }
    } catch (error: any) {
      this.emit('error', `[${this.config.username}] Accounting-Start error: ${error.message}`);
    }
  }

  /**
   * Start sending interim updates
   */
  private startInterimUpdates(): void {
    const interval = (this.config.interimInterval || 300) * 1000; // Convert to ms
    
    this.interimTimer = setInterval(async () => {
      await this.sendInterimUpdate();
    }, interval);
  }

  /**
   * Send Accounting-Interim-Update
   */
  private async sendInterimUpdate(): Promise<void> {
    if (!this.isActive) return;

    try {
      // Simulate realistic data usage
      const elapsedSeconds = Math.floor((Date.now() - this.stats.startTime.getTime()) / 1000);
      const dataRate = this.config.dataRateKbps || 512;
      
      // Calculate bytes transferred (with some randomness)
      const bytesPerSecond = (dataRate * 1024) / 8;
      const downloadBytes = Math.floor(bytesPerSecond * elapsedSeconds * (0.8 + Math.random() * 0.4));
      const uploadBytes = Math.floor(downloadBytes * (0.2 + Math.random() * 0.3)); // Upload typically less

      this.stats.uploadBytes = uploadBytes;
      this.stats.downloadBytes = downloadBytes;
      this.stats.duration = elapsedSeconds;
      this.stats.uploadPackets = Math.floor(uploadBytes / 1500);
      this.stats.downloadPackets = Math.floor(downloadBytes / 1500);

      // Check for gigawords (> 4GB)
      const inputGigawords = Math.floor(downloadBytes / 4294967296);
      const outputGigawords = Math.floor(uploadBytes / 4294967296);

      const request: AccountingRequest = {
        statusType: 'Interim-Update',
        sessionId: this.sessionId,
        username: this.config.username,
        macAddress: this.config.macAddress || this.generateMacAddress(),
        sessionTime: elapsedSeconds,
        inputOctets: downloadBytes % 4294967296,
        outputOctets: uploadBytes % 4294967296,
        inputGigawords: inputGigawords > 0 ? inputGigawords : undefined,
        outputGigawords: outputGigawords > 0 ? outputGigawords : undefined,
        inputPackets: this.stats.downloadPackets,
        outputPackets: this.stats.uploadPackets,
      };

      const response = await this.client.sendAccounting(request);
      
      if (response.success) {
        this.stats.interimUpdates++;
        this.emit('log', `[${this.config.username}] 📊 Interim-Update #${this.stats.interimUpdates} sent (${this.formatBytes(downloadBytes)} down, ${this.formatBytes(uploadBytes)} up)`);
        this.emit('interim-update', { 
          username: this.config.username, 
          sessionId: this.sessionId,
          stats: { ...this.stats }
        });
      }
    } catch (error: any) {
      this.emit('error', `[${this.config.username}] Interim-Update error: ${error.message}`);
    }
  }

  /**
   * Schedule session end
   */
  private scheduleSessionEnd(): void {
    const duration = (this.config.duration || 3600) * 1000; // Convert to ms
    
    this.sessionTimer = setTimeout(async () => {
      await this.stop('Session-Timeout');
    }, duration);
  }

  /**
   * Stop session and send Accounting-Stop
   */
  public async stop(cause: string = 'User-Request'): Promise<void> {
    if (!this.isActive) return;

    this.isActive = false;

    // Clear timers
    if (this.interimTimer) {
      clearInterval(this.interimTimer);
      this.interimTimer = undefined;
    }

    if (this.sessionTimer) {
      clearTimeout(this.sessionTimer);
      this.sessionTimer = undefined;
    }

    try {
      // Calculate final stats
      const elapsedSeconds = Math.floor((Date.now() - this.stats.startTime.getTime()) / 1000);
      this.stats.duration = elapsedSeconds;
      this.stats.endTime = new Date();
      this.stats.terminationCause = cause;

      // Final data calculation
      const dataRate = this.config.dataRateKbps || 512;
      const bytesPerSecond = (dataRate * 1024) / 8;
      const downloadBytes = Math.floor(bytesPerSecond * elapsedSeconds * (0.8 + Math.random() * 0.4));
      const uploadBytes = Math.floor(downloadBytes * (0.2 + Math.random() * 0.3));

      this.stats.uploadBytes = uploadBytes;
      this.stats.downloadBytes = downloadBytes;

      const inputGigawords = Math.floor(downloadBytes / 4294967296);
      const outputGigawords = Math.floor(uploadBytes / 4294967296);

      const request: AccountingRequest = {
        statusType: 'Stop',
        sessionId: this.sessionId,
        username: this.config.username,
        macAddress: this.config.macAddress || this.generateMacAddress(),
        sessionTime: elapsedSeconds,
        inputOctets: downloadBytes % 4294967296,
        outputOctets: uploadBytes % 4294967296,
        inputGigawords: inputGigawords > 0 ? inputGigawords : undefined,
        outputGigawords: outputGigawords > 0 ? outputGigawords : undefined,
        inputPackets: this.stats.downloadPackets,
        outputPackets: this.stats.uploadPackets,
        terminateCause: cause,
      };

      const response = await this.client.sendAccounting(request);
      
      if (response.success) {
        this.emit('log', `[${this.config.username}] 🛑 Accounting-Stop sent (Cause: ${cause})`);
        this.emit('session-stopped', { 
          username: this.config.username, 
          sessionId: this.sessionId,
          stats: { ...this.stats }
        });
      }
    } catch (error: any) {
      this.emit('error', `[${this.config.username}] Accounting-Stop error: ${error.message}`);
    }
  }

  /**
   * Get current session statistics
   */
  public getStats(): SessionStats {
    return { ...this.stats };
  }

  /**
   * Generate unique session ID
   */
  private generateSessionId(): string {
    return `SIM-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  }

  /**
   * Generate random MAC address
   */
  private generateMacAddress(): string {
    const bytes = crypto.randomBytes(6);
    return Array.from(bytes)
      .map((b: number) => b.toString(16).padStart(2, '0').toUpperCase())
      .join(':');
  }

  /**
   * Generate IP address
   */
  private generateIpAddress(): string {
    return `10.0.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
  }

  /**
   * Format bytes for display
   */
  private formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
}
