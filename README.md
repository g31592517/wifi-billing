# RADIUS ISP Billing System

A comprehensive full-stack ISP billing solution with RADIUS authentication, accounting, and payment integration.

## 🎯 Overview

This system provides complete hotspot and PPPoE billing functionality for Internet Service Providers, integrating MikroTik routers with RADIUS authentication, MongoDB database, and M-Pesa payment processing.

## 📁 Project Structure

```
plan-toggle-app/
├── backend/              # Node.js + TypeScript + MongoDB backend
│   ├── src/              # Source code
│   ├── tests/            # Test suites including RADIUS simulator
│   ├── mikrotik/         # MikroTik configuration scripts
│   └── reports/          # Test reports
├── frontend/             # React + TypeScript + Vite frontend
│   ├── src/              # Source code
│   └── public/           # Static assets
├── DEPLOYMENT_GUIDE.md   # Complete deployment instructions
├── PROJECT_SUMMARY.md    # Features and architecture
├── QUICKSTART.md         # Quick setup guide
└── WORKSPACE_STRUCTURE.md # Detailed workspace organization
```

## 🚀 Quick Start

### Backend Setup
```bash
cd backend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your settings

# Seed database
npm run seed

# Start server
npm run dev
```

### Frontend Setup
```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

## 🛠️ Technologies

### Backend
- **Runtime:** Node.js + TypeScript
- **Framework:** Express.js
- **Database:** MongoDB + Mongoose
- **RADIUS:** Custom implementation with UDP sockets
- **Payment:** M-Pesa Daraja API
- **Logging:** Winston

### Frontend
- **Framework:** React 18
- **Build:** Vite
- **Language:** TypeScript
- **Styling:** TailwindCSS
- **UI:** Radix UI + shadcn/ui
- **State:** TanStack Query

## ✨ Features

### RADIUS Services
- ✅ Authentication (Port 1812)
- ✅ Accounting (Port 1813)
- ✅ CoA/Disconnect Messages (Port 1700)
- ✅ MikroTik VSA support
- ✅ Session management
- ✅ Data quota tracking

### Billing
- ✅ Package management
- ✅ User subscriptions
- ✅ Balance tracking
- ✅ Usage monitoring
- ✅ Automated package expiry

### Payment Integration
- ✅ M-Pesa STK Push
- ✅ Payment callbacks
- ✅ Transaction history
- ✅ Automated balance updates

### User Management
- ✅ Registration & authentication
- ✅ Profile management
- ✅ Package purchase
- ✅ Real-time usage stats

## 📊 System Status

### Current State: ✅ **OPERATIONAL**

- ✅ Backend server running (Port 3001)
- ✅ RADIUS services active (1812, 1813, 1700)
- ✅ MongoDB connected
- ✅ All tests passed (100%)
- ✅ Build verified with 0 errors
- ✅ Documentation complete

## 📚 Documentation

- **[QUICKSTART.md](./QUICKSTART.md)** - Get started in 5 minutes
- **[DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)** - Complete deployment guide
- **[PROJECT_SUMMARY.md](./PROJECT_SUMMARY.md)** - Features and architecture
- **[WORKSPACE_STRUCTURE.md](./WORKSPACE_STRUCTURE.md)** - Project organization
- **[backend/README.enhanced.md](./backend/README.enhanced.md)** - Backend details
- **[frontend/README.md](./frontend/README.md)** - Frontend details

## 🧪 Testing

### Backend Tests
```bash
cd backend

# Run M-Pesa mock tests
npx tsx tests/mpesa-mock-tests.ts

# Run RADIUS simulator
npm run test:simulator

# Run specific test scenarios
npm run test:simulator:auth
npm run test:simulator:accounting
npm run test:simulator:concurrency
```

### Test Results
- **M-Pesa Tests:** 3/3 passed (100%)
- **Database:** Seeded successfully
- **Build:** 0 errors
- **Server:** All ports operational

## 🔧 Configuration

### Backend Environment
```env
MONGODB_URI=mongodb://localhost:27017/radius_isp_billing
JWT_SECRET=your-secret-key
RADIUS_SECRET=your-radius-secret
RADIUS_AUTH_PORT=1812
RADIUS_ACCT_PORT=1813
RADIUS_COA_PORT=1700
MPESA_CONSUMER_KEY=your-key
MPESA_CONSUMER_SECRET=your-secret
```

### Frontend Environment
```env
VITE_API_BASE_URL=http://localhost:3001/api
```

## 🌐 API Endpoints

- **Health:** `GET /health`
- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`
- **Packages:** `GET /api/packages`, `POST /api/packages/assign`
- **Payments:** `POST /api/payments/initiate`, `POST /api/payments/callback`
- **Users:** `GET /api/users/profile`, `GET /api/users/packages`

## 🖥️ MikroTik Configuration

Scripts available in `backend/mikrotik/`:
- `hotspot-setup.rsc` - Hotspot configuration
- `pppoe-setup.rsc` - PPPoE configuration

## 📦 Ports

| Service | Port | Protocol |
|---------|------|----------|
| Frontend Dev | 5173 | HTTP |
| Backend API | 3001 | HTTP |
| RADIUS Auth | 1812 | UDP |
| RADIUS Acct | 1813 | UDP |
| RADIUS CoA | 1700 | UDP |
| MongoDB | 27017 | TCP |

## 👥 Default Credentials

After seeding:
- **Admin:** `admin` / `admin123`
- **Test User:** `testuser` / `test123`

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests
5. Submit a pull request

## 📄 License

MIT

## 📞 Support

For issues and questions, please refer to the documentation files or create an issue in the repository.

---

**Version:** 1.0.0  
**Last Updated:** 2025-11-10  
**Status:** Production Ready
