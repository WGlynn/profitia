'use client';

import { useEffect, useState } from 'react';
import { useAccount } from 'wagmi';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface TraderProfile {
  address: string;
  status: string;
  registeredAt: string;
  evaluations: any[];
  fundedAccount: any;
}

export default function Dashboard() {
  const { address, isConnected } = useAccount();
  const router = useRouter();
  const [profile, setProfile] = useState<TraderProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isConnected) {
      router.push('/');
      return;
    }

    if (address) {
      fetchProfile();
    }
  }, [address, isConnected]);

  const fetchProfile = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const response = await fetch(`${apiUrl}/api/traders/${address}`);

      if (response.status === 404) {
        // Trader not registered yet
        setProfile(null);
      } else {
        const data = await response.json();
        setProfile(data.trader);
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const registerTrader = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const response = await fetch(`${apiUrl}/api/traders/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address }),
      });

      if (response.ok) {
        await fetchProfile();
      }
    } catch (error) {
      console.error('Error registering trader:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800 flex items-center justify-center">
        <p className="text-white text-xl">Loading...</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800">
        <div className="max-w-4xl mx-auto px-4 py-20">
          <div className="bg-gray-800 rounded-lg p-8 border border-gray-700 text-center">
            <h2 className="text-2xl font-bold text-white mb-4">Welcome to Profitia</h2>
            <p className="text-gray-300 mb-6">
              You need to register as a trader to start your journey.
            </p>
            <button
              onClick={registerTrader}
              className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-lg font-semibold"
            >
              Register as Trader
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-white mb-8">Dashboard</h1>

        {/* Status Card */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700 mb-8">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-400 text-sm">Status</p>
              <p className="text-2xl font-bold text-white">{profile.status}</p>
            </div>
            <div>
              <p className="text-gray-400 text-sm">Registered</p>
              <p className="text-white">
                {new Date(profile.registeredAt).toLocaleDateString()}
              </p>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <Link
            href="/evaluation"
            className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 border border-gray-700 text-center transition"
          >
            <h3 className="text-xl font-bold text-white mb-2">Start Evaluation</h3>
            <p className="text-gray-400">Begin your trader evaluation</p>
          </Link>
          <Link
            href="/markets"
            className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 border border-gray-700 text-center transition"
          >
            <h3 className="text-xl font-bold text-white mb-2">Browse Markets</h3>
            <p className="text-gray-400">Explore available markets</p>
          </Link>
          <Link
            href="/positions"
            className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 border border-gray-700 text-center transition"
          >
            <h3 className="text-xl font-bold text-white mb-2">View Positions</h3>
            <p className="text-gray-400">Check your open positions</p>
          </Link>
        </div>

        {/* Recent Evaluations */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <h2 className="text-xl font-bold text-white mb-4">Recent Evaluations</h2>
          {profile.evaluations && profile.evaluations.length > 0 ? (
            <div className="space-y-4">
              {profile.evaluations.map((eval: any) => (
                <div
                  key={eval.id}
                  className="bg-gray-700 rounded p-4 flex justify-between items-center"
                >
                  <div>
                    <p className="text-white font-semibold">Evaluation #{eval.evaluationId}</p>
                    <p className="text-gray-400 text-sm">{eval.status}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-white">PnL: {eval.currentPnL}</p>
                    <p className="text-gray-400 text-sm">
                      Trades: {eval.totalTrades}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-400">No evaluations yet</p>
          )}
        </div>

        {/* Funded Account */}
        {profile.fundedAccount && (
          <div className="bg-gray-800 rounded-lg p-6 border border-gray-700 mt-8">
            <h2 className="text-xl font-bold text-white mb-4">Funded Account</h2>
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <p className="text-gray-400 text-sm">Tier</p>
                <p className="text-xl font-bold text-white">{profile.fundedAccount.tier}</p>
              </div>
              <div>
                <p className="text-gray-400 text-sm">Capital</p>
                <p className="text-xl font-bold text-white">
                  ${parseFloat(profile.fundedAccount.currentCapital).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-gray-400 text-sm">Total PnL</p>
                <p
                  className={`text-xl font-bold ${
                    parseFloat(profile.fundedAccount.totalPnL) >= 0
                      ? 'text-green-500'
                      : 'text-red-500'
                  }`}
                >
                  ${parseFloat(profile.fundedAccount.totalPnL).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
