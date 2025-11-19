import axios, { AxiosError } from 'axios';
import { logger } from '../utils/logger';
import { Payment } from '../database/models';

interface MpesaConfig {
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  passkey: string;
  callbackUrl: string;
  environment: 'sandbox' | 'production';
}

interface StkPushRequest {
  phoneNumber: string;
  amount: number;
  accountReference: string;
  transactionDesc: string;
}

interface StkPushResponse {
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResponseCode: string;
  ResponseDescription: string;
  CustomerMessage: string;
}

interface MpesaCallbackData {
  Body: {
    stkCallback: {
      MerchantRequestID: string;
      CheckoutRequestID: string;
      ResultCode: number;
      ResultDesc: string;
      CallbackMetadata?: {
        Item: Array<{
          Name: string;
          Value: any;
        }>;
      };
    };
  };
}

export class MpesaService {
  private config: MpesaConfig;
  private baseUrl: string;
  private accessToken?: string;
  private tokenExpiry?: number;

  constructor() {
    this.config = {
      consumerKey: process.env.MPESA_CONSUMER_KEY || '',
      consumerSecret: process.env.MPESA_CONSUMER_SECRET || '',
      shortcode: process.env.MPESA_SHORTCODE || '',
      passkey: process.env.MPESA_PASSKEY || '',
      callbackUrl: process.env.MPESA_CALLBACK_URL || '',
      environment: (process.env.MPESA_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox',
    };

    this.baseUrl = this.config.environment === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke';
  }

  /**
   * Get M-Pesa OAuth access token
   */
  async getAccessToken(): Promise<string> {
    try {
      // Return cached token if still valid
      if (this.accessToken && this.tokenExpiry && Date.now() < this.tokenExpiry) {
        return this.accessToken;
      }

      const auth = Buffer.from(
        `${this.config.consumerKey}:${this.config.consumerSecret}`
      ).toString('base64');

      const response = await axios.get(
        `${this.baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
        {
          headers: {
            Authorization: `Basic ${auth}`,
          },
        }
      );

      this.accessToken = response.data.access_token;
      // Token expires in 3600 seconds, cache for 3500 seconds to be safe
      this.tokenExpiry = Date.now() + (3500 * 1000);

      logger.info('✅ M-Pesa access token obtained successfully');
      return this.accessToken!; // Non-null assertion - we just set it above

    } catch (error) {
      const axiosError = error as AxiosError;
      logger.error('Failed to get M-Pesa access token:', axiosError.message);
      throw new Error('Failed to authenticate with M-Pesa API');
    }
  }

  /**
   * Generate M-Pesa password for STK Push
   */
  private generatePassword(): { password: string; timestamp: string } {
    const timestamp = new Date().toISOString()
      .replace(/[^0-9]/g, '')
      .slice(0, 14); // YYYYMMDDHHmmss

    const password = Buffer.from(
      `${this.config.shortcode}${this.config.passkey}${timestamp}`
    ).toString('base64');

    return { password, timestamp };
  }

  /**
   * Format phone number to M-Pesa format (254XXXXXXXXX)
   */
  formatPhoneNumber(phoneNumber: string): string {
    const cleaned = phoneNumber.replace(/\D/g, '');

    if (cleaned.startsWith('0')) {
      return `254${cleaned.slice(1)}`;
    }

    if (cleaned.startsWith('254')) {
      return cleaned;
    }

    if (cleaned.startsWith('+254')) {
      return cleaned.slice(1);
    }

    // Assume Kenyan number without country code
    return `254${cleaned}`;
  }

  /**
   * Initiate STK Push (Lipa Na M-Pesa Online)
   */
  async initiateStkPush(request: StkPushRequest): Promise<StkPushResponse> {
    try {
      const accessToken = await this.getAccessToken();
      const { password, timestamp } = this.generatePassword();
      const phoneNumber = this.formatPhoneNumber(request.phoneNumber);

      // Amount must be in whole numbers (no decimals)
      const amount = Math.ceil(request.amount / 100); // Convert from cents to KES

      const payload = {
        BusinessShortCode: this.config.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: amount,
        PartyA: phoneNumber,
        PartyB: this.config.shortcode,
        PhoneNumber: phoneNumber,
        CallBackURL: this.config.callbackUrl,
        AccountReference: request.accountReference,
        TransactionDesc: request.transactionDesc,
      };

      logger.info(`📱 Initiating STK Push for ${phoneNumber}, Amount: KES ${amount}`);

      const response = await axios.post(
        `${this.baseUrl}/mpesa/stkpush/v1/processrequest`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      logger.info(`✅ STK Push initiated successfully: ${response.data.CheckoutRequestID}`);

      return {
        MerchantRequestID: response.data.MerchantRequestID,
        CheckoutRequestID: response.data.CheckoutRequestID,
        ResponseCode: response.data.ResponseCode,
        ResponseDescription: response.data.ResponseDescription,
        CustomerMessage: response.data.CustomerMessage,
      };

    } catch (error) {
      const axiosError = error as AxiosError;
      logger.error('Failed to initiate STK Push:', axiosError.response?.data || axiosError.message);
      throw new Error('Failed to initiate M-Pesa payment');
    }
  }

  /**
   * Query STK Push transaction status
   */
  async queryStkPushStatus(checkoutRequestId: string): Promise<any> {
    try {
      const accessToken = await this.getAccessToken();
      const { password, timestamp } = this.generatePassword();

      const payload = {
        BusinessShortCode: this.config.shortcode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      };

      const response = await axios.post(
        `${this.baseUrl}/mpesa/stkpushquery/v1/query`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      return response.data;

    } catch (error) {
      const axiosError = error as AxiosError;
      logger.error('Failed to query STK Push status:', axiosError.message);
      throw new Error('Failed to query payment status');
    }
  }

  /**
   * Process M-Pesa callback from Daraja API
   */
  async processCallback(callbackData: MpesaCallbackData): Promise<void> {
    try {
      const { stkCallback } = callbackData.Body;
      const { MerchantRequestID, CheckoutRequestID, ResultCode, ResultDesc } = stkCallback;

      logger.info(`📥 Processing M-Pesa callback for ${CheckoutRequestID}`);

      // Find payment record
      const payment = await Payment.findOne({ checkoutRequestId: CheckoutRequestID });

      if (!payment) {
        logger.error(`Payment not found for CheckoutRequestID: ${CheckoutRequestID}`);
        return;
      }

      if (ResultCode === 0) {
        // Payment successful
        let mpesaReceiptNumber: string | undefined;
        let phoneNumber: string | undefined;
        let amount: number | undefined;

        if (stkCallback.CallbackMetadata) {
          const metadata = stkCallback.CallbackMetadata.Item;
          
          mpesaReceiptNumber = metadata.find(item => item.Name === 'MpesaReceiptNumber')?.Value;
          phoneNumber = metadata.find(item => item.Name === 'PhoneNumber')?.Value;
          amount = metadata.find(item => item.Name === 'Amount')?.Value;
        }

        payment.status = 'COMPLETED';
        payment.providerRef = mpesaReceiptNumber || MerchantRequestID;
        payment.rawResponse = callbackData;
        await payment.save();

        logger.info(`✅ Payment completed successfully: ${mpesaReceiptNumber}, Amount: KES ${amount}`);

      } else {
        // Payment failed
        payment.status = 'FAILED';
        payment.failureReason = ResultDesc;
        payment.rawResponse = callbackData;
        await payment.save();

        logger.warn(`❌ Payment failed: ${ResultDesc}`);
      }

    } catch (error) {
      logger.error('Error processing M-Pesa callback:', error);
      throw error;
    }
  }

  /**
   * Register C2B URLs
   */
  async registerC2BUrls(validationUrl: string, confirmationUrl: string): Promise<any> {
    try {
      const accessToken = await this.getAccessToken();

      const payload = {
        ShortCode: this.config.shortcode,
        ResponseType: 'Completed',
        ConfirmationURL: confirmationUrl,
        ValidationURL: validationUrl,
      };

      const response = await axios.post(
        `${this.baseUrl}/mpesa/c2b/v1/registerurl`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      logger.info('✅ C2B URLs registered successfully');
      return response.data;

    } catch (error) {
      const axiosError = error as AxiosError;
      logger.error('Failed to register C2B URLs:', axiosError.message);
      throw new Error('Failed to register C2B URLs');
    }
  }

  /**
   * Validate callback data
   */
  validateCallback(callbackData: any): boolean {
    try {
      // Basic validation
      if (!callbackData || !callbackData.Body || !callbackData.Body.stkCallback) {
        logger.warn('Invalid callback data structure');
        return false;
      }

      const { MerchantRequestID, CheckoutRequestID, ResultCode } = callbackData.Body.stkCallback;

      if (!MerchantRequestID || !CheckoutRequestID || ResultCode === undefined) {
        logger.warn('Missing required callback fields');
        return false;
      }

      return true;

    } catch (error) {
      logger.error('Error validating callback:', error);
      return false;
    }
  }

  /**
   * Check if M-Pesa is properly configured
   */
  isConfigured(): boolean {
    return !!(
      this.config.consumerKey &&
      this.config.consumerSecret &&
      this.config.shortcode &&
      this.config.passkey &&
      this.config.callbackUrl
    );
  }

  /**
   * Get configuration status
   */
  getConfigStatus(): {
    configured: boolean;
    environment: string;
    missingFields: string[];
  } {
    const missingFields: string[] = [];

    if (!this.config.consumerKey) missingFields.push('MPESA_CONSUMER_KEY');
    if (!this.config.consumerSecret) missingFields.push('MPESA_CONSUMER_SECRET');
    if (!this.config.shortcode) missingFields.push('MPESA_SHORTCODE');
    if (!this.config.passkey) missingFields.push('MPESA_PASSKEY');
    if (!this.config.callbackUrl) missingFields.push('MPESA_CALLBACK_URL');

    return {
      configured: missingFields.length === 0,
      environment: this.config.environment,
      missingFields,
    };
  }
}

// Export singleton instance
export const mpesaService = new MpesaService();
