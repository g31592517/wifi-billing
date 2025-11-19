# ⚡ Quick Start Guide

Get your RADIUS ISP Billing Platform running in 10 minutes!

## 🎯 Prerequisites

- Ubuntu 20.04+ or similar Linux distribution
- Node.js 18+ installed
- MongoDB 4.4+ running
- MikroTik router (for testing)

## 🚀 Installation Steps

### 1. Install Dependencies

```bash
# Navigate to backend
cd backend

# Install npm packages
npm install
```

### 2. Configure Environment

```bash
# Copy environment file
cp .env.example .env

# Edit configuration (use your preferred editor)
nano .env
```

**Minimum required changes:**

```env
# Update if using remote MongoDB
MONGODB_URI="mongodb://localhost:27017/radius_isp_billing"

# Change these for security!
JWT_SECRET="change-this-to-random-string"
RADIUS_SECRET="change-this-to-random-string"

# Add your MikroTik router IP
MIKROTIK_WHITELIST=192.168.1.1
```

### 3. Seed Database

```bash
npm run seed
```

You'll get:
- **Admin**: `admin` / `admin123`
- **Test User**: `testuser` / `test123`
- 5 sample packages

### 4. Start Backend Server

```bash
npm run dev
```

Server starts on:
- **API**: http://localhost:3001
- **RADIUS Auth**: UDP 1812
- **RADIUS Acct**: UDP 1813
- **RADIUS CoA**: UDP 1700

### 5. Start Frontend (New Terminal)

```bash
# From project root
cd /home/gohon/Desktop/silver/plan-toggle-app

# Install dependencies
npm install

# Start development server
npm run dev
```

Frontend available at: http://localhost:5173

### 6. Configure MikroTik Router

**Quick setup via terminal:**

```bash
# SSH to your MikroTik
ssh admin@192.168.88.1

# Add RADIUS server (replace YOUR_SERVER_IP)
/radius add service=hotspot,login \
    address=YOUR_SERVER_IP \
    secret=change-this-to-random-string \
    auth-port=1812 \
    acct-port=1813

# Enable RADIUS on hotspot
/ip hotspot profile set hsprof1 \
    use-radius=yes \
    radius-accounting=yes

# Enable VSA
/radius set [find] use-vendor-id=yes
```

For detailed MikroTik setup, see: `backend/mikrotik/hotspot-setup.rsc`

### 7. Test the System

#### Test RADIUS Server

```bash
# From backend directory
npm run test:radius
```

#### Test API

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

#### Test Hotspot Login

1. Connect to MikroTik hotspot WiFi
2. Open browser - should redirect to login page
3. Login with: `testuser` / `test123`
4. Should get internet access based on package

## 📚 Next Steps

### Configure M-Pesa (Optional)

1. Get Daraja API credentials from https://developer.safaricom.co.ke/
2. Update `.env`:

```env
MPESA_CONSUMER_KEY=your_consumer_key
MPESA_CONSUMER_SECRET=your_consumer_secret
MPESA_SHORTCODE=174379
MPESA_PASSKEY=your_passkey
MPESA_CALLBACK_URL=https://yourdomain.com/api/payments/callback
MPESA_ENVIRONMENT=sandbox
```

### Create Your Own Packages

1. Login to frontend as admin (`admin` / `admin123`)
2. Navigate to Packages section
3. Create custom packages with:
   - Duration (hours)
   - Price (in KES cents)
   - Data limit (MB) or unlimited
   - Upload/Download speeds
   - Priority level

### Add Real Users

Users can self-register via the frontend, or admins can add them through the admin panel.

## 🔧 Common Issues

### MongoDB Connection Failed

```bash
# Check if MongoDB is running
sudo systemctl status mongod

# Start MongoDB
sudo systemctl start mongod
```

### RADIUS Ports Already in Use

```bash
# Check what's using the ports
sudo netstat -tulnp | grep -E '1812|1813|1700'

# Kill the process or change ports in .env
```

### MikroTik Can't Reach RADIUS Server

```bash
# Test connectivity from MikroTik
/tool flood-ping YOUR_SERVER_IP

# Check server firewall
sudo ufw allow 1812/udp
sudo ufw allow 1813/udp
sudo ufw allow 1700/udp
```

### Frontend Can't Connect to Backend

1. Check if backend is running: `curl http://localhost:3001/health`
2. Check CORS settings in backend
3. Verify `FRONTEND_URL` in backend `.env`

## 📖 Documentation

- **Full Deployment Guide**: See `DEPLOYMENT_GUIDE.md`
- **Backend README**: See `backend/README.enhanced.md`
- **MikroTik Configs**: See `backend/mikrotik/` directory
- **API Docs**: Available at `http://localhost:3001/api-docs` (coming soon)

## 🎉 Success!

You now have a fully functional RADIUS ISP billing system!

### What You Can Do:

✅ Authenticate users via RADIUS
✅ Track data usage and session time  
✅ Apply bandwidth limits dynamically
✅ Accept M-Pesa payments (when configured)
✅ Generate voucher codes
✅ Manage multiple packages
✅ Monitor active sessions
✅ Disconnect users remotely via CoA

### Access Points:

- **Admin Panel**: http://localhost:5173 (admin/admin123)
- **User Portal**: http://localhost:5173 (testuser/test123)
- **API**: http://localhost:3001/api
- **Health Check**: http://localhost:3001/health

## 💡 Tips

1. **Change default passwords immediately** in production
2. **Backup your database regularly**
3. **Use SSL/HTTPS in production**
4. **Monitor logs** for issues: `pm2 logs radius-isp`
5. **Keep secrets secure** - never commit `.env` to git

## 🆘 Need Help?

- Check logs: `npm run dev` output or `pm2 logs`
- Review MikroTik logs: `/log print`
- Test RADIUS: `npm run test:radius`
- Check MongoDB: `mongosh` then `show dbs`

---

**Happy Billing! 🚀**
