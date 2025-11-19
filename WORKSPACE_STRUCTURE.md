# Workspace Structure

This document describes the organization of the RADIUS ISP Billing System workspace.

## 📁 Root Directory Structure

```
plan-toggle-app/
├── backend/              # Backend application (Node.js + TypeScript + MongoDB)
├── frontend/             # Frontend application (React + TypeScript + Vite)
├── DEPLOYMENT_GUIDE.md   # Comprehensive deployment documentation
├── PROJECT_SUMMARY.md    # Project overview and features
├── QUICKSTART.md         # Quick start guide
├── README.md             # Main project README
└── .git/                 # Git repository
```

## 🔧 Backend Directory

```
backend/
├── src/
│   ├── controllers/      # Request handlers (Mongoose-based)
│   ├── database/         # MongoDB models and connection
│   ├── middleware/       # Express middleware (auth, validation)
│   ├── routes/           # API routes
│   ├── services/         # Business logic (RADIUS, M-Pesa)
│   ├── types/            # TypeScript type declarations
│   ├── utils/            # Utility functions (logger, etc.)
│   └── server.enhanced.ts # Main server entry point
├── tests/
│   ├── simulator/        # RADIUS simulator test suite
│   └── mpesa-mock-tests.ts # M-Pesa payment tests
├── mikrotik/             # MikroTik router configuration scripts
├── reports/              # Test reports and documentation
├── logs/                 # Application logs
├── scripts/              # Utility scripts
├── .env                  # Environment variables (DO NOT COMMIT)
├── .env.example          # Environment template
├── package.json          # Backend dependencies
├── tsconfig.json         # TypeScript configuration
└── README.enhanced.md    # Backend documentation
```

### Backend Technologies
- **Runtime:** Node.js with TypeScript
- **Framework:** Express.js
- **Database:** MongoDB with Mongoose ODM
- **RADIUS:** node-radius library (UDP sockets)
- **Logging:** Winston
- **Authentication:** JWT
- **Payment:** M-Pesa Daraja API

### Backend Services
- **RADIUS Auth Server:** Port 1812 (UDP)
- **RADIUS Accounting Server:** Port 1813 (UDP)
- **RADIUS CoA Server:** Port 1700 (UDP)
- **HTTP API Server:** Port 3001 (TCP)

## 🎨 Frontend Directory

```
frontend/
├── src/
│   ├── components/       # Reusable UI components
│   │   └── ui/           # shadcn/ui components
│   ├── pages/            # Page components
│   ├── hooks/            # Custom React hooks
│   ├── lib/              # Utility functions
│   └── App.tsx           # Main app component
├── public/               # Static assets
├── index.html            # Entry HTML file
├── package.json          # Frontend dependencies
├── vite.config.ts        # Vite configuration
├── tailwind.config.ts    # TailwindCSS configuration
├── tsconfig.json         # TypeScript configuration
└── README.md             # Frontend documentation
```

### Frontend Technologies
- **Framework:** React 18
- **Build Tool:** Vite
- **Language:** TypeScript
- **Styling:** TailwindCSS
- **UI Components:** Radix UI + shadcn/ui
- **State Management:** TanStack Query
- **Routing:** React Router
- **Forms:** React Hook Form + Zod

### Frontend Dev Server
- **Port:** 5173 (default Vite port)
- **API Endpoint:** http://localhost:3001/api

## 📚 Documentation Files

### Root Level
- **DEPLOYMENT_GUIDE.md** - Complete deployment instructions
- **PROJECT_SUMMARY.md** - Feature overview and architecture
- **QUICKSTART.md** - Quick setup guide
- **README.md** - Main project documentation
- **WORKSPACE_STRUCTURE.md** - This file

### Backend Specific
- **backend/README.enhanced.md** - Detailed backend documentation
- **backend/tests/simulator/README.md** - Simulator documentation
- **backend/reports/FINAL_TEST_CLEANUP_REPORT.md** - Test results

### Frontend Specific
- **frontend/README.md** - Frontend setup and usage

## 🗑️ Removed/Deprecated

The following have been removed from the workspace:

### Backend Cleanup
- ✅ `prisma/` - Old PostgreSQL/Prisma schema
- ✅ `src/controllers/*Controller.ts` - Old Prisma-based controllers
- ✅ `src/services/radiusService.ts` - Old service implementation
- ✅ `src/services/mpesaService.ts` - Old service stub
- ✅ `src/server.ts` - Old server file
- ✅ `setup.sh` - Legacy setup script
- ✅ Old backend `README.md` - Replaced by README.enhanced.md

## 🚀 Quick Commands

### Backend
```bash
cd backend

# Development
npm run dev              # Start server with hot reload
npm run build            # Build TypeScript
npm start                # Start production server

# Testing
npm run test:simulator   # Run RADIUS simulator
npm run seed             # Seed database
```

### Frontend
```bash
cd frontend

# Development
npm run dev              # Start dev server (port 5173)
npm run build            # Build for production
npm run preview          # Preview production build
```

### Full Stack Development
```bash
# Terminal 1 - Backend
cd backend && npm run dev

# Terminal 2 - Frontend  
cd frontend && npm run dev

# Terminal 3 - MongoDB (if not running as service)
mongod
```

## 📦 Dependencies

### Backend
- Core: express, mongoose, radius, winston
- Auth: jsonwebtoken, bcryptjs
- Payment: axios (M-Pesa Daraja API)
- Dev: typescript, tsx, @types/node

### Frontend
- Core: react, react-dom, react-router-dom
- Build: vite, typescript
- Styling: tailwindcss, @radix-ui/*
- Utils: @tanstack/react-query, axios, zod

## 🔐 Environment Files

### Backend `.env`
```env
MONGODB_URI=mongodb://localhost:27017/radius_isp_billing
JWT_SECRET=your-secret-key
RADIUS_SECRET=your-radius-secret
RADIUS_AUTH_PORT=1812
RADIUS_ACCT_PORT=1813
RADIUS_COA_PORT=1700
MPESA_* # M-Pesa credentials
```

### Frontend `.env`
```env
VITE_API_BASE_URL=http://localhost:3001/api
VITE_APP_NAME=RADIUS ISP Billing
```

## 📊 Ports Summary

| Service | Port | Protocol | Status |
|---------|------|----------|--------|
| Frontend Dev | 5173 | HTTP | Development |
| Backend API | 3001 | HTTP | Always |
| RADIUS Auth | 1812 | UDP | Always |
| RADIUS Acct | 1813 | UDP | Always |
| RADIUS CoA | 1700 | UDP | Always |
| MongoDB | 27017 | TCP | Always |

## 🎯 Clean Workspace Benefits

✅ **Organized:** Clear separation of frontend and backend  
✅ **Maintainable:** Easy to navigate and understand  
✅ **Documented:** Comprehensive README files  
✅ **Scalable:** Each part can be deployed independently  
✅ **Clean:** No legacy or deprecated files  

---

**Last Updated:** 2025-11-10  
**Structure Version:** 2.0
