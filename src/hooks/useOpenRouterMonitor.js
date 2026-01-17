import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { OPENROUTER_CONFIG, calculateCost } from '../openrouter-config';

export const useOpenRouterMonitor = () => {
  const [realTimeStats, setRealTimeStats] = useState({
    totalRequests: 0,
    totalTokens: { input: 0, output: 0 },
    totalCost: 0,
    currentSession: {
      requests: 0,
      tokens: { input: 0, output: 0 },
      cost: 0,
      startTime: new Date()
    },
    modelUsage: {},
    errorRate: 0,
    avgResponseTime: 0
  });

  const [isMonitoring, setIsMonitoring] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const sessionRequests = useRef([]);
  const statsRef = useRef(realTimeStats);

  // Mettre à jour les stats
  const updateStats = (newRequest) => {
    const stats = { ...statsRef.current };
    const cost = calculateCost(
      newRequest.inputTokens || 0,
      newRequest.outputTokens || 0,
      newRequest.model || OPENROUTER_CONFIG.DEFAULT_MODEL
    );

    // Mettre à jour les compteurs
    stats.totalRequests++;
    stats.totalTokens.input += newRequest.inputTokens || 0;
    stats.totalTokens.output += newRequest.outputTokens || 0;
    stats.totalCost += cost.total;

    // Session courante
    stats.currentSession.requests++;
    stats.currentSession.tokens.input += newRequest.inputTokens || 0;
    stats.currentSession.tokens.output += newRequest.outputTokens || 0;
    stats.currentSession.cost += cost.total;

    // Usage par modèle
    const modelName = cost.model || newRequest.model;
    if (!stats.modelUsage[modelName]) {
      stats.modelUsage[modelName] = { requests: 0, cost: 0, tokens: 0 };
    }
    stats.modelUsage[modelName].requests++;
    stats.modelUsage[modelName].cost += cost.total;
    stats.modelUsage[modelName].tokens += (newRequest.inputTokens || 0) + (newRequest.outputTokens || 0);

    // Calculer le taux d'erreur
    const recentRequests = sessionRequests.current.slice(-50);
    const errors = recentRequests.filter(r => r.error).length;
    stats.errorRate = recentRequests.length > 0 ? (errors / recentRequests.length) * 100 : 0;

    // Temps de réponse moyen
    const validResponseTimes = recentRequests
      .filter(r => r.responseTime)
      .map(r => r.responseTime);
    stats.avgResponseTime = validResponseTimes.length > 0 
      ? validResponseTimes.reduce((a, b) => a + b, 0) / validResponseTimes.length 
      : 0;

    sessionRequests.current.push(newRequest);
    statsRef.current = stats;
    setRealTimeStats(stats);

    // Vérifier les alertes
    checkAlerts(stats, cost, newRequest);
  };

  // Vérifier les seuils d'alerte
  const checkAlerts = (stats, cost, request) => {
    const newAlerts = [];

    // Alerte de coût
    if (stats.currentSession.cost > 1.0) { // 1$
      newAlerts.push({
        type: 'cost',
        message: `⚠️ Session cost: $${stats.currentSession.cost.toFixed(3)}`,
        severity: 'warning'
      });
    }

    // Alerte de taux d'erreur
    if (stats.errorRate > 10) {
      newAlerts.push({
        type: 'error_rate',
        message: `🚨 Error rate: ${stats.errorRate.toFixed(1)}%`,
        severity: 'error'
      });
    }

    // Alerte de requête échouée
    if (request.error) {
      newAlerts.push({
        type: 'request_error',
        message: `❌ Request failed: ${request.error}`,
        severity: 'error'
      });
    }

    if (newAlerts.length > 0) {
      setAlerts(prev => [...newAlerts.slice(-5), ...prev].slice(0, 10));
    }
  };

  // Intercepteur pour surveiller les appels API
  const setupInterceptor = () => {
    // Intercepteur de requête
    const requestInterceptor = axios.interceptors.request.use(
      (config) => {
        if (config.url?.includes('openrouter.ai')) {
          config.metadata = { startTime: Date.now() };
          console.log('🚀 OpenRouter Request:', config.method?.toUpperCase(), config.url);
        }
        return config;
      },
      (error) => {
        console.error('❌ Request Error:', error);
        return Promise.reject(error);
      }
    );

    // Intercepteur de réponse
    const responseInterceptor = axios.interceptors.response.use(
      (response) => {
        if (response.config.url?.includes('openrouter.ai')) {
          const endTime = Date.now();
          const responseTime = endTime - response.config.metadata.startTime;
          
          console.log(`✅ OpenRouter Response: ${responseTime}ms`);

          // Extraire les tokens depuis l'en-tête ou la réponse
          const inputTokens = parseInt(response.headers['x-prompt-tokens']) || 0;
          const outputTokens = parseInt(response.headers['x-completion-tokens']) || 0;
          
          updateStats({
            timestamp: new Date(),
            url: response.config.url,
            method: response.config.method,
            responseTime,
            inputTokens,
            outputTokens,
            model: response.config.headers?.['HTTP-Referer'] || OPENROUTER_CONFIG.DEFAULT_MODEL,
            status: response.status,
            error: null
          });
        }
        return response;
      },
      (error) => {
        if (error.config?.url?.includes('openrouter.ai')) {
          const endTime = Date.now();
          const responseTime = endTime - error.config.metadata?.startTime || 0;
          
          updateStats({
            timestamp: new Date(),
            url: error.config.url,
            method: error.config.method,
            responseTime,
            inputTokens: 0,
            outputTokens: 0,
            model: error.config.headers?.['HTTP-Referer'] || OPENROUTER_CONFIG.DEFAULT_MODEL,
            status: error.response?.status || 0,
            error: error.message
          });
        }
        return Promise.reject(error);
      }
    );

    return { requestInterceptor, responseInterceptor };
  };

  // Démarrer/arrêter la surveillance
  const toggleMonitoring = () => {
    setIsMonitoring(prev => !prev);
  };

  // Réinitialiser les stats de session
  const resetSession = () => {
    sessionRequests.current = [];
    setRealTimeStats(prev => ({
      ...prev,
      currentSession: {
        requests: 0,
        tokens: { input: 0, output: 0 },
        cost: 0,
        startTime: new Date()
      }
    }));
    setAlerts([]);
  };

  // Effet pour configurer les intercepteurs
  useEffect(() => {
    let interceptors;
    
    if (isMonitoring) {
      interceptors = setupInterceptor();
      console.log('🔍 OpenRouter monitoring started');
    }

    return () => {
      if (interceptors) {
        axios.interceptors.request.eject(interceptors.requestInterceptor);
        axios.interceptors.response.eject(interceptors.responseInterceptor);
        console.log('⏹️ OpenRouter monitoring stopped');
      }
    };
  }, [isMonitoring]);

  // Effet pour l'update en temps réel
  useEffect(() => {
    if (!isMonitoring) return;

    const interval = setInterval(() => {
      setRealTimeStats(prev => ({ ...statsRef.current }));
    }, 1000); // Update chaque seconde

    return () => clearInterval(interval);
  }, [isMonitoring]);

  return {
    stats: realTimeStats,
    isMonitoring,
    alerts,
    toggleMonitoring,
    resetSession
  };
};