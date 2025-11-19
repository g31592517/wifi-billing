# RADIUS ISP Billing - Frontend

React + TypeScript + Vite frontend application for the RADIUS ISP Billing System.

## Tech Stack

- **Framework:** React 18
- **Build Tool:** Vite
- **Language:** TypeScript
- **Styling:** TailwindCSS
- **UI Components:** Radix UI + shadcn/ui
- **State Management:** TanStack Query (React Query)
- **Routing:** React Router
- **Form Handling:** React Hook Form + Zod
- **HTTP Client:** Axios

## Project Structure

```
frontend/
├── src/
│   ├── components/     # Reusable UI components
│   ├── pages/          # Page components
│   ├── hooks/          # Custom React hooks
│   ├── lib/            # Utility functions
│   └── ui/             # shadcn/ui components
├── public/             # Static assets
├── index.html          # Entry HTML file
├── package.json        # Dependencies
└── vite.config.ts      # Vite configuration
```

## Getting Started

### Prerequisites

- Node.js 18+ or Bun
- Backend server running on `http://localhost:3001`

### Installation

```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install
# or
bun install
```

### Development

```bash
# Start development server
npm run dev
# or
bun dev

# Open browser at http://localhost:5173
```

### Build for Production

```bash
# Create production build
npm run build
# or
bun run build

# Preview production build
npm run preview
```

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## Environment Variables

Create a `.env` file in the frontend directory:

```env
VITE_API_BASE_URL=http://localhost:3001/api
VITE_APP_NAME=RADIUS ISP Billing
```

## Features

- User authentication (login/register)
- Package browsing and purchase
- Real-time usage monitoring
- Payment integration (M-Pesa)
- User profile management
- Admin dashboard (if applicable)

## API Integration

The frontend connects to the backend API at `http://localhost:3001/api`

Key endpoints:
- `/auth/*` - Authentication
- `/packages/*` - Package management
- `/payments/*` - Payment processing
- `/users/*` - User management

## Styling

This project uses:
- **TailwindCSS** for utility-first CSS
- **shadcn/ui** for pre-built accessible components
- **Radix UI** for headless UI primitives

## Contributing

Refer to the main project README in the root directory for contribution guidelines.

## License

MIT
