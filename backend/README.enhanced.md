# 🌐 RADIUS ISP Billing Platform

A complete RADIUS-based AAA (Authentication, Authorization, and Accounting) system with integrated billing platform for ISPs and WiFi hotspot operators. Built with TypeScript, Express, MongoDB, and full MikroTik RouterOS integration.

## 🚀 Features

### RADIUS Server
- ✅ **Authentication Service (Port 1812)** - Password and MAC-based authentication
- ✅ **Accounting Service (Port 1813)** - Session tracking, data usage, and quotas
- ✅ **CoA/DM Support (Port 1700)** - Dynamic session management (RFC 3576)
- ✅ **MikroTik VSA Support** - Full Vendor-Specific Attributes implementation
- ✅ **Real-time Rate Limiting** - Dynamic bandwidth control
- ✅ **Multi-Router Support** - Centralized management for multiple NAS devices

### Billing & Payments
- 💰 **M-Pesa Integration** - Daraja API with STK Push support
- 💳 **Package Management** - Flexible time and data-based plans
- 🎟️ **Voucher System** - Generate and redeem voucher codes
- 📊 **Usage Tracking** - Real-time data and time consumption monitoring
- 🔄 **Auto-renewal** - Configurable automatic package renewal
- 💵 **Balance Management** - User wallet system

### Administration
- 👥 **User Management** - Complete CRUD operations
- 📦 **Package Configuration** - Dynamic pricing and speed limits
- 🌐 **Router Management** - Multi-site NAS configuration
- 📈 **Reports & Analytics** - Usage statistics and revenue tracking
- 🔐 **Role-Based Access** - Admin and user permissions

## 📋 Prerequisites

- **Node.js** 18+ and npm
- **MongoDB** 4.4+ database
- **MikroTik RouterOS** v6+ or v7+
- **M-Pesa Daraja API** credentials (optional)

## 🛠️ Installation

### 1. Clone and Install Dependencies

```bash
cd backend
npm install
```

### 2. Environment Configuration

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Database
MONGODB_URI="mongodb://localhost:27017/radius_isp_billing"

# Server
PORT=3001
NODE_ENV=development
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production

# RADIUS Configuration
RADIUS_SECRET=your-radius-shared-secret
RADIUS_AUTH_PORT=1812
RADIUS_ACCT_PORT=1813
RADIUS_COA_PORT=1700

# M-Pesa Daraja API
MPESA_CONSUMER_KEY=your-consumer-key
MPESA_CONSUMER_SECRET=your-consumer-secret
MPESA_SHORTCODE=your-business-shortcode
MPESA_PASSKEY=your-lipa-na-mpesa-passkey
MPESA_CALLBACK_URL=https://yourdomain.com/api/payments/callback
MPESA_ENVIRONMENT=sandbox

# Frontend
FRONTEND_URL=http://localhost:5173

# MikroTik Router Whitelist
MIKROTIK_WHITELIST=192.168.1.1,10.0.0.1

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### 3. Start MongoDB

```bash
# Using Docker
docker run -d -p 27017:27017 --name mongodb mongo:latest

# Or using system MongoDB
sudo systemctl start mongodb
```

### 4. Seed Database

```bash
npm run seed
```

This creates:
- **Admin User**: username: `admin`, password: `admin123`
- **Test User**: username: `testuser`, password: `test123`
- **5 Sample Packages** (Hourly, Daily, Weekly, Monthly, Night)
- **Default Router** configuration

### 5. Start Development Server

```bash
npm run dev
```

The server will start on:
- **HTTP API**: `http://localhost:3001`
- **RADIUS Auth**: Port `1812` (UDP)
- **RADIUS Acct**: Port `1813` (UDP)
- **RADIUS CoA**: Port `1700` (UDP)

## 🌐 MikroTik Configuration

### Step 1: Add RADIUS Server

```bash
/radius
add service=hotspot,login \
    address=YOUR_SERVER_IP \
    secret=your-radius-shared-secret \
    auth-port=1812 \
    acct-port=1813 \
    timeout=3s

# For CoA/DM support
add service=hotspot \
    address=YOUR_SERVER_IP \
    secret=your-radius-shared-secret \
    coa-port=1700
```

### Step 2: Configure Hotspot Profile

```bash
/ip hotspot profile
set hsprof1 \
    use-radius=yes \
    radius-accounting=yes \
    radius-interim-update=5m
```

### Step 3: Create Address Pool

```bash
/ip pool
add name=hs-pool ranges=192.168.10.2-192.168.10.254
```

### Step 4: Setup Hotspot

```bash
/ip hotspot
add name=hotspot1 \
    interface=ether3 \
    address-pool=hs-pool \
    profile=hsprof1

/ip hotspot network
add address=192.168.10.0/24 \
    gateway=192.168.10.1 \
    dns-server=8.8.8.8,8.8.4.4
```

### Step 5: Configure Walled Garden (Optional)

```bash
/ip hotspot walled-garden
# Allow access to payment gateway
add dst-host=*.safaricom.co.ke
add dst-host=yourdomain.com

# Allow DNS
add action=allow dst-port=53 protocol=udp
```

### Step 6: Enable VSA Attributes

```bash
/radius
set [find] vendor-attributes=yes
```

## 📡 RADIUS Attribute Implementation

### Authentication Response Attributes

| Attribute | Purpose | Example Value |
|-----------|---------|---------------|
| `Mikrotik-Rate-Limit` | Upload/Download speed control | `512k/2048k 1024k/4096k 8` |
| `Session-Timeout` | Maximum session duration | `3600` (seconds) |
| `Idle-Timeout` | Idle disconnection timeout | `600` (seconds) |
| `Acct-Interim-Interval` | Accounting update frequency | `300` (seconds) |
| `Mikrotik-Total-Limit` | Total data quota | `1073741824` (bytes) |
| `Mikrotik-Group` | User group/VLAN | `premium` or `standard` |
| `Reply-Message` | Welcome message | `Welcome! Package: Daily - 24 Hours` |

### Accounting Attributes

| Attribute | Purpose |
|-----------|---------|
| `Acct-Session-Id` | Unique session identifier |
| `Acct-Input-Octets` | Download bytes |
| `Acct-Output-Octets` | Upload bytes |
| `Acct-Input-Gigawords` | Download gigawords (for > 4GB) |
| `Acct-Output-Gigawords` | Upload gigawords |
| `Acct-Session-Time` | Session duration in seconds |
| `Acct-Terminate-Cause` | Disconnect reason |
| `Calling-Station-Id` | Client MAC address |
| `Framed-IP-Address` | Assigned IP address |

## 📚 API Documentation

### Base URL
```
http://localhost:3001/api
```

### Authentication Endpoints

#### Register User
```http
POST /api/auth/register
Content-Type: application/json

{
  "username": "john_doe",
  "email": "john@example.com",
  "phoneNumber": "254712345678",
  "password": "securePassword123"
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "john_doe",
  "password": "securePassword123"
}
```

#### Get Profile
```http
GET /api/auth/profile
Authorization: Bearer <token>
```

### Package Endpoints

#### Get All Packages
```http
GET /api/packages
```

#### Purchase Package
```http
POST /api/packages/purchase
Authorization: Bearer <token>
Content-Type: application/json

{
  "packageId": "60d5ecb54b24a1234567890a"
}
```

### Payment Endpoints

#### Initiate M-Pesa Payment
```http
POST /api/payments/initiate
Authorization: Bearer <token>
Content-Type: application/json

{
  "packageId": "60d5ecb54b24a1234567890a",
  "phoneNumber": "254712345678"
}
```

#### Check Payment Status
```http
GET /api/payments/:paymentId
Authorization: Bearer <token>
```

#### Get Payment History
```http
GET /api/payments/history?limit=10&skip=0
Authorization: Bearer <token>
```

### Session Management (Admin)

#### Get Active Sessions
```http
GET /api/sessions/active
Authorization: Bearer <admin-token>
```

#### Disconnect User Session
```http
POST /api/sessions/disconnect
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "sessionId": "60d5ecb54b24a1234567890a"
}
```

## 🔐 Security Features

- **JWT Authentication** - Secure API access with 7-day expiry
- **Password Hashing** - bcrypt with 10 salt rounds
- **Rate Limiting** - 100 requests per 15 minutes per IP
- **CORS Protection** - Configurable allowed origins
- **RADIUS Security** - Shared secrets and NAS IP whitelisting
- **Input Validation** - Zod schema validation
- **SQL Injection Prevention** - MongoDB parameterized queries
- **Message-Authenticator** - RADIUS packet integrity verification

## 🧪 Testing

### Run RADIUS Simulation

```bash
# Test authentication and accounting flow
npx tsx scripts/test_radius.ts
```

### Test M-Pesa Integration

```bash
# Test STK Push (requires valid credentials)
npx tsx scripts/test_mpesa.ts
```

### API Testing with curl

```bash
# Health check
curl http://localhost:3001/health

# Login
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"test123"}'

# Get packages
curl http://localhost:3001/api/packages
```

## 🚀 Production Deployment

### 1. Environment Setup

```bash
NODE_ENV=production
JWT_SECRET=$(openssl rand -base64 32)
RADIUS_SECRET=$(openssl rand -base64 24)
```

### 2. Build Application

```bash
npm run build
```

### 3. Process Manager (PM2)

```bash
npm install -g pm2

# Start application
pm2 start dist/server.enhanced.js --name radius-isp

# Setup auto-restart on boot
pm2 startup
pm2 save

# Monitor logs
pm2 logs radius-isp

# Monitor status
pm2 status
```

### 4. Reverse Proxy (Nginx)

```nginx
server {
    listen 80;
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

### 5. SSL Certificate (Let's Encrypt)

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d api.yourdomain.com
```

### 6. Firewall Configuration

```bash
# Allow RADIUS ports
sudo ufw allow 1812/udp comment 'RADIUS Auth'
sudo ufw allow 1813/udp comment 'RADIUS Acct'
sudo ufw allow 1700/udp comment 'RADIUS CoA'

# Allow HTTP API
sudo ufw allow 3001/tcp comment 'API Server'

# Allow Nginx
sudo ufw allow 'Nginx Full'

# Enable firewall
sudo ufw enable
```

### 7. MongoDB Production Setup

```bash
# Secure MongoDB
# Create admin user
mongo
> use admin
> db.createUser({
    user: "admin",
    pwd: "strongPassword123",
    roles: ["root"]
  })

# Enable authentication
sudo nano /etc/mongod.conf
# Add: security.authorization: enabled

# Update connection string
MONGODB_URI="mongodb://admin:strongPassword123@localhost:27017/radius_isp_billing?authSource=admin"
```

## 📊 Monitoring & Logs

### Application Logs

```bash
# View logs
pm2 logs radius-isp

# Log files location
logs/combined.log
logs/error.log
```

### RADIUS Logs

```bash
# Monitor real-time RADIUS activity
tail -f logs/combined.log | grep RADIUS

# View authentication logs
grep "Auth request" logs/combined.log

# View accounting logs
grep "Accounting" logs/combined.log
```

### MongoDB Logs

```bash
sudo tail -f /var/log/mongodb/mongod.log
```

## 🔧 Troubleshooting

### RADIUS Not Responding

1. Check if ports are open:
```bash
sudo netstat -ulnp | grep -E '1812|1813|1700'
```

2. Verify shared secret matches MikroTik:
```bash
# Check .env file
cat .env | grep RADIUS_SECRET
```

3. Check NAS IP whitelist:
```bash
# Ensure MikroTik IP is in MIKROTIK_WHITELIST
```

### Authentication Fails

1. Check if user has active package:
```bash
# MongoDB query
db.userpackages.find({ userId: ObjectId("..."), isActive: true, expiresAt: { $gt: new Date() } })
```

2. Verify password:
```bash
# Test login via API
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"test123"}'
```

3. Check MAC address format:
```bash
# Should be uppercase without colons
# Correct: 001122334455
# Incorrect: 00:11:22:33:44:55
```

### M-Pesa Payment Fails

1. Verify credentials:
```bash
# Check configuration status
curl http://localhost:3001/api/payments/mpesa-status \
  -H "Authorization: Bearer <admin-token>"
```

2. Check callback URL is accessible:
```bash
# Must be public HTTPS URL
# Test: curl https://yourdomain.com/api/payments/callback
```

3. Verify phone number format:
```bash
# Must be 254XXXXXXXXX format
# Example: 254712345678
```

## 📝 License

MIT License - see LICENSE file

## 🤝 Contributing

1. Fork repository
2. Create feature branch
3. Add tests
4. Ensure all tests pass
5. Submit pull request

## 📞 Support

- **Documentation**: README files in each directory
- **Issues**: GitHub Issues
- **Email**: support@yourdomain.com

## 🙏 Credits

Built with:
- [Node.js](https://nodejs.org/)
- [Express](https://expressjs.com/)
- [MongoDB](https://www.mongodb.com/)
- [Mongoose](https://mongoosejs.com/)
- [radius](https://github.com/retailnext/node-radius)
- [MikroTik RouterOS](https://mikrotik.com/)
- [M-Pesa Daraja API](https://developer.safaricom.co.ke/)

---

**Made with ❤️ for ISPs and WiFi Operators**
