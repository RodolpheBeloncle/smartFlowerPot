import React, { useState } from 'react';
import { useOpenRouterMonitor } from '../hooks/useOpenRouterMonitor';

export const OpenRouterMonitor = () => {
  const { stats, isMonitoring, alerts, toggleMonitoring, resetSession } = useOpenRouterMonitor();
  const [showDetails, setShowDetails] = useState(false);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 4
    }).format(amount);
  };

  const formatBytes = (tokens) => {
    // Estimation: 1 token ≈ 4 bytes
    return `${(tokens * 4).toFixed(0)} bytes`;
  };

  return (
    <div className="fixed top-4 right-4 z-50 bg-gray-900/95 backdrop-blur-lg rounded-2xl p-4 shadow-2xl border border-gray-700/50 max-w-sm">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className={`w-3 h-3 rounded-full ${isMonitoring ? 'bg-green-500 animate-pulse' : 'bg-gray-500'}`} />
          <h3 className="text-white font-bold text-sm">OpenRouter Monitor</h3>
        </div>
        <button
          onClick={toggleMonitoring}
          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
            isMonitoring 
              ? 'bg-red-500/20 text-red-400 border border-red-500/40' 
              : 'bg-green-500/20 text-green-400 border border-green-500/40'
          }`}
        >
          {isMonitoring ? '⏹️ Stop' : '▶️ Start'}
        </button>
      </div>

      {/* Stats principales */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-gray-800/50 rounded-lg p-3">
          <div className="text-gray-400 text-xs mb-1">Session Cost</div>
          <div className="text-white font-bold text-lg">{formatCurrency(stats.currentSession.cost)}</div>
        </div>
        <div className="bg-gray-800/50 rounded-lg p-3">
          <div className="text-gray-400 text-xs mb-1">Requests</div>
          <div className="text-white font-bold text-lg">{stats.currentSession.requests}</div>
        </div>
      </div>

      {/* Tokens */}
      <div className="bg-gray-800/50 rounded-lg p-3 mb-4">
        <div className="text-gray-400 text-xs mb-2">Session Tokens</div>
        <div className="flex justify-between text-sm">
          <div>
            <span className="text-blue-400">In:</span> {stats.currentSession.tokens.input.toLocaleString()}
          </div>
          <div>
            <span className="text-green-400">Out:</span> {stats.currentSession.tokens.output.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Performance */}
      <div className="flex justify-between text-xs text-gray-400 mb-4">
        <span>Avg: {stats.avgResponseTime.toFixed(0)}ms</span>
        <span className={stats.errorRate > 5 ? 'text-red-400' : 'text-green-400'}>
          Errors: {stats.errorRate.toFixed(1)}%
        </span>
      </div>

      {/* Alerte */}
      {alerts.length > 0 && (
        <div className="space-y-2 mb-4">
          {alerts.slice(0, 3).map((alert, index) => (
            <div
              key={index}
              className={`p-2 rounded-lg text-xs ${
                alert.severity === 'error' 
                  ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                  : 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/40'
              }`}
            >
              {alert.message}
            </div>
          ))}
        </div>
      )}

      {/* Boutons actions */}
      <div className="flex gap-2">
        <button
          onClick={() => setShowDetails(!showDetails)}
          className="flex-1 bg-gray-700/50 hover:bg-gray-700/70 text-white text-xs py-2 px-3 rounded-lg transition-colors"
        >
          {showDetails ? '📊 Hide' : '📊 Details'}
        </button>
        <button
          onClick={resetSession}
          className="bg-gray-700/50 hover:bg-gray-700/70 text-white text-xs py-2 px-3 rounded-lg transition-colors"
        >
          🔄 Reset
        </button>
      </div>

      {/* Détails étendus */}
      {showDetails && (
        <div className="mt-4 pt-4 border-t border-gray-700/50 space-y-3">
          {/* Usage total */}
          <div className="bg-gray-800/50 rounded-lg p-3">
            <div className="text-gray-400 text-xs mb-2">Lifetime Stats</div>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span>Total Cost:</span>
                <span className="text-white font-semibold">{formatCurrency(stats.totalCost)}</span>
              </div>
              <div className="flex justify-between">
                <span>Total Requests:</span>
                <span className="text-white">{stats.totalRequests.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Total Tokens:</span>
                <span className="text-white">
                  {(stats.totalTokens.input + stats.totalTokens.output).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Usage par modèle */}
          {Object.keys(stats.modelUsage).length > 0 && (
            <div className="bg-gray-800/50 rounded-lg p-3">
              <div className="text-gray-400 text-xs mb-2">Model Usage</div>
              <div className="space-y-1 text-xs">
                {Object.entries(stats.modelUsage).map(([model, data]) => (
                  <div key={model} className="flex justify-between">
                    <span className="text-gray-300 truncate max-w-[120px]">{model}</span>
                    <span className="text-white">{data.requests} reqs</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Session time */}
          <div className="bg-gray-800/50 rounded-lg p-3">
            <div className="text-gray-400 text-xs mb-1">Session Duration</div>
            <div className="text-white text-xs font-semibold">
              {Math.floor((Date.now() - stats.currentSession.startTime) / 1000 / 60)} min
            </div>
          </div>
        </div>
      )}

      {/* Config API */}
      {!import.meta.env.VITE_OPENROUTER_API_KEY && (
        <div className="mt-4 p-2 bg-yellow-500/20 border border-yellow-500/40 rounded-lg">
          <p className="text-yellow-400 text-xs">
            ⚠️ Set VITE_OPENROUTER_API_KEY in .env file
          </p>
        </div>
      )}
    </div>
  );
};