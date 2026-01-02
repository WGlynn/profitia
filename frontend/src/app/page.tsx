'use client';

import Link from 'next/link';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount } from 'wagmi';
import { ProtocolStats } from '@/components/ProtocolStats';

export default function Home() {
  const { isConnected } = useAccount();

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800">
      {/* Navigation */}
      <nav className="border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <h1 className="text-2xl font-bold text-white">Profitia</h1>
            </div>
            <div className="flex items-center gap-4">
              {isConnected && (
                <>
                  <Link
                    href="/dashboard"
                    className="text-gray-300 hover:text-white px-3 py-2 rounded-md text-sm font-medium"
                  >
                    Dashboard
                  </Link>
                  <Link
                    href="/markets"
                    className="text-gray-300 hover:text-white px-3 py-2 rounded-md text-sm font-medium"
                  >
                    Markets
                  </Link>
                  <Link
                    href="/leaderboard"
                    className="text-gray-300 hover:text-white px-3 py-2 rounded-md text-sm font-medium"
                  >
                    Leaderboard
                  </Link>
                </>
              )}
              <ConnectButton />
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center">
          <h1 className="text-5xl font-bold text-white mb-6">
            On-Chain Prop Firm for Prediction Markets
          </h1>
          <p className="text-xl text-gray-300 mb-12 max-w-3xl mx-auto">
            Profitia is a capital allocation and risk management layer built on top of Pandora.
            Get evaluated, receive funding, and trade prediction markets with firm capital.
          </p>

          {!isConnected ? (
            <div className="flex justify-center">
              <ConnectButton />
            </div>
          ) : (
            <div className="flex justify-center gap-4">
              <Link
                href="/dashboard"
                className="bg-primary-600 hover:bg-primary-700 text-white px-8 py-3 rounded-lg font-semibold text-lg"
              >
                Go to Dashboard
              </Link>
              <Link
                href="/evaluation"
                className="bg-gray-700 hover:bg-gray-600 text-white px-8 py-3 rounded-lg font-semibold text-lg"
              >
                Start Evaluation
              </Link>
            </div>
          )}
        </div>

        {/* Features */}
        <div className="grid md:grid-cols-3 gap-8 mt-20">
          <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
            <h3 className="text-xl font-bold text-white mb-3">1. Get Evaluated</h3>
            <p className="text-gray-300">
              Trade with simulated capital using real market data. Demonstrate your skills and
              risk management.
            </p>
          </div>
          <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
            <h3 className="text-xl font-bold text-white mb-3">2. Receive Funding</h3>
            <p className="text-gray-300">
              Pass evaluation and get allocated real capital to trade. Start with $10k and scale
              up to $500k.
            </p>
          </div>
          <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
            <h3 className="text-xl font-bold text-white mb-3">3. Earn Payouts</h3>
            <p className="text-gray-300">
              Keep profits from your trades with transparent payout infrastructure and throttled
              withdrawals.
            </p>
          </div>
        </div>

        {/* Protocol Stats */}
        <div className="mt-20">
          <ProtocolStats />
        </div>

        {/* How It Works */}
        <div className="mt-20">
          <h2 className="text-3xl font-bold text-white text-center mb-12">How It Works</h2>
          <div className="grid md:grid-cols-2 gap-8">
            <div className="bg-gray-800 p-8 rounded-lg border border-gray-700">
              <h3 className="text-2xl font-bold text-white mb-4">For Traders</h3>
              <ul className="space-y-3 text-gray-300">
                <li className="flex items-start">
                  <span className="text-primary-500 mr-2">•</span>
                  <span>Register and connect your wallet</span>
                </li>
                <li className="flex items-start">
                  <span className="text-primary-500 mr-2">•</span>
                  <span>Pay evaluation fee and start simulated trading</span>
                </li>
                <li className="flex items-start">
                  <span className="text-primary-500 mr-2">•</span>
                  <span>Meet requirements: positive PnL, max 5% daily loss, 10% total drawdown</span>
                </li>
                <li className="flex items-start">
                  <span className="text-primary-500 mr-2">•</span>
                  <span>Get funded and trade with real capital</span>
                </li>
                <li className="flex items-start">
                  <span className="text-primary-500 mr-2">•</span>
                  <span>Scale through tiers: Starter → Intermediate → Advanced → Professional</span>
                </li>
              </ul>
            </div>
            <div className="bg-gray-800 p-8 rounded-lg border border-gray-700">
              <h3 className="text-2xl font-bold text-white mb-4">Risk Management</h3>
              <ul className="space-y-3 text-gray-300">
                <li className="flex items-start">
                  <span className="text-primary-500 mr-2">•</span>
                  <span>Per-trader exposure limits enforced on-chain</span>
                </li>
                <li className="flex items-start">
                  <span className="text-primary-500 mr-2">•</span>
                  <span>Per-market and per-outcome caps prevent concentration</span>
                </li>
                <li className="flex items-start">
                  <span className="text-primary-500 mr-2">•</span>
                  <span>Correlation controls for related markets</span>
                </li>
                <li className="flex items-start">
                  <span className="text-primary-500 mr-2">•</span>
                  <span>Automated kill switches for oracle disputes and volatility spikes</span>
                </li>
                <li className="flex items-start">
                  <span className="text-primary-500 mr-2">•</span>
                  <span>Internal netting before routing to Pandora</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
