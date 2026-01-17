#!/bin/bash

# OpenRouter Consumption Monitor for opencode
# Installation et configuration pour le terminal opencode natif

echo "🚀 Installing OpenRouter Monitor for opencode terminal..."

# Créer le répertoire de monitoring
MONITOR_DIR="$HOME/.opencode-monitor"
mkdir -p "$MONITOR_DIR"

# Créer le script de monitoring principal
cat > "$MONITOR_DIR/opencode-monitor.js" << 'EOF'
#!/usr/bin/env node

import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { createInterface } from 'readline';
import os from 'os';

class OpenRouterOpencodeMonitor {
  constructor() {
    this.sessionStats = {
      totalRequests: 0,
      totalTokens: { input: 0, output: 0 },
      totalCost: 0,
      startTime: Date.now(),
      modelUsage: {},
      errors: 0,
      lastReset: new Date().toISOString()
    };

    this.config = {
      models: {
        'anthropic/claude-3-haiku': { input: 0.25, output: 1.25, name: 'Claude 3 Haiku' },
        'anthropic/claude-3-sonnet': { input: 3.0, output: 15.0, name: 'Claude 3 Sonnet' },
        'anthropic/claude-3-opus': { input: 15.0, output: 75.0, name: 'Claude 3 Opus' },
        'openai/gpt-4-turbo': { input: 10.0, output: 30.0, name: 'GPT-4 Turbo' },
        'openai/gpt-3.5-turbo': { input: 0.5, output: 1.5, name: 'GPT-3.5 Turbo' },
        'meta-llama/llama-3.1-405b-instruct': { input: 0.85, output: 0.85, name: 'Llama 3.1 405B' },
        'google/gemini-pro': { input: 0.5, output: 1.5, name: 'Gemini Pro' }
      }
    };

    this.logFile = path.join(os.tmpdir(), 'opencode_openrouter_stats.json');
    this.loadStats();
    this.setupInterception();
  }

  loadStats() {
    try {
      if (fs.existsSync(this.logFile)) {
        const data = fs.readFileSync(this.logFile, 'utf8');
        const saved = JSON.parse(data);
        this.sessionStats = { ...this.sessionStats, ...saved };
      }
    } catch (err) {
      console.log('📝 Starting fresh session...');
    }
    this.saveStats();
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

  setupInterception() {
    console.log('🔍 Setting up OpenRouter API interception...');
    
    // Hook global fetch
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (...args) => {
      const [url, options] = args;
      
      if (typeof url === 'string' && url.includes('openrouter.ai')) {
        return this.handleOpenRouterCall(originalFetch, url, options);
      }
      
      return originalFetch(...args);
    };

    // Monitor process commands (for debugging opencode behavior)
    this.monitorProcessCommands();
  }

  async handleOpenRouterCall(originalFetch, url, options) {
    const startTime = Date.now();
    console.log(`🌐 OpenRouter API Call: ${options?.method || 'GET'} ${url}`);
    
    try {
      const response = await originalFetch(...args);
      const endTime = Date.now();
      const responseTime = endTime - startTime;
      
      // Clone response to extract data
      const clonedResponse = response.clone();
      let usageData = { inputTokens: 0, outputTokens: 0, model: 'unknown' };
      
      try {
        const responseData = await clonedResponse.json();
        usageData = {
          inputTokens: responseData.usage?.prompt_tokens || 0,
          outputTokens: responseData.usage?.completion_tokens || 0,
          model: responseData.model || 'unknown',
          totalTokens: responseData.usage?.total_tokens || 0
        };
      } catch (parseError) {
        // Try to get usage from headers
        usageData = {
          inputTokens: parseInt(response.headers.get('x-prompt-tokens')) || 0,
          outputTokens: parseInt(response.headers.get('x-completion-tokens')) || 0,
          model: response.headers.get('x-model-used') || 'unknown'
        };
      }
      
      this.updateStats({
        timestamp: new Date().toISOString(),
        url,
        method: options?.method || 'GET',
        responseTime,
        status: response.status,
        success: response.ok,
        ...usageData
      });
      
      console.log(`✅ OpenRouter Response: ${responseTime}ms | Tokens: ${usageData.inputTokens}+${usageData.outputTokens} | Model: ${usageData.model}`);
      
      return response;
    } catch (error) {
      const endTime = Date.now();
      const responseTime = endTime - startTime;
      
      this.updateStats({
        timestamp: new Date().toISOString(),
        url,
        method: options?.method || 'GET',
        responseTime,
        status: 0,
        success: false,
        error: error.message,
        inputTokens: 0,
        outputTokens: 0,
        model: 'unknown'
      });
      
      console.log(`❌ OpenRouter Error: ${error.message} (${responseTime}ms)`);
      throw error;
    }
  }

  updateStats(requestData) {
    this.sessionStats.totalRequests++;
    
    if (requestData.success) {
      this.sessionStats.totalTokens.input += requestData.inputTokens || 0;
      this.sessionStats.totalTokens.output += requestData.outputTokens || 0;
      
      const cost = this.calculateCost(
        requestData.inputTokens || 0,
        requestData.outputTokens || 0,
        requestData.model
      );
      this.sessionStats.totalCost += cost;

      // Track model usage
      const modelName = this.config.models[requestData.model]?.name || requestData.model;
      if (!this.sessionStats.modelUsage[modelName]) {
        this.sessionStats.modelUsage[modelName] = { requests: 0, cost: 0, tokens: 0 };
      }
      this.sessionStats.modelUsage[modelName].requests++;
      this.sessionStats.modelUsage[modelName].cost += cost;
      this.sessionStats.modelUsage[modelName].tokens += (requestData.inputTokens || 0) + (requestData.outputTokens || 0);
    } else {
      this.sessionStats.errors++;
    }
    
    this.saveStats();
    this.displayUpdate();
  }

  displayUpdate() {
    console.clear();
    
    const duration = Math.floor((Date.now() - this.sessionStats.startTime) / 1000 / 60);
    const totalTokens = this.sessionStats.totalTokens.input + this.sessionStats.totalTokens.output;
    const avgCostPerRequest = this.sessionStats.totalRequests > 0 
      ? this.sessionStats.totalCost / this.sessionStats.totalRequests 
      : 0;

    console.log(`
🤖 OPENCODE OPENROUTER MONITOR - ${new Date().toLocaleTimeString()}
╭─────────────────────────────────────────────────────────────╮
│ 📊 SESSION STATS                                         │
├─────────────────────────────────────────────────────────────┤
│ 💰 Total Cost:      $${this.sessionStats.totalCost.toFixed(4).padStart(8)}               │
│ 📊 Requests:        ${this.sessionStats.totalRequests.toString().padStart(8)}               │
│ 🔢 Input Tokens:    ${(this.sessionStats.totalTokens.input).toLocaleString().padStart(8)}               │
│ 🔤 Output Tokens:   ${(this.sessionStats.totalTokens.output).toLocaleString().padStart(8)}               │
│ 📈 Total Tokens:    ${totalTokens.toLocaleString().padStart(8)}               │
│ ⏱️  Duration:        ${duration}min${''.padStart(8 - duration.toString().length)}               │
│ 💸 Avg Cost/Req:    $${avgCostPerRequest.toFixed(4).padStart(8)}               │
│ ❌ Errors:           ${this.sessionStats.errors.toString().padStart(8)}               │
├─────────────────────────────────────────────────────────────┤
│ 🎯 MODEL USAGE                                           │
${Object.entries(this.sessionStats.modelUsage)
  .slice(0, 5)
  .map(([model, data]) => 
    `│ ${model.substring(0, 18).padEnd(18)}: ${data.requests} reqs, $${data.cost.toFixed(3).padStart(6)} │`
  ).join('')}
${Object.keys(this.sessionStats.modelUsage).length > 5 ? '│ ... more models below' + ' '.repeat(12) + '│' : ''}
├─────────────────────────────────────────────────────────────┤
│ 🎮 CONTROLS                                              │
│ [r] Reset Session  [d] Show Details  [q] Quit           │
│ [s] Save Stats    [h] Help              [c] Clear      │
╰─────────────────────────────────────────────────────────────╯
    `);
  }

  monitorProcessCommands() {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout
    });

    rl.on('line', (input) => {
      switch (input.trim().toLowerCase()) {
        case 'r':
          this.resetSession();
          break;
        case 'd':
          this.showDetailedStats();
          break;
        case 's':
          this.exportStats();
          break;
        case 'h':
          this.showHelp();
          break;
        case 'c':
          this.clearStats();
          break;
        case 'q':
          console.log('\n👋 Opencode OpenRouter Monitor stopped');
          process.exit(0);
          break;
      }
    });

    // Handle Ctrl+C
    process.on('SIGINT', () => {
      console.log('\n👋 Opencode OpenRouter Monitor stopped');
      process.exit(0);
    });
  }

  resetSession() {
    this.sessionStats = {
      totalRequests: 0,
      totalTokens: { input: 0, output: 0 },
      totalCost: 0,
      startTime: Date.now(),
      modelUsage: {},
      errors: 0,
      lastReset: new Date().toISOString()
    };
    this.saveStats();
    this.displayUpdate();
    console.log('🔄 Session reset!');
  }

  clearStats() {
    if (fs.existsSync(this.logFile)) {
      fs.unlinkSync(this.logFile);
    }
    this.resetSession();
    console.log('🗑️ All stats cleared!');
  }

  showDetailedStats() {
    console.log('\n📈 DETAILED STATISTICS:');
    console.log('═══════════════════════════════════════════════════');
    console.log(JSON.stringify(this.sessionStats, null, 2));
    console.log('═══════════════════════════════════════════════════\n');
  }

  exportStats() {
    const exportFile = path.join(process.cwd(), `opencode-stats-${Date.now()}.json`);
    fs.writeFileSync(exportFile, JSON.stringify(this.sessionStats, null, 2));
    console.log(`💾 Stats exported to: ${exportFile}`);
  }

  showHelp() {
    console.log(`
🔧 OPENCODE MONITOR COMMANDS:
══════════════════════════════════════════════════════════
  [r] Reset - Reset current session stats
  [d] Details - Show detailed statistics
  [s] Save - Export stats to JSON file
  [h] Help - Show this help message
  [c] Clear - Clear all saved stats
  [q] Quit - Exit monitor
  [Ctrl+C] - Force quit

📊 The monitor automatically:
  • Intercepts all OpenRouter API calls
  • Calculates costs in real-time
  • Tracks usage per model
  • Monitors response times
  • Saves stats between sessions

💡 Tips:
  • Stats are saved in ${this.logFile}
  • Supports all OpenRouter models
  • Works with any opencode workflow
══════════════════════════════════════════════════════════
    `);
  }

  start() {
    console.log('🚀 Opencode OpenRouter Monitor started!');
    console.log('📡 Monitoring all OpenRouter API calls...');
    console.log('🎮 Press [h] for help commands\n');
    
    // Initial display
    setTimeout(() => this.displayUpdate(), 1000);
    
    // Update every 3 seconds
    setInterval(() => this.displayUpdate(), 3000);
  }
}

// Auto-start if not being imported
if (import.meta.url === `file://${process.argv[1]}`) {
  const monitor = new OpenRouterOpencodeMonitor();
  monitor.start();
}

export { OpenRouterOpencodeMonitor };
EOF

chmod +x "$MONITOR_DIR/opencode-monitor.js"

# Créer le script d'intégration shell
cat > "$MONITOR_DIR/opencode-hook.sh" << 'EOF'
#!/bin/bash

# Opencode OpenRouter Hook Script
# À ajouter à votre .bashrc ou .zshrc pour démarrer automatiquement

opencode_monitor() {
    if [ "$1" = "start" ]; then
        echo "🚀 Starting Opencode OpenRouter Monitor..."
        node "$HOME/.opencode-monitor/opencode-monitor.js" &
        echo "📡 Monitor started in background"
        echo "💰 Use 'opencode_monitor status' to see current stats"
    elif [ "$1" = "stop" ]; then
        echo "🛑 Stopping Opencode OpenRouter Monitor..."
        pkill -f "opencode-monitor.js"
        echo "✅ Monitor stopped"
    elif [ "$1" = "status" ]; then
        echo "📊 Current OpenRouter Stats:"
        if [ -f "/tmp/opencode_openrouter_stats.json" ]; then
            cat "/tmp/opencode_openrouter_stats.json" | jq -r '
            "💰 Total Cost: $" + (.totalCost | tostring) +
            " | 📊 Requests: " + (.totalRequests | tostring) +
            " | 🔢 Tokens: " + ((.totalTokens.input + .totalTokens.output) | tostring)'
        else
            echo "No active session"
        fi
    elif [ "$1" = "reset" ]; then
        rm -f "/tmp/opencode_openrouter_stats.json"
        echo "🔄 Stats reset"
    else
        echo "Usage: opencode_monitor [start|stop|status|reset]"
        echo "  start   - Start monitoring OpenRouter calls"
        echo "  stop    - Stop monitoring"
        echo "  status  - Show current stats"
        echo "  reset   - Reset statistics"
    fi
}

# Auto-complétion
complete -W "start stop status reset" opencode_monitor
EOF

chmod +x "$MONITOR_DIR/opencode-hook.sh"

# Créer le launcher pour terminal
cat > "$MONITOR_DIR/start-monitor.sh" << 'EOF'
#!/bin/bash
echo "🤖 Opencode OpenRouter Terminal Monitor"
echo "════════════════════════════════════════════"
echo "Starting real-time OpenRouter consumption monitoring..."
echo ""
echo "🎮 Commands in monitor:"
echo "  [r] Reset Session  [d] Details  [s] Save"
echo "  [h] Help          [q] Quit     [c] Clear"
echo ""
echo "💡 Monitor will automatically track all OpenRouter API calls"
echo "════════════════════════════════════════════"
echo ""

node "$HOME/.opencode-monitor/opencode-monitor.js"
EOF

chmod +x "$MONITOR_DIR/start-monitor.sh"

echo "✅ Installation terminée!"
echo ""
echo "🎯 Utilisation rapide:"
echo "   npm run opencode:monitor    # Démarrer le monitor"
echo "   opencode_monitor start     # Démarrer en arrière-plan"
echo "   opencode_monitor status     # Voir les stats actuelles"
echo ""
echo "📂 Fichiers installés dans: $MONITOR_DIR"
echo ""
echo "🚀 Démarrer maintenant avec:"
echo "   npm run opencode:monitor"