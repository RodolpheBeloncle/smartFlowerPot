#!/usr/bin/env node

// OpenRouter Cost Monitor for opencode
// Affiche la consommation en temps réel dans le terminal

import { createInterface } from 'readline';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';

class OpenRouterMonitor {
  constructor() {
    this.sessionStats = {
      requests: 0,
      totalTokens: 0,
      totalCost: 0,
      startTime: Date.now(),
      modelUsage: {},
      errors: 0
    };
    
    this.config = {
      apiKey: process.env.OPENROUTER_API_KEY,
      models: {
        'anthropic/claude-3-haiku': { input: 0.25, output: 1.25, name: 'Claude 3 Haiku' },
        'anthropic/claude-3-sonnet': { input: 3.0, output: 15.0, name: 'Claude 3 Sonnet' },
        'anthropic/claude-3-opus': { input: 15.0, output: 75.0, name: 'Claude 3 Opus' },
        'openai/gpt-4-turbo': { input: 10.0, output: 30.0, name: 'GPT-4 Turbo' },
        'openai/gpt-3.5-turbo': { input: 0.5, output: 1.5, name: 'GPT-3.5 Turbo' }
      }
    };

    this.logFile = path.join(os.tmpdir(), 'openrouter_stats.json');
    this.loadStats();
  }

  loadStats() {
    try {
      const data = fs.readFileSync(this.logFile, 'utf8');
      const saved = JSON.parse(data);
      this.sessionStats = { ...this.sessionStats, ...saved };
    } catch (err) {
      // Premier démarrage
      this.saveStats();
    }
  }

  saveStats() {
    fs.writeFileSync(this.logFile, JSON.stringify(this.sessionStats, null, 2));
  }

  calculateCost(inputTokens, outputTokens, model) {
    const modelConfig = this.config.models[model];
    if (!modelConfig) return 0;
    
    const inputCost = (inputTokens / 1000000) * modelConfig.input;
    const outputCost = (outputTokens / 1000000) * modelConfig.output;
    return inputCost + outputCost;
  }

  updateStats(requestData) {
    this.sessionStats.requests++;
    this.sessionStats.totalTokens += (requestData.inputTokens || 0) + (requestData.outputTokens || 0);
    
    const cost = this.calculateCost(
      requestData.inputTokens || 0,
      requestData.outputTokens || 0,
      requestData.model
    );
    this.sessionStats.totalCost += cost;

    if (requestData.error) this.sessionStats.errors++;

    // Usage par modèle
    const modelName = this.config.models[requestData.model]?.name || requestData.model;
    if (!this.sessionStats.modelUsage[modelName]) {
      this.sessionStats.modelUsage[modelName] = { requests: 0, cost: 0 };
    }
    this.sessionStats.modelUsage[modelName].requests++;
    this.sessionStats.modelUsage[modelName].cost += cost;

    this.saveStats();
    this.displayUpdate();
  }

  displayUpdate() {
    // Clear screen and show dashboard
    console.clear();
    
    const duration = Math.floor((Date.now() - this.sessionStats.startTime) / 1000 / 60);
    const avgCostPerRequest = this.sessionStats.requests > 0 
      ? this.sessionStats.totalCost / this.sessionStats.requests 
      : 0;

    console.log(`
🤖 OPENROUTER MONITOR - ${new Date().toLocaleTimeString()}
╭─────────────────────────────────────────────────────────────╮
│ SESSION STATS                                               │
├─────────────────────────────────────────────────────────────┤
│ 💰 Total Cost:      $${this.sessionStats.totalCost.toFixed(4).padStart(8)}               │
│ 📊 Requests:         ${this.sessionStats.requests.toString().padStart(8)}               │
│ 🔢 Total Tokens:     ${this.sessionStats.totalTokens.toLocaleString().padStart(8)}               │
│ ⏱️  Duration:         ${duration}min${''.padStart(8 - duration.toString().length)}               │
│ 💸 Avg Cost/Req:     $${avgCostPerRequest.toFixed(4).padStart(8)}               │
│ ❌ Errors:            ${this.sessionStats.errors.toString().padStart(8)}               │
├─────────────────────────────────────────────────────────────┤
│ MODEL USAGE                                               │
${Object.entries(this.sessionStats.modelUsage)
  .map(([model, data]) => 
    `│ ${model.substring(0, 16).padEnd(16)}: ${data.requests} reqs, $${data.cost.toFixed(3).padStart(6)} │`
  ).join('')}
├─────────────────────────────────────────────────────────────┤
│ CONTROLS                                                  │
│ [r] Reset Session  [q] Quit  [Ctrl+C] Force Quit          │
╰─────────────────────────────────────────────────────────────╯
    `);
  }

  startMonitoring() {
    console.log('🔍 OpenRouter Monitor started...');
    console.log('Monitoring opencode API calls...\n');

    // Interface pour les commandes
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout
    });

    rl.on('line', (input) => {
      switch (input.trim()) {
        case 'r':
          this.resetSession();
          break;
        case 'q':
          console.log('\n👋 OpenRouter Monitor stopped');
          process.exit(0);
          break;
      }
    });

    // Intercepter les appels sortants (simulation)
    this.interceptAPICalls();
    
    // Update dashboard every 2 seconds
    this.displayInterval = setInterval(() => this.displayUpdate(), 2000);
  }

  interceptAPICalls() {
    // Hook sur fetch si disponible
    const originalFetch = global.fetch;
    global.fetch = async (...args) => {
      const [url, options] = args;
      
      if (url.includes('openrouter.ai')) {
        const startTime = Date.now();
        
        try {
          const response = await originalFetch(...args);
          const endTime = Date.now();
          
          // Essayer d'extraire les tokens depuis les headers ou body
          const usageData = await this.extractUsageFromResponse(response);
          
          this.updateStats({
            url,
            method: options?.method || 'GET',
            responseTime: endTime - startTime,
            model: options?.headers?.['HTTP-Referer'] || 'unknown',
            ...usageData
          });
          
          return response;
        } catch (error) {
          this.updateStats({
            url,
            method: options?.method || 'GET',
            error: error.message,
            model: options?.headers?.['HTTP-Referer'] || 'unknown'
          });
          throw error;
        }
      }
      
      return originalFetch(...args);
    };
  }

  async extractUsageFromResponse(response) {
    try {
      const clone = response.clone();
      const data = await clone.json();
      
      return {
        inputTokens: data.usage?.prompt_tokens || 0,
        outputTokens: data.usage?.completion_tokens || 0,
        model: data.model
      };
    } catch (err) {
      return {
        inputTokens: 0,
        outputTokens: 0,
        model: 'unknown'
      };
    }
  }

  resetSession() {
    this.sessionStats = {
      requests: 0,
      totalTokens: 0,
      totalCost: 0,
      startTime: Date.now(),
      modelUsage: {},
      errors: 0
    };
    this.saveStats();
    this.displayUpdate();
    console.log('🔄 Session reset!');
  }

  stop() {
    if (this.displayInterval) {
      clearInterval(this.displayInterval);
    }
    this.saveStats();
  }
}

// Export pour utilisation
export { OpenRouterMonitor };

// Si exécuté directement
if (import.meta.url === `file://${process.argv[1]}`) {
  const monitor = new OpenRouterMonitor();
  
  process.on('SIGINT', () => {
    monitor.stop();
    console.log('\n👋 OpenRouter Monitor stopped');
    process.exit(0);
  });
  
  monitor.startMonitoring();
}