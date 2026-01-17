// Hook pour intercepter les appels OpenRouter dans opencode
// À importer au début de votre session opencode

import { OpenRouterMonitor } from './openrouter-monitor.js';

// Créer l'instance globale
const globalMonitor = new OpenRouterMonitor();

// Intercepter les appels fetch globaux
const originalFetch = global.fetch;
global.fetch = async (...args) => {
  const [url, options] = args;
  
  if (url?.includes('openrouter.ai')) {
    const startTime = Date.now();
    
    try {
      const response = await originalFetch(...args);
      const endTime = Date.now();
      
      // Extraire les données d'usage
      const usageData = await globalMonitor.extractUsageFromResponse(response.clone());
      
      globalMonitor.updateStats({
        url,
        method: options?.method || 'GET',
        responseTime: endTime - startTime,
        model: options?.headers?.['HTTP-Referer'] || 'unknown',
        ...usageData
      });
      
      return response;
    } catch (error) {
      const endTime = Date.now();
      
      globalMonitor.updateStats({
        url,
        method: options?.method || 'GET',
        responseTime: endTime - startTime,
        error: error.message,
        model: options?.headers?.['HTTP-Referer'] || 'unknown'
      });
      
      throw error;
    }
  }
  
  return originalFetch(...args);
};

// Export pour utilisation
export { globalMonitor };