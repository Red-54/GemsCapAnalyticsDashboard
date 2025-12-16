# Gemscap Quant Analytics Frontend

A stunning, real-time quantitative analytics dashboard built with Next.js 14, featuring glassmorphism design, vibrant gradient accents, and smooth animations.

## Features

- **Real-time Data**: WebSocket connection for live price updates
- **Interactive Charts**: ApexCharts with candlestick, line, and area charts
- **Glassmorphism UI**: Beautiful frosted glass effect components
- **Z-Score Gauge**: Animated radial gauge for spread z-score visualization
- **Analytics Panel**: Live statistics including hedge ratio, correlation, R²
- **ADF Test**: One-click stationarity testing
- **Backtest Engine**: Mean-reversion strategy backtester with configurable parameters
- **Alert System**: Create and manage price/z-score alerts with notifications
- **Data Export**: Download OHLC data and analytics as CSV

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS with custom theme
- **Charts**: ApexCharts (react-apexcharts)
- **State**: Zustand
- **Animations**: Framer Motion
- **Icons**: Lucide React
- **Fonts**: Inter + JetBrains Mono

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- Backend API running (see backend README)

### Installation

1. Install dependencies:
```bash
cd frontend
npm install
```

2. Create environment file:
```bash
cp .env.local.example .env.local
```

3. Update `.env.local` with your backend URL:
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000/ws/live
```

4. Start the development server:
```bash
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
frontend/
├── app/
│   ├── layout.tsx       # Root layout with fonts
│   ├── page.tsx         # Main dashboard
│   ├── globals.css      # Global styles
│   └── providers.tsx    # Context providers
├── components/
│   ├── ui/              # Reusable UI components
│   ├── dashboard/       # Dashboard-specific components
│   ├── charts/          # Chart components
│   ├── analytics/       # Analytics display
│   ├── alerts/          # Alert management
│   └── export/          # Data export
├── hooks/               # Custom React hooks
├── stores/              # Zustand stores
├── lib/                 # Utilities and API client
└── types/               # TypeScript types
```

## Key Components

### Dashboard
- **Header**: Connection status, navigation
- **PriceCards**: Live BTC/ETH prices with sparklines
- **SignalIndicator**: Trading signal display
- **ControlPanel**: Settings for timeframe, window, method

### Charts
- **PriceChart**: Dual-asset line/candlestick chart
- **SpreadChart**: Spread and z-score with entry/exit zones
- **ZScoreGauge**: Animated radial gauge
- **CorrelationChart**: Rolling correlation time series
- **BacktestPanel**: Strategy backtester

### Analytics
- **AnalyticsPanel**: Hedge ratio, R², correlation, ADF test

### Alerts
- **AlertList**: Manage active alerts
- **AlertForm**: Create new alerts
- **AlertNotifications**: Toast notifications

## Design System

### Colors
```css
--bg-primary: #0a0a0f
--bg-secondary: #12121a
--accent-cyan: #00d4ff
--accent-purple: #a855f7
--success: #22c55e
--danger: #ef4444
```

### Effects
- Glassmorphism: `backdrop-blur-xl bg-white/[0.03]`
- Glow shadows: `shadow-glow-cyan`, `shadow-glow-purple`
- Gradient text: `bg-gradient-primary bg-clip-text`

## Scripts

```bash
npm run dev      # Development server
npm run build    # Production build
npm run start    # Start production server
npm run lint     # Run ESLint
```

## Browser Support

- Chrome (recommended)
- Firefox
- Safari
- Edge

## License

MIT

