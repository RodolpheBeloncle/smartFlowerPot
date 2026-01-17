# 🎯 Opencode OpenRouter Monitor - TERMINAL NATIF

## ✅ **Installation terminée avec succès !**

Le monitor est maintenant installé et prêt à tracker la consommation OpenRouter **directement dans votre terminal opencode natif**.

## 🚀 **Démarrage immédiat**

### Option 1 - Monitor interactif :
```bash
npm run opencode:monitor
```

### Option 2 - Arrière-plan :
```bash
# Ajouter à votre ~/.bashrc ou ~/.zshrc :
source ~/.opencode-monitor/opencode-hook.sh

# Puis utiliser :
opencode_monitor start    # Démarrer monitoring
opencode_monitor status    # Voir les stats
opencode_monitor stop     # Arrêter monitoring
```

## 📊 **Tableau de bord temps réel**

Le monitor affiche dans votre terminal :

```
🤖 OPENCODE OPENROUTER MONITOR - 15:47:06
╭─────────────────────────────────────────────────────────────╮
│ 📊 SESSION STATS                                         │
├─────────────────────────────────────────────────────────────┤
│ 💰 Total Cost:      $ 0.0000               │
│ 📊 Requests:               0               │
│ 🔢 Input Tokens:           0               │
│ 🔤 Output Tokens:          0               │
│ 📈 Total Tokens:           0               │
│ ⏱️  Duration:        0min                      │
│ 💸 Avg Cost/Req:    $ 0.0000               │
│ ❌ Errors:                  0               │
├─────────────────────────────────────────────────────────────┤
│ 🎯 MODEL USAGE                                           │
│ Claude 3 Haiku:  5 reqs, $0.015 │
│ GPT-4 Turbo:     2 reqs, $0.008 │
├─────────────────────────────────────────────────────────────┤
│ 🎮 CONTROLS                                              │
│ [r] Reset Session  [d] Details  [q] Quit           │
│ [s] Save Stats    [h] Help      [c] Clear      │
╰─────────────────────────────────────────────────────────────╯
```

## 🎮 **Commandes du terminal**

| Commande | Action |
|----------|--------|
| `r` | Réinitialiser la session |
| `d` | Voir statistiques détaillées |
| `s` | Exporter stats en JSON |
| `h` | Afficher l'aide |
| `c` | Effacer toutes les stats |
| `q` | Quitter le monitor |

## 🔧 **Fonctionnalités avancées**

### ✅ **Interception automatique**
- Hook sur `globalThis.fetch()` 
- Capture tous les appels OpenRouter
- Support de tous les modèles OpenRouter
- Calcul des coûts en temps réel

### ✅ **Persistance des données**
- Stats sauvegardées entre sessions
- Fichier : `/tmp/opencode_openrouter_stats.json`
- Reprise automatique après crash

### ✅ **Monitoring intelligent**
- Détecte automatiquement les tokens utilisés
- Calcule les coûts par modèle
- Temps de réponse moyen
- Taux d'erreur

## 🧪 **Test du système**

```bash
# Script de test disponible
./test-opencode-monitor.sh

# Test avec vraie clé API
export OPENROUTER_API_KEY=sk-or-v1-votre-clé-ici
./test-opencode-monitor.sh
```

## 📂 **Fichiers installés**

- `~/.opencode-monitor/opencode-monitor.js` - Monitor principal
- `~/.opencode-monitor/opencode-hook.sh` - Intégration shell
- `~/.opencode-monitor/start-monitor.sh` - Launcher rapide

## 🎯 **Usage immédiat**

1. **Démarrer le monitor** :
   ```bash
   npm run opencode:monitor
   ```

2. **Utiliser opencode normalement** - tous les appels OpenRouter seront automatiquement trackés !

3. **Voir la consommation** en temps réel dans votre terminal natif !

Le monitor est **actif et prêt** à tracker toute consommation opencode OpenRouter directement dans votre terminal ! 🚀