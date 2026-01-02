'use client';

import { useEffect, useState } from 'react';

interface Stats {
  totalTraders: number;
  totalFundedTraders: number;
  firmExposure: string;
  evaluations: {
    total: number;
    passed: number;
    passRate: number;
  };
}

export function ProtocolStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const response = await fetch(`${apiUrl}/api/stats/protocol`);
      const data = await response.json();
      setStats(data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-gray-800 rounded-lg p-8 border border-gray-700">
        <p className="text-gray-300 text-center">Loading protocol stats...</p>
      </div>
    );
  }

  if (!stats) {
    return null;
  }

  return (
    <div className="bg-gray-800 rounded-lg p-8 border border-gray-700">
      <h2 className="text-2xl font-bold text-white mb-6 text-center">Protocol Statistics</h2>
      <div className="grid md:grid-cols-4 gap-6">
        <div className="text-center">
          <p className="text-3xl font-bold text-primary-500">
            {stats.protocol?.totalTraders || 0}
          </p>
          <p className="text-gray-400 mt-2">Total Traders</p>
        </div>
        <div className="text-center">
          <p className="text-3xl font-bold text-primary-500">
            {stats.protocol?.totalFundedTraders || 0}
          </p>
          <p className="text-gray-400 mt-2">Funded Traders</p>
        </div>
        <div className="text-center">
          <p className="text-3xl font-bold text-primary-500">
            {stats.evaluations?.total || 0}
          </p>
          <p className="text-gray-400 mt-2">Evaluations</p>
        </div>
        <div className="text-center">
          <p className="text-3xl font-bold text-primary-500">
            {stats.evaluations?.passRate?.toFixed(1) || 0}%
          </p>
          <p className="text-gray-400 mt-2">Pass Rate</p>
        </div>
      </div>
    </div>
  );
}
