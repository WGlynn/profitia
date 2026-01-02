'use client';

import { useEffect, useState } from 'react';

interface LeaderboardEntry {
  trader: {
    address: string;
  };
  tier: string;
  totalPnL: string;
  totalTrades: number;
}

export default function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const fetchLeaderboard = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const response = await fetch(`${apiUrl}/api/stats/leaderboard`);
      const data = await response.json();
      setLeaderboard(data.leaderboard);
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800 flex items-center justify-center">
        <p className="text-white text-xl">Loading leaderboard...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-white mb-8">Trader Leaderboard</h1>

        <div className="bg-gray-800 rounded-lg border border-gray-700 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-900">
              <tr>
                <th className="px-6 py-4 text-left text-gray-300 font-semibold">Rank</th>
                <th className="px-6 py-4 text-left text-gray-300 font-semibold">Trader</th>
                <th className="px-6 py-4 text-left text-gray-300 font-semibold">Tier</th>
                <th className="px-6 py-4 text-right text-gray-300 font-semibold">Total PnL</th>
                <th className="px-6 py-4 text-right text-gray-300 font-semibold">Trades</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-400">
                    No traders yet
                  </td>
                </tr>
              ) : (
                leaderboard.map((entry, index) => (
                  <tr
                    key={entry.trader.address}
                    className="border-t border-gray-700 hover:bg-gray-700 transition"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        {index === 0 && <span className="text-2xl mr-2">🥇</span>}
                        {index === 1 && <span className="text-2xl mr-2">🥈</span>}
                        {index === 2 && <span className="text-2xl mr-2">🥉</span>}
                        <span className="text-white font-semibold">{index + 1}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <code className="text-primary-400">
                        {formatAddress(entry.trader.address)}
                      </code>
                    </td>
                    <td className="px-6 py-4">
                      <span className="bg-gray-700 text-gray-300 px-3 py-1 rounded text-sm">
                        {entry.tier}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span
                        className={`font-bold ${
                          parseFloat(entry.totalPnL) >= 0 ? 'text-green-500' : 'text-red-500'
                        }`}
                      >
                        ${parseFloat(entry.totalPnL).toLocaleString()}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right text-gray-300">
                      {entry.totalTrades}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
