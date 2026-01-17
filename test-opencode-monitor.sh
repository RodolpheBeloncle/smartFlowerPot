#!/bin/bash

# Test script pour simuler des appels OpenRouter et tester le monitor

echo "🧪 Testing Opencode OpenRouter Monitor..."
echo ""

# Test avec un vrai appel OpenRouter (si clé API disponible)
if [ -n "$OPENROUTER_API_KEY" ]; then
    echo "🔑 Testing with real API key..."
    
    # Faire un appel test via curl pour simuler ce qu'opencode ferait
    curl -X POST "https://openrouter.ai/api/v1/chat/completions" \
      -H "Content-Type: application/json" \
      -H "Authorization: Bearer $OPENROUTER_API_KEY" \
      -H "HTTP-Referer: http://localhost:5173" \
      -d '{
        "model": "anthropic/claude-3-haiku",
        "messages": [
          {
            "role": "user",
            "content": "Test call from opencode monitor"
          }
        ],
        "max_tokens": 50
      }' \
      2>/dev/null | jq '.usage.total_tokens' 2>/dev/null || echo "API call failed (check API key)"
else
    echo "⚠️ No OPENROUTER_API_KEY found"
    echo "💡 Set it with: export OPENROUTER_API_KEY=sk-or-v1-your-key"
    echo ""
    echo "🔄 Monitor will track calls when opencode makes them..."
fi

echo ""
echo "📊 Check monitor stats with:"
echo "   opencode_monitor status"
echo "   npm run opencode:monitor"