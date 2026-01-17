import { OPENROUTER_CONFIG } from '../openrouter-config';
import axios from 'axios';

// Service pour faire des appels OpenRouter avec monitoring intégré
export class OpenRouterService {
  constructor() {
    this.baseURL = OPENROUTER_CONFIG.BASE_URL;
    this.apiKey = OPENROUTER_CONFIG.API_KEY;
  }

  async chatCompletion(messages, options = {}) {
    const startTime = Date.now();
    
    try {
      const response = await axios.post(`${this.baseURL}/chat/completions`, {
        model: options.model || OPENROUTER_CONFIG.DEFAULT_MODEL,
        messages,
        temperature: options.temperature || 0.7,
        max_tokens: options.max_tokens || 1000,
        ...options
      }, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'HTTP-Referer': window.location.origin,
          'X-Title': 'SmartPot IoT Monitor'
        }
      });

      const responseTime = Date.now() - startTime;
      
      // Log pour le monitoring
      console.log('🤖 OpenRouter API Call:', {
        model: options.model || OPENROUTER_CONFIG.DEFAULT_MODEL,
        responseTime,
        inputTokens: response.data.usage?.prompt_tokens,
        outputTokens: response.data.usage?.completion_tokens,
        cost: this.calculateCost(
          response.data.usage?.prompt_tokens || 0,
          response.data.usage?.completion_tokens || 0,
          options.model || OPENROUTER_CONFIG.DEFAULT_MODEL
        )
      });

      return response.data;
    } catch (error) {
      const responseTime = Date.now() - startTime;
      console.error('❌ OpenRouter API Error:', {
        error: error.message,
        responseTime,
        status: error.response?.status
      });
      throw error;
    }
  }

  calculateCost(inputTokens, outputTokens, model) {
    const modelConfig = OPENROUTER_CONFIG.MODELS[model];
    if (!modelConfig) return { total: 0 };
    
    const inputCost = (inputTokens / 1000000) * modelConfig.input;
    const outputCost = (outputTokens / 1000000) * modelConfig.output;
    
    return {
      input: inputCost,
      output: outputCost,
      total: inputCost + outputCost
    };
  }

  // Méthode pour analyser le code du SmartPot
  async analyzeSmartPot(code) {
    const messages = [
      {
        role: 'system',
        content: `Tu es un expert IoT spécialisé dans l'analyse de projets de smart flower pot. 
        Analyse ce code three.js et donne des recommandations d'optimisation en termes de performance et de coûts.`
      },
      {
        role: 'user',
        content: `Voici le code de mon visualisation 3D SmartPot:\n\n${code}`
      }
    ];

    return this.chatCompletion(messages, {
      model: 'anthropic/claude-3-haiku',
      max_tokens: 500
    });
  }
}

export const openRouterService = new OpenRouterService();