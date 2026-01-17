#!/bin/bash

# Setup Script pour OpenRouter Monitor dans opencode

echo "🚀 Setting up OpenRouter Monitor for opencode..."

# Créer le fichier .env si inexistant
if [ ! -f ".env" ]; then
    echo "📝 Creating .env file..."
    cat > .env << EOL
# OpenRouter API Configuration
OPENROUTER_API_KEY=sk-or-v1-your-api-key-here

# Monitoring Configuration
OPENROUTER_SESSION_COST_LIMIT=5.00
OPENROUTER_ALERT_THRESHOLD_ERRORS=10
EOL
    echo "✅ .env file created"
else
    echo "✅ .env file already exists"
fi

# Donner les permissions d'exécution au monitor
chmod +x openrouter-monitor.js

# Ajouter les alias au shell si désiré
echo "📋 Setup complete!"
echo ""
echo "🎯 Usage:"
echo "   npm run monitor:opencode    # Démarrer le monitor seul"
echo "   npm run dev:monitored       # Démarrer dev + monitor"
echo ""
echo "🔧 Commands in monitor:"
echo "   [r] Reset session stats"
echo "   [q] Quit monitor"
echo "   [Ctrl+C] Force quit"
echo ""
echo "⚠️  Don't forget to set your OPENROUTER_API_KEY in .env!"
echo ""
echo "🌟 Start monitoring now:"
echo "   npm run dev:monitored"