# OpenRouter Monitor for opencode

## 🎯 Installation & Configuration

### 1. Setup rapide
```bash
./setup-monitor.sh
```

### 2. Configuration API
```bash
# Éditer .env et ajouter votre vraie clé
nano .env
# Mettre: OPENROUTER_API_KEY=sk-or-v1-votre-clé-ici
```

### 3. Démarrer le monitoring

**Option A - Monitoring seul:**
```bash
npm run monitor:opencode
```

**Option B - Dev + Monitoring simultané:**
```bash
npm run dev:monitored
```

## 📊 Dashboard en temps réel

Le monitor affiche dans le terminal:
- 💰 **Coût total** de la session
- 📊 **Nombre de requêtes** 
- 🔢 **Tokens consommés**
- ⏱️ **Durée** de la session
- 💸 **Coût moyen** par requête
- ❌ **Taux d'erreur**
- 📈 **Usage par modèle**

## 🎮 Contrôles dans le terminal

| Commande | Action |
|----------|--------|
| `r` + Enter | Réinitialiser la session |
| `q` + Enter | Quitter le monitor |
| `Ctrl+C` | Forcer l'arrêt |

## 🔧 Fonctionnalités

### ✅ Monitoring automatique
- Intercepte tous les appels OpenRouter
- Calcule les coûts en temps réel
- Sauvegarde les stats entre les sessions

### ✅ Calcul de coûts précis
- Support de tous les modèles OpenRouter
- Tarification input/output séparée
- Conversion tokens ↔ $

### ✅ Alerts intelligentes
- Seuils de coût configurables
- Détection de pics d'erreurs
- Notifications en temps réel

### ✅ Persistence
- Stats sauvegardées dans `/tmp/openrouter_stats.json`
- Reprise automatique après crash
- Historique cumulatif

## 📈 Exemple d'affichage

```
🤖 OPENROUTER MONITOR - 15:30:45
╭─────────────────────────────────────────────────────────────╮
│ SESSION STATS                                               │
├─────────────────────────────────────────────────────────────┤
│ 💰 Total Cost:      $0.0234               │
│ 📊 Requests:         12               │
│ 🔢 Total Tokens:     8,432               │
│ ⏱️  Duration:         15min               │
│ 💸 Avg Cost/Req:     $0.0019               │
│ ❌ Errors:            0               │
├─────────────────────────────────────────────────────────────┤
│ MODEL USAGE                                               │
│ Claude 3 Haiku:  8 reqs, $0.015 │
│ GPT-4 Turbo:     4 reqs, $0.008 │
├─────────────────────────────────────────────────────────────┤
│ CONTROLS                                                  │
│ [r] Reset Session  [q] Quit  [Ctrl+C] Force Quit          │
╰─────────────────────────────────────────────────────────────╯
```

## ⚡ Intégration opencode

### Import automatique
```javascript
import './opencode-hook.js'; // Au début de votre session
```

### Usage manuel
```javascript
import { globalMonitor } from './opencode-hook.js';

// Voir les stats actuelles
console.log(globalMonitor.sessionStats);

// Réinitialiser manuellement
globalMonitor.resetSession();
```

## 🔧 Configuration avancée

### Variables d'environnement
```bash
OPENROUTER_API_KEY=sk-or-v1-xxx          # Votre clé API
OPENROUTER_SESSION_COST_LIMIT=5.00        # Limite de coût par session
OPENROUTER_ALERT_THRESHOLD_ERRORS=10       # % erreurs max avant alerte
```

### Personnalisation des tarifs
Éditez `openrouter-monitor.js` → `this.config.models`

## 🚀 Tips & Tricks

### 💡 Optimisation des coûts
1. Utilisez Claude 3 Haiku pour les requêtes simples
2. Limitez `max_tokens` dans vos appels
3. Cachez les réponses récurrentes

### 📊 Monitoring en production
```bash
# Lancer en arrière-plan
nohup npm run monitor:opencode > openrouter.log 2>&1 &

# Voir les logs
tail -f openrouter.log
```

### 🔄 Backup des stats
```bash
# Sauvegarder l'historique
cp /tmp/openrouter_stats.json ./openrouter-backup-$(date +%Y%m%d).json
```

## 🆘 Support

### Problèmes courants:
- **Clé API non trouvée**: Vérifiez votre `.env`
- **Monitoring ne démarre pas**: `chmod +x openrouter-monitor.js`
- **Stats incorrectes**: Vérifiez les headers de réponse OpenRouter

### Debug:
```bash
# Mode debug détaillé
DEBUG=openrouter npm run monitor:opencode
```

---

🎉 **Vous êtes prêt à surveiller votre consommation OpenRouter en temps réel dans opencode!**