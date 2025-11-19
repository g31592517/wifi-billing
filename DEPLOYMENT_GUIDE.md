# 🚀 Complete Deployment Guide - RADIUS ISP Billing Platform

This guide covers the complete deployment process from development to production.

## 📑 Table of Contents

1. [System Requirements](#system-requirements)
2. [Development Setup](#development-setup)
3. [Database Configuration](#database-configuration)
4. [Backend Installation](#backend-installation)
5. [Frontend Installation](#frontend-installation)
6. [MikroTik Configuration](#mikrotik-configuration)
7. [M-Pesa Integration](#m-pesa-integration)
8. [Production Deployment](#production-deployment)
9. [Monitoring & Maintenance](#monitoring--maintenance)
10. [Troubleshooting](#troubleshooting)

---

## 🖥️ System Requirements

### Minimum Requirements
- **CPU**: 2 cores
- **RAM**: 4GB
- **Storage**: 20GB SSD
- **Network**: Static IP address
- **OS**: Ubuntu 20.04+ / Debian 11+ / CentOS 8+

### Recommended for Production
- **CPU**: 4+ cores
- **RAM**: 8GB+
- **Storage**: 50GB+ SSD
- **Network**: Static IP with firewall
- **OS**: Ubuntu 22.04 LTS

### Software Requirements
- **Node.js**: 18.x or higher
- **MongoDB**: 4.4 or higher
- **Nginx**: Latest stable (for reverse proxy)
- **PM2**: Latest (for process management)

---

## 💻 Development Setup

### 1. Install Node.js

```bash
# Using NodeSource repository (Ubuntu/Debian)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify installation
node --version
npm --version
```

### 2. Install MongoDB

```bash
# Import MongoDB GPG key
curl -fsSL https://www.mongodb.org/static/pgp/server-6.0.asc | \
   sudo gpg -o /usr/share/keyrings/mongodb-server-6.0.gpg --dearmor

# Add MongoDB repository
echo "deb [ signed-by=/usr/share/keyrings/mongodb-server-6.0.gpg ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/6.0 multiverse" | \
   sudo tee /etc/apt/sources.list.d/mongodb-org-6.0.list

# Install MongoDB
sudo apt-get update
sudo apt-get install -y mongodb-org

# Start and enable MongoDB
sudo systemctl start mongod
sudo systemctl enable mongod

# Verify installation
mongosh --eval 'db.runCommand({ connectionStatus: 1 })'
```

### 3. Clone Repository

```bash
cd /home/gohon/Desktop/silver/plan-toggle-app
```

---

## 🗄️ Database Configuration

### 1. Secure MongoDB (Production)

```bash
# Connect to MongoDB
mongosh

# Switch to admin database
use admin

# Create admin user
db.createUser({
  user: "admin",
  pwd: "YourStrongPassword123!",
  roles: [
    { role: "userAdminAnyDatabase", db: "admin" },
    { role: "readWriteAnyDatabase", db: "admin" }
  ]
})

# Create application database and user
use radius_isp_billing

db.createUser({
  user: "radius_app",
  pwd: "YourAppPassword123!",
  roles: [
    { role: "readWrite", db: "radius_isp_billing" }
  ]
})

# Exit
exit
```

### 2. Enable Authentication

```bash
# Edit MongoDB config
sudo nano /etc/mongod.conf

# Add security section:
security:
  authorization: enabled

# Restart MongoDB
sudo systemctl restart mongod
```

### 3. Update Connection String

```bash
# Development
MONGODB_URI="mongodb://localhost:27017/radius_isp_billing"

# Production with authentication
MONGODB_URI="mongodb://radius_app:YourAppPassword123!@localhost:27017/radius_isp_billing?authSource=radius_isp_billing"
```

---

## 🔧 Backend Installation

### 1. Navigate to Backend Directory

```bash
cd backend
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment

```bash
cp .env.example .env
nano .env
```

Update the following critical values:

```env
# Database
MONGODB_URI="mongodb://localhost:27017/radius_isp_billing"

# Security - IMPORTANT: Change these!
JWT_SECRET="$(openssl rand -base64 32)"
RADIUS_SECRET="$(openssl rand -base64 24)"

# Server
PORT=3001
NODE_ENV=development

# RADIUS Ports
RADIUS_AUTH_PORT=1812
RADIUS_ACCT_PORT=1813
RADIUS_COA_PORT=1700

# Frontend URL
FRONTEND_URL=http://localhost:5173

# MikroTik Routers (comma-separated IPs)
MIKROTIK_WHITELIST=192.168.1.1,192.168.88.1
```

### 4. Seed Database

```bash
npm run seed
```

This creates:
- Admin user: `admin` / `admin123`
- Test user: `testuser` / `test123`
- 5 sample packages
- Default router configuration

### 5. Start Development Server

```bash
npm run dev
```

Server will start on:
- HTTP: `http://localhost:3001`
- RADIUS Auth: UDP `1812`
- RADIUS Acct: UDP `1813`
- RADIUS CoA: UDP `1700`

### 6. Test RADIUS Server

```bash
# In a new terminal
npm run test:radius

# Or manually test
npx tsx scripts/test_radius.ts
```

---

## 🎨 Frontend Installation

### 1. Navigate to Frontend Root

```bash
cd /home/gohon/Desktop/silver/plan-toggle-app
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment

Create `.env.local`:

```env
VITE_API_URL=http://localhost:3001
VITE_APP_NAME=ISP Billing Portal
```

### 4. Start Development Server

```bash
npm run dev
```

Frontend will be available at: `http://localhost:5173`

### 5. Build for Production

```bash
npm run build
```

---

## 🌐 MikroTik Configuration

### Option 1: Hotspot Setup

```bash
# Copy the configuration script
cd /home/gohon/Desktop/silver/plan-toggle-app/backend/mikrotik

# Edit with your server details
nano hotspot-setup.rsc

# Replace:
# - YOUR_SERVER_IP with your RADIUS server IP
# - YOUR_RADIUS_SECRET with your RADIUS secret from .env
# - Adjust interface names as needed

# Import to MikroTik via WinBox or terminal
# /import file=hotspot-setup.rsc
```

### Option 2: PPPoE Setup

```bash
# For ADSL/FTTH deployments
nano pppoe-setup.rsc

# Follow same steps as hotspot setup
```

### Quick Manual Configuration

```bash
# Connect to MikroTik via SSH
ssh admin@192.168.88.1

# Add RADIUS server
/radius add service=hotspot,login \
    address=YOUR_SERVER_IP \
    secret=YOUR_RADIUS_SECRET \
    auth-port=1812 \
    acct-port=1813

# Enable RADIUS on hotspot profile
/ip hotspot profile set hsprof1 use-radius=yes radius-accounting=yes

# Enable VSA
/radius set [find] use-vendor-id=yes

# Verify
/radius print
```

---

## 💳 M-Pesa Integration

### 1. Get Daraja API Credentials

1. Visit: https://developer.safaricom.co.ke/
2. Sign up / Log in
3. Create a new app
4. Note down:
   - Consumer Key
   - Consumer Secret
   - Passkey (for Lipa Na M-Pesa Online)

### 2. Configure Sandbox

```env
MPESA_CONSUMER_KEY=your_consumer_key_here
MPESA_CONSUMER_SECRET=your_consumer_secret_here
MPESA_SHORTCODE=174379
MPESA_PASSKEY=your_passkey_here
MPESA_CALLBACK_URL=https://yourdomain.com/api/payments/callback
MPESA_ENVIRONMENT=sandbox
```

### 3. Test STK Push

```bash
# Use test phone numbers provided by Safaricom
# Sandbox test numbers: 254708374149, 254708374150, etc.
```

### 4. Go Live (Production)

```env
MPESA_ENVIRONMENT=production
MPESA_SHORTCODE=your_production_shortcode
MPESA_PASSKEY=your_production_passkey
MPESA_CALLBACK_URL=https://yourdomain.com/api/payments/callback
```

**Important**: Callback URL must be publicly accessible HTTPS endpoint.

---

## 🚀 Production Deployment

### 1. Server Preparation

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install required packages
sudo apt install -y nginx certbot python3-certbot-nginx ufw

# Configure firewall
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw allow 1812/udp  # RADIUS Auth
sudo ufw allow 1813/udp  # RADIUS Acct
sudo ufw allow 1700/udp  # RADIUS CoA
sudo ufw enable
```

### 2. Build Backend

```bash
cd backend
npm run build
```

### 3. Install PM2

```bash
sudo npm install -g pm2

# Start application
pm2 start dist/server.enhanced.js --name radius-isp

# Configure auto-start
pm2 startup systemd
pm2 save

# Monitor
pm2 status
pm2 logs radius-isp
```

### 4. Configure Nginx

```bash
sudo nano /etc/nginx/sites-available/radius-isp
```

Add configuration:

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
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    client_max_body_size 10M;
}
```

Enable site:

```bash
sudo ln -s /etc/nginx/sites-available/radius-isp /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 5. SSL Certificate

```bash
sudo certbot --nginx -d api.yourdomain.com

# Auto-renewal (already configured by certbot)
sudo certbot renew --dry-run
```

### 6. Deploy Frontend

```bash
# Build frontend
cd /home/gohon/Desktop/silver/plan-toggle-app
npm run build

# Configure Nginx for frontend
sudo nano /etc/nginx/sites-available/radius-isp-frontend
```

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    root /home/gohon/Desktop/silver/plan-toggle-app/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

Enable and get SSL:

```bash
sudo ln -s /etc/nginx/sites-available/radius-isp-frontend /etc/nginx/sites-enabled/
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
sudo systemctl reload nginx
```

---

## 📊 Monitoring & Maintenance

### Application Monitoring

```bash
# PM2 monitoring
pm2 monit

# View logs
pm2 logs radius-isp --lines 100

# Restart application
pm2 restart radius-isp

# View resource usage
pm2 show radius-isp
```

### Database Backup

```bash
# Create backup script
nano /home/gohon/backup-mongodb.sh
```

```bash
#!/bin/bash
BACKUP_DIR="/home/gohon/backups/mongodb"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p $BACKUP_DIR

mongodump --uri="mongodb://radius_app:password@localhost:27017/radius_isp_billing" \
          --out="$BACKUP_DIR/backup_$DATE"

# Keep only last 7 days
find $BACKUP_DIR -type d -mtime +7 -exec rm -rf {} +

echo "Backup completed: backup_$DATE"
```

```bash
chmod +x /home/gohon/backup-mongodb.sh

# Add to crontab (daily at 2 AM)
crontab -e
0 2 * * * /home/gohon/backup-mongodb.sh
```

### Log Rotation

```bash
# PM2 handles log rotation automatically
# Configure in ecosystem.config.js if needed
```

---

## 🔧 Troubleshooting

### Backend Won't Start

```bash
# Check logs
pm2 logs radius-isp --err

# Check MongoDB connection
mongosh --eval 'db.runCommand({ ping: 1 })'

# Check ports
sudo netstat -tulnp | grep -E '3001|1812|1813|1700'

# Check environment variables
pm2 env radius-isp
```

### RADIUS Not Working

```bash
# Test connectivity
nc -u YOUR_SERVER_IP 1812

# Check firewall
sudo ufw status
sudo iptables -L -n | grep -E '1812|1813'

# View RADIUS logs
pm2 logs radius-isp | grep RADIUS

# Test from MikroTik
/radius incoming print
```

### M-Pesa Callback Not Received

```bash
# Ensure callback URL is HTTPS
# Test callback endpoint
curl -X POST https://yourdomain.com/api/payments/callback \
  -H "Content-Type: application/json" \
  -d '{"test": "data"}'

# Check Nginx logs
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

---

## 📞 Support

For issues:
1. Check logs: `pm2 logs radius-isp`
2. Review MongoDB logs: `sudo journalctl -u mongod -f`
3. Check Nginx logs: `sudo tail -f /var/log/nginx/error.log`

---

**🎉 Deployment Complete!**

Your RADIUS ISP Billing Platform is now ready for production use.
