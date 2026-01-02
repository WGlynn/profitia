'use client';

import { useState } from 'react';
import { useAccount } from 'wagmi';

export default function Evaluation() {
  const { address } = useAccount();
  const [startingBalance, setStartingBalance] = useState('10000');
  const [loading, setLoading] = useState(false);

  const startEvaluation = async () => {
    if (!address) return;

    setLoading(true);
    try {
      // This would trigger on-chain transaction
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const response = await fetch(`${apiUrl}/api/evaluation/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address, startingBalance }),
      });

      if (response.ok) {
        alert('Evaluation started! (On-chain transaction would be executed via wallet)');
      }
    } catch (error) {
      console.error('Error starting evaluation:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-white mb-8">Start Evaluation</h1>

        {/* Evaluation Rules */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700 mb-8">
          <h2 className="text-xl font-bold text-white mb-4">Evaluation Requirements</h2>
          <div className="space-y-3 text-gray-300">
            <div className="flex items-start">
              <span className="text-green-500 mr-2">✓</span>
              <span>Trade for minimum 10 days within 30-day period</span>
            </div>
            <div className="flex items-start">
              <span className="text-green-500 mr-2">✓</span>
              <span>Achieve positive total PnL</span>
            </div>
            <div className="flex items-start">
              <span className="text-red-500 mr-2">✗</span>
              <span>Do not exceed 5% daily loss</span>
            </div>
            <div className="flex items-start">
              <span className="text-red-500 mr-2">✗</span>
              <span>Do not exceed 10% total drawdown</span>
            </div>
            <div className="flex items-start">
              <span className="text-red-500 mr-2">✗</span>
              <span>Position size limit: $1,000 per trade</span>
            </div>
          </div>
        </div>

        {/* Pricing */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700 mb-8">
          <h2 className="text-xl font-bold text-white mb-4">Evaluation Fee</h2>
          <div className="flex justify-between items-center">
            <div>
              <p className="text-3xl font-bold text-white">$100</p>
              <p className="text-gray-400">One-time fee</p>
            </div>
            <div className="text-right">
              <p className="text-gray-400 text-sm">Starting Balance</p>
              <input
                type="number"
                value={startingBalance}
                onChange={(e) => setStartingBalance(e.target.value)}
                className="bg-gray-700 text-white px-4 py-2 rounded text-right text-xl font-bold"
                min="1000"
                max="100000"
                step="1000"
              />
            </div>
          </div>
        </div>

        {/* What You Get */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700 mb-8">
          <h2 className="text-xl font-bold text-white mb-4">Upon Passing Evaluation</h2>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="bg-gray-700 p-4 rounded">
              <p className="text-2xl font-bold text-primary-500">$10,000</p>
              <p className="text-gray-300 text-sm mt-2">Initial Capital</p>
            </div>
            <div className="bg-gray-700 p-4 rounded">
              <p className="text-2xl font-bold text-primary-500">Up to $500k</p>
              <p className="text-gray-300 text-sm mt-2">Max Scaling</p>
            </div>
            <div className="bg-gray-700 p-4 rounded">
              <p className="text-2xl font-bold text-primary-500">NFT Badge</p>
              <p className="text-gray-300 text-sm mt-2">Reputation Token</p>
            </div>
          </div>
        </div>

        {/* Start Button */}
        <button
          onClick={startEvaluation}
          disabled={loading || !address}
          className="w-full bg-primary-600 hover:bg-primary-700 disabled:bg-gray-600 text-white px-6 py-4 rounded-lg font-bold text-lg transition"
        >
          {loading ? 'Starting...' : 'Start Evaluation (100 ETH)'}
        </button>

        <p className="text-gray-400 text-sm text-center mt-4">
          By starting evaluation, you agree to the terms and conditions. This will initiate an
          on-chain transaction.
        </p>
      </div>
    </div>
  );
}
