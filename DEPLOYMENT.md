# Profitia Deployment Guide

This guide will walk you through deploying the complete Profitia stack.

## Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0
- PostgreSQL >= 14
- Docker (optional, for containerized deployment)
- Ethereum wallet with ETH for deployment

## Quick Start with Docker

The fastest way to get started is using Docker Compose:

```bash
# Start all services
docker-compose up -d

# Check logs
docker-compose logs -f

# Stop all services
docker-compose down
```

This will start:
- PostgreSQL on port 5432
- Redis on port 6379
- Hardhat local network on port 8545
- Backend API on port 3001
- Frontend on port 3000

## Manual Deployment

### 1. Install Dependencies

```bash
# Install all workspace dependencies
npm install

# Install individual package dependencies
npm install -w contracts
npm install -w backend
npm install -w frontend
```

### 2. Environment Configuration

Create `.env` files based on `.env.example`:

```bash
cp .env.example .env
# Edit .env with your configuration
```

**Required Environment Variables:**

```env
# Blockchain
ETHEREUM_RPC_URL=http://localhost:8545
PRIVATE_KEY=your_private_key_here

# Database
DATABASE_URL=postgresql://profitia:profitia@localhost:5432/profitia

# API
API_PORT=3001
API_SECRET=your_secret_here
JWT_SECRET=your_jwt_secret_here

# Frontend
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_CHAIN_ID=1
```

### 3. Database Setup

```bash
# Start PostgreSQL (if not using Docker)
# Option 1: Using Docker
docker run --name profitia-postgres -e POSTGRES_PASSWORD=profitia -e POSTGRES_DB=profitia -p 5432:5432 -d postgres:15

# Option 2: Using local PostgreSQL
createdb profitia

# Run migrations
cd backend
npx prisma migrate dev
npx prisma generate
```

### 4. Smart Contract Deployment

```bash
cd contracts

# Start local Hardhat network (in separate terminal)
npx hardhat node

# Compile contracts
npm run compile

# Deploy to local network
npm run deploy:local

# Or deploy to testnet/mainnet
npm run deploy -- --network sepolia
```

**Save the deployed contract addresses!** They will be written to `contracts/deployment.json`.

Update your `.env` file with the deployed addresses:

```env
PROFITIA_CONTRACT_ADDRESS=0x...
RISK_MANAGER_ADDRESS=0x...
TREASURY_ADDRESS=0x...
TOKEN_ADDRESS=0x...
REPUTATION_ADDRESS=0x...
```

### 5. Backend Deployment

```bash
cd backend

# Build
npm run build

# Start server
npm start

# Or for development
npm run dev
```

The API will be available at `http://localhost:3001`.

### 6. Frontend Deployment

```bash
cd frontend

# Build
npm run build

# Start production server
npm start

# Or for development
npm run dev
```

The frontend will be available at `http://localhost:3000`.

## Production Deployment

### Smart Contracts

For production deployment to mainnet or testnets:

1. **Update hardhat.config.ts** with network configuration:

```typescript
networks: {
  sepolia: {
    url: process.env.SEPOLIA_RPC_URL,
    accounts: [process.env.PRIVATE_KEY],
  },
  mainnet: {
    url: process.env.MAINNET_RPC_URL,
    accounts: [process.env.PRIVATE_KEY],
  },
}
```

2. **Deploy:**

```bash
npm run deploy -- --network sepolia
```

3. **Verify contracts:**

```bash
npx hardhat verify --network sepolia DEPLOYED_CONTRACT_ADDRESS
```

### Backend

Deploy backend to your preferred hosting provider:

**Option 1: Traditional Hosting (VPS, EC2, etc.)**

```bash
# Build
npm run build

# Use PM2 for process management
npm install -g pm2
pm2 start dist/index.js --name profitia-api

# Set up nginx reverse proxy
# Configure SSL with Let's Encrypt
```

**Option 2: Docker**

```bash
docker build -t profitia-backend ./backend
docker run -p 3001:3001 --env-file .env profitia-backend
```

**Option 3: Cloud Platforms**

- Deploy to Railway, Render, Heroku, or similar
- Configure environment variables in platform dashboard
- Connect PostgreSQL database

### Frontend

Deploy frontend to Vercel, Netlify, or similar:

**Vercel (Recommended for Next.js):**

```bash
# Install Vercel CLI
npm install -g vercel

# Deploy
cd frontend
vercel
```

Configure environment variables in Vercel dashboard:
- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_CHAIN_ID`
- `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID`

## Post-Deployment Checklist

1. **Verify smart contracts are deployed correctly:**
   ```bash
   npm run test -w contracts
   ```

2. **Check API endpoints:**
   ```bash
   curl http://your-api-url/health
   ```

3. **Test frontend connectivity:**
   - Connect wallet
   - Register as trader
   - Browse markets

4. **Set up monitoring:**
   - Configure Sentry for error tracking
   - Set up logging aggregation
   - Monitor blockchain events

5. **Configure risk parameters:**
   - Update exposure limits
   - Set correlation thresholds
   - Configure payout caps

## Troubleshooting

### Database Connection Issues

```bash
# Test PostgreSQL connection
psql -U profitia -d profitia -h localhost

# Reset database
npx prisma migrate reset
```

### Smart Contract Issues

```bash
# Clean and recompile
npm run clean
npm run compile

# Verify deployment
npx hardhat console --network localhost
```

### API Issues

```bash
# Check logs
pm2 logs profitia-api

# Restart server
pm2 restart profitia-api
```

## Security Considerations

1. **Never commit private keys** - Use environment variables
2. **Audit smart contracts** before mainnet deployment
3. **Enable rate limiting** on API endpoints
4. **Configure CORS** appropriately
5. **Use HTTPS** for all production endpoints
6. **Regular security updates** for dependencies
7. **Monitor for suspicious activity** in smart contracts

## Maintenance

### Database Backups

```bash
# Backup
pg_dump profitia > backup.sql

# Restore
psql profitia < backup.sql
```

### Smart Contract Upgrades

Profitia uses upgradeable contracts pattern. To upgrade:

```bash
npm run upgrade -- --network mainnet
```

### Monitoring

Set up monitoring for:
- API uptime and response times
- Database performance
- Blockchain events
- Error rates
- User activity

## Support

For issues and questions:
- GitHub Issues: https://github.com/yourusername/profitia/issues
- Documentation: https://docs.profitia.io
- Discord: https://discord.gg/profitia
