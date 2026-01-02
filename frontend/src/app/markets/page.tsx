'use client';

import { useEffect, useState } from 'react';

interface Market {
  id: string;
  pandoraMarketId: string;
  question: string;
  category: string;
  liquidity: string;
  approved: boolean;
  active: boolean;
}

export default function Markets() {
  const [markets, setMarkets] = useState<Market[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMarkets();
  }, []);

  const fetchMarkets = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const response = await fetch(`${apiUrl}/api/markets?approved=true&active=true`);
      const data = await response.json();
      setMarkets(data.markets);
    } catch (error) {
      console.error('Error fetching markets:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800 flex items-center justify-center">
        <p className="text-white text-xl">Loading markets...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-white mb-8">Approved Markets</h1>

        {markets.length === 0 ? (
          <div className="bg-gray-800 rounded-lg p-8 border border-gray-700 text-center">
            <p className="text-gray-300">No approved markets available</p>
          </div>
        ) : (
          <div className="grid gap-6">
            {markets.map((market) => (
              <div
                key={market.id}
                className="bg-gray-800 rounded-lg p-6 border border-gray-700 hover:border-primary-500 transition"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-white mb-2">{market.question}</h3>
                    <div className="flex gap-2">
                      <span className="bg-gray-700 text-gray-300 px-3 py-1 rounded text-sm">
                        {market.category}
                      </span>
                      <span className="bg-primary-900 text-primary-300 px-3 py-1 rounded text-sm">
                        Market #{market.pandoraMarketId}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-gray-400 text-sm">Liquidity</p>
                    <p className="text-xl font-bold text-white">
                      ${parseFloat(market.liquidity).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 mt-4">
                  <button className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded font-semibold">
                    Buy Yes
                  </button>
                  <button className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded font-semibold">
                    Buy No
                  </button>
                  <button className="bg-gray-700 hover:bg-gray-600 text-white px-6 py-2 rounded font-semibold">
                    View Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
