# Profitia

> On-chain prop firm for prediction markets, built on Pandora

Status: design and reference implementation. Not deployed to any network.

## Overview

Profitia is a capital allocation and risk management layer that evaluates traders, allocates firm capital, and enforces risk limits when trading existing Pandora markets. It professionalizes participation in prediction markets through standardized evaluation, disciplined risk controls, and transparent payout infrastructure.

## System Architecture

```
Trader → Profitia → Pandora

┌─────────────────────────────────────────────────────────┐
│                       Profitia                          │
├─────────────────────────────────────────────────────────┤
│  • Market Intake Layer                                  │
│  • Trader Evaluation Engine                             │
│  • Funded Trading Engine                                │
│  • Risk Management System                               │
│  • Treasury & Payout System                             │
│  • Token & Governance                                   │
└─────────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────────┐
│                      Pandora                            │
├─────────────────────────────────────────────────────────┤
│  • Market Creation                                      │
│  • Liquidity Provision                                  │
│  • Settlement & Oracles                                 │
└─────────────────────────────────────────────────────────┘
```

## Project Structure

```
profitia/
├── contracts/          # Smart contracts (Solidity/Hardhat)
│   ├── src/
│   │   ├── core/      # Core protocol contracts
│   │   ├── risk/      # Risk management contracts
│   │   └── token/     # Token and governance
│   └── test/          # Contract tests
├── backend/           # Backend API (Node.js/Express)
│   ├── src/
│   │   ├── api/       # REST API routes
│   │   ├── services/  # Business logic
│   │   └── db/        # Database models
│   └── test/          # API tests
└── frontend/          # Frontend UI (Next.js/React)
    ├── src/
    │   ├── app/       # Next.js pages
    │   ├── components/# React components
    │   └── lib/       # Utilities
    └── public/        # Static assets
```

## Key Features

### 1. Market Intake Layer
- Ingests Pandora markets in read-only mode
- Filters markets based on liquidity, resolution clarity, volatility
- Only approved markets exposed to traders

### 2. Trader Lifecycle
1. **Registration** - Create account and profile
2. **Evaluation** - Simulated trading with real market data
3. **Funded** - Live capital allocation after passing evaluation
4. **Scaling** - Tiered risk access based on performance
5. **Payout** - Withdraw profits with throttling controls
6. **Suspension/Reset** - Account management

### 3. Evaluation Engine
- Simulated trading (no real capital)
- Real Pandora pricing data
- Enforces: max daily loss, drawdown, position limits, consistency
- Evaluation fees cover fixed costs

### 4. Risk Management
- **Exposure controls**: per-trader, per-market, per-outcome, firm-wide
- **Correlation controls**: prevents correlated market concentration
- **Netting engine**: internal position netting before Pandora routing
- **Kill switches**: automated halts on oracle disputes, volatility spikes

### 5. Treasury System
- **Operating Treasury**: evaluation fees
- **Trader Payout Pool**: funded account profits
- **Risk Reserve**: insurance pool
- Throttled payouts with caps and deferred balances

### 6. Token & Governance
- **Token**: freely tradable, for access & governance (not equity/yield)
- **Reputation**: soulbound, earned via performance
- **Staking**: backstop risk pools, gain governance weight
- **Governance**: bounded voting on risk parameters, market rules

## Getting Started

### Prerequisites
- Node.js >= 18.0.0
- npm >= 9.0.0
- PostgreSQL >= 14
- Docker (optional)

### Installation

```bash
# Clone repository
git clone https://github.com/WGlynn/profitia.git
cd profitia

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your configuration

# Start PostgreSQL (or use Docker)
docker-compose up -d postgres

# Run database migrations
npm run migrate -w backend

# Start development servers
npm run dev
```

This will start:
- Smart contracts development network (Hardhat) on port 8545
- Backend API server on port 3001
- Frontend development server on port 3000

### Running Tests

```bash
# Run all tests
npm test

# Run smart contract tests only
npm test -w contracts

# Run backend tests only
npm test -w backend
```

### Deployment

```bash
# Build all packages
npm run build

# Deploy smart contracts
npm run deploy -w contracts -- --network <network-name>

# Deploy backend (configure your hosting)
npm run deploy -w backend

# Deploy frontend (Vercel, Netlify, etc.)
npm run deploy -w frontend
```

## Smart Contracts

### Core Contracts

- **Profitia.sol** - Main protocol contract
- **MarketIntake.sol** - Market filtering and approval
- **EvaluationEngine.sol** - Trader evaluation logic
- **FundedTrading.sol** - Live capital allocation
- **RiskManager.sol** - Risk controls and limits
- **Treasury.sol** - Multi-pool treasury system
- **ProfitiaToken.sol** - Protocol token (ERC20)
- **Reputation.sol** - Soulbound reputation (ERC721)
- **Governance.sol** - Token-based governance

## API Endpoints

### Traders
- `POST /api/traders/register` - Register new trader
- `GET /api/traders/:id` - Get trader profile
- `GET /api/traders/:id/stats` - Get trader statistics

### Markets
- `GET /api/markets` - List approved markets
- `GET /api/markets/:id` - Get market details
- `GET /api/markets/:id/positions` - Get market positions

### Evaluation
- `POST /api/evaluation/start` - Start evaluation
- `POST /api/evaluation/trade` - Execute simulated trade
- `GET /api/evaluation/:id/status` - Get evaluation status

### Funded Trading
- `POST /api/funded/trade` - Execute live trade
- `GET /api/funded/:id/positions` - Get funded positions
- `GET /api/funded/:id/pnl` - Get profit/loss

### Risk
- `GET /api/risk/exposure` - Get exposure metrics
- `GET /api/risk/limits` - Get risk limits

## Environment Variables

```env
# Blockchain
ETHEREUM_RPC_URL=
PRIVATE_KEY=
CONTRACT_ADDRESS=

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/profitia

# API
API_PORT=3001
API_SECRET=

# Pandora Integration
PANDORA_API_URL=
PANDORA_API_KEY=

# Frontend
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_CHAIN_ID=1
```

## Security Considerations

- Smart contract audits required before mainnet
- Oracle dependency analysis
- Front-running mitigation
- Sybil resistance mechanisms
- Rate limiting on API endpoints
- Input validation and sanitization

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT License - see LICENSE file for details

## Disclaimer

This software is provided as-is. Profitia is designed for jurisdictional neutrality and provides capital access and evaluation services. Users are responsible for compliance with local regulations.
