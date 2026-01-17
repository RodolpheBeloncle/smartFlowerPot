// Configuration OpenRouter pour opencode
export const OPENROUTER_CONFIG = {
  // Clé API (à définir via variables d'environnement)
  API_KEY: import.meta.env.VITE_OPENROUTER_API_KEY || 'your-api-key-here',
  BASE_URL: 'https://openrouter.ai/api/v1',
  
  // Modèles et tarifs (tokens per 1M tokens)
  MODELS: {
    'anthropic/claude-3-haiku': { 
      input: 0.25, 
      output: 1.25,
      name: 'Claude 3 Haiku'
    },
    'anthropic/claude-3-sonnet': { 
      input: 3.0, 
      output: 15.0,
      name: 'Claude 3 Sonnet'
    },
    'anthropic/claude-3-opus': { 
      input: 15.0, 
      output: 75.0,
      name: 'Claude 3 Opus'
    },
    'openai/gpt-4-turbo': { 
      input: 10.0, 
      output: 30.0,
      name: 'GPT-4 Turbo'
    },
    'openai/gpt-3.5-turbo': { 
      input: 0.5, 
      output: 1.5,
      name: 'GPT-3.5 Turbo'
    }
  },
  
  // Configuration par défaut
  DEFAULT_MODEL: 'anthropic/claude-3-haiku',
  MAX_RETRIES: 3,
  TIMEOUT: 30000 // 30 secondes
};

// Conversion de tokens en coûts
export const calculateCost = (inputTokens, outputTokens, model) => {
  const modelConfig = OPENROUTER_CONFIG.MODELS[model];
  if (!modelConfig) return { input: 0, output: 0, total: 0 };
  
  const inputCost = (inputTokens / 1000000) * modelConfig.input;
  const outputCost = (outputTokens / 1000000) * modelConfig.output;
  
  return {
    input: inputCost,
    output: outputCost,
    total: inputCost + outputCost,
    model: modelConfig.name
  };
};

// Historique des requêtes
export const requestHistory = [];