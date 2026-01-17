import React from 'react';
import { openRouterService } from '../services/openrouter';

export const OpenRouterTestButton = () => {
  const [isLoading, setIsLoading] = React.useState(false);
  const [result, setResult] = React.useState(null);

  const testAPI = async () => {
    setIsLoading(true);
    try {
      const messages = [
        {
          role: 'user',
          content: 'Analyse rapidement mon projet SmartPot IoT et donne 3 conseils d\'optimisation.'
        }
      ];

      const response = await openRouterService.chatCompletion(messages, {
        model: 'anthropic/claude-3-haiku',
        max_tokens: 200
      });

      setResult({
        content: response.choices[0].message.content,
        usage: response.usage,
        model: response.model
      });
    } catch (error) {
      setResult({ error: error.message });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 bg-gray-900/95 backdrop-blur-lg rounded-lg p-3 border border-gray-700/50">
      <button
        onClick={testAPI}
        disabled={isLoading}
        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
          isLoading 
            ? 'bg-gray-600 text-gray-300 cursor-not-allowed' 
            : 'bg-blue-500 hover:bg-blue-600 text-white'
        }`}
      >
        {isLoading ? '🔄 Testing...' : '🧪 Test OpenRouter'}
      </button>
      
      {result && (
        <div className="mt-3 p-3 bg-gray-800/50 rounded-lg text-xs max-w-sm">
          {result.error ? (
            <div className="text-red-400">❌ {result.error}</div>
          ) : (
            <div>
              <div className="text-green-400 mb-2">
                ✅ {result.model} - {result.usage.total_tokens} tokens
              </div>
              <div className="text-gray-300 whitespace-pre-wrap">
                {result.content.substring(0, 200)}...
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};