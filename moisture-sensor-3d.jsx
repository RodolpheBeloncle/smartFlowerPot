import React, { useRef, useState, useMemo } from 'react';
import * as THREE from 'three';

// Simple 3D scene without OrbitControls (not available in this env)
const MoistureSensorVisualization = () => {
  const [rotation, setRotation] = useState({ x: -0.3, y: -0.5 });
  const [isDragging, setIsDragging] = useState(false);
  const [lastMouse, setLastMouse] = useState({ x: 0, y: 0 });
  const [moistureLevel, setMoistureLevel] = useState(65);
  const [isDeepSleep, setIsDeepSleep] = useState(false);
  const [batteryLevel, setBatteryLevel] = useState(85);
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const rendererRef = useRef(null);
  const frameRef = useRef(null);

  // Initialize Three.js scene
  const initScene = (canvas) => {
    if (!canvas || rendererRef.current) return;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e);
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(50, canvas.clientWidth / canvas.clientHeight, 0.1, 1000);
    camera.position.set(8, 6, 10);
    camera.lookAt(0, 0, 0);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    renderer.shadowMap.enabled = true;
    rendererRef.current = renderer;

    // Lights
    const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
    scene.add(ambientLight);

    const mainLight = new THREE.DirectionalLight(0xffffff, 1);
    mainLight.position.set(5, 10, 5);
    mainLight.castShadow = true;
    scene.add(mainLight);

    const fillLight = new THREE.DirectionalLight(0x4a90d9, 0.3);
    fillLight.position.set(-5, 3, -5);
    scene.add(fillLight);

    // Ground/Table
    const tableGeo = new THREE.BoxGeometry(12, 0.3, 8);
    const tableMat = new THREE.MeshStandardMaterial({ color: 0x8b6914, roughness: 0.8 });
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.position.y = -2;
    table.receiveShadow = true;
    scene.add(table);

    // Create component groups
    const mainGroup = new THREE.Group();
    scene.add(mainGroup);

    // ===== POT WITH PLANT =====
    const potGroup = new THREE.Group();
    potGroup.position.set(-2.5, -1.5, 0);

    // Pot
    const potGeo = new THREE.CylinderGeometry(1.2, 0.9, 1.8, 16);
    const potMat = new THREE.MeshStandardMaterial({ color: 0xc4622d, roughness: 0.7 });
    const pot = new THREE.Mesh(potGeo, potMat);
    pot.castShadow = true;
    potGroup.add(pot);

    // Soil
    const soilGeo = new THREE.CylinderGeometry(1.1, 1.1, 0.3, 16);
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x3d2817, roughness: 1 });
    const soil = new THREE.Mesh(soilGeo, soilMat);
    soil.position.y = 0.7;
    potGroup.add(soil);

    // Plant stem
    const stemGeo = new THREE.CylinderGeometry(0.08, 0.1, 2, 8);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x228b22 });
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = 1.8;
    potGroup.add(stem);

    // Leaves
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.3, 0.5, 0, 1);
    leafShape.quadraticCurveTo(-0.3, 0.5, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x32cd32, side: THREE.DoubleSide });

    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.y = 2.2 + (i % 3) * 0.4;
      leaf.rotation.y = (i * Math.PI) / 3;
      leaf.rotation.x = -0.3;
      leaf.scale.set(0.8, 0.8, 0.8);
      potGroup.add(leaf);
    }

    mainGroup.add(potGroup);

    // ===== MOISTURE SENSOR IN SOIL =====
    const sensorGroup = new THREE.Group();
    sensorGroup.position.set(-2, -0.3, 0.5);
    sensorGroup.rotation.z = 0.15;

    // Sensor probe (capacitive style)
    const probeGeo = new THREE.BoxGeometry(0.15, 2, 0.5);
    const probeMat = new THREE.MeshStandardMaterial({ color: 0x1a472a });
    const probe = new THREE.Mesh(probeGeo, probeMat);
    sensorGroup.add(probe);

    // Sensor traces
    const traceGeo = new THREE.BoxGeometry(0.16, 1.5, 0.02);
    const traceMat = new THREE.MeshStandardMaterial({ color: 0xffd700 });
    const trace1 = new THREE.Mesh(traceGeo, traceMat);
    trace1.position.z = 0.26;
    trace1.position.x = -0.03;
    sensorGroup.add(trace1);
    const trace2 = new THREE.Mesh(traceGeo, traceMat);
    trace2.position.z = 0.26;
    trace2.position.x = 0.03;
    sensorGroup.add(trace2);

    // Wire from sensor
    const wirePoints = [
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0.5, 1.5, 0),
      new THREE.Vector3(1.5, 1.2, 0),
      new THREE.Vector3(2.5, 0.5, 0),
    ];
    const wireCurve = new THREE.CatmullRomCurve3(wirePoints);
    const wireGeo = new THREE.TubeGeometry(wireCurve, 20, 0.03, 8, false);
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
    const wire = new THREE.Mesh(wireGeo, wireMat);
    sensorGroup.add(wire);

    mainGroup.add(sensorGroup);

    // ===== ESP32 WITH BATTERY SHIELD =====
    const esp32Group = new THREE.Group();
    esp32Group.position.set(2, -1.2, 0);

    // Main PCB
    const pcbGeo = new THREE.BoxGeometry(2.2, 0.15, 1.1);
    const pcbMat = new THREE.MeshStandardMaterial({ color: 0x1a472a });
    const pcb = new THREE.Mesh(pcbGeo, pcbMat);
    esp32Group.add(pcb);

    // ESP32 chip
    const chipGeo = new THREE.BoxGeometry(1, 0.1, 0.6);
    const chipMat = new THREE.MeshStandardMaterial({ color: 0x2c2c2c });
    const chip = new THREE.Mesh(chipGeo, chipMat);
    chip.position.set(-0.3, 0.12, 0);
    esp32Group.add(chip);

    // Antenna
    const antennaGeo = new THREE.BoxGeometry(0.6, 0.08, 0.4);
    const antennaMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0 });
    const antenna = new THREE.Mesh(antennaGeo, antennaMat);
    antenna.position.set(-0.9, 0.11, 0);
    esp32Group.add(antenna);

    // USB port
    const usbGeo = new THREE.BoxGeometry(0.35, 0.12, 0.3);
    const usbMat = new THREE.MeshStandardMaterial({ color: 0x808080 });
    const usb = new THREE.Mesh(usbGeo, usbMat);
    usb.position.set(1.05, 0.06, 0);
    esp32Group.add(usb);

    // LED indicator
    const ledGeo = new THREE.SphereGeometry(0.05, 8, 8);
    const ledMat = new THREE.MeshStandardMaterial({ 
      color: 0x00ff00, 
      emissive: 0x00ff00, 
      emissiveIntensity: 0.5 
    });
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(0.5, 0.12, 0.3);
    led.name = 'statusLed';
    esp32Group.add(led);

    // 18650 Battery holder
    const batteryHolderGeo = new THREE.BoxGeometry(2.2, 0.6, 1.1);
    const batteryHolderMat = new THREE.MeshStandardMaterial({ color: 0x2d2d2d });
    const batteryHolder = new THREE.Mesh(batteryHolderGeo, batteryHolderMat);
    batteryHolder.position.y = -0.4;
    esp32Group.add(batteryHolder);

    // 18650 Battery
    const batteryGeo = new THREE.CylinderGeometry(0.45, 0.45, 1.8, 16);
    const batteryMat = new THREE.MeshStandardMaterial({ color: 0x2196f3 });
    const battery = new THREE.Mesh(batteryGeo, batteryMat);
    battery.rotation.z = Math.PI / 2;
    battery.position.y = -0.4;
    esp32Group.add(battery);

    // Battery positive terminal
    const terminalGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.08, 16);
    const terminalMat = new THREE.MeshStandardMaterial({ color: 0xffd700 });
    const terminal = new THREE.Mesh(terminalGeo, terminalMat);
    terminal.rotation.z = Math.PI / 2;
    terminal.position.set(0.94, -0.4, 0);
    esp32Group.add(terminal);

    // Label on battery
    const labelGeo = new THREE.PlaneGeometry(1, 0.3);
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 128;
    labelCanvas.height = 32;
    const ctx = labelCanvas.getContext('2d');
    ctx.fillStyle = '#1976d2';
    ctx.fillRect(0, 0, 128, 32);
    ctx.fillStyle = 'white';
    ctx.font = 'bold 14px Arial';
    ctx.fillText('18650 3.7V', 20, 22);
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    const labelMat = new THREE.MeshBasicMaterial({ map: labelTex });
    const label = new THREE.Mesh(labelGeo, labelMat);
    label.rotation.x = -Math.PI / 2;
    label.rotation.z = Math.PI / 2;
    label.position.set(0, -0.1, 0);
    esp32Group.add(label);

    mainGroup.add(esp32Group);

    // ===== WiFi SIGNAL =====
    const wifiGroup = new THREE.Group();
    wifiGroup.position.set(2, 0.5, 0);

    for (let i = 0; i < 3; i++) {
      const ringGeo = new THREE.TorusGeometry(0.2 + i * 0.15, 0.02, 8, 32, Math.PI);
      const ringMat = new THREE.MeshStandardMaterial({ 
        color: 0x4fc3f7, 
        transparent: true, 
        opacity: 0.7 - i * 0.2 
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.z = Math.PI / 2;
      ring.position.y = i * 0.05;
      ring.name = `wifiRing${i}`;
      wifiGroup.add(ring);
    }

    mainGroup.add(wifiGroup);

    // Store references for animation
    scene.userData = { mainGroup, esp32Group, wifiGroup };

    // Animation loop
    const animate = () => {
      frameRef.current = requestAnimationFrame(animate);

      // Rotate main group based on mouse drag
      if (scene.userData.mainGroup) {
        scene.userData.mainGroup.rotation.y = rotation.y;
        scene.userData.mainGroup.rotation.x = rotation.x;
      }

      // Animate WiFi rings
      const time = Date.now() * 0.003;
      if (scene.userData.wifiGroup) {
        scene.userData.wifiGroup.children.forEach((ring, i) => {
          ring.material.opacity = 0.3 + 0.3 * Math.sin(time + i);
        });
      }

      // Update LED based on sleep state
      const led = scene.userData.esp32Group?.children.find(c => c.name === 'statusLed');
      if (led) {
        led.material.emissiveIntensity = isDeepSleep ? 0.1 : 0.5 + 0.3 * Math.sin(time * 2);
        led.material.color.setHex(isDeepSleep ? 0xff6600 : 0x00ff00);
        led.material.emissive.setHex(isDeepSleep ? 0xff6600 : 0x00ff00);
      }

      renderer.render(scene, camera);
    };
    animate();
  };

  // Handle canvas ref
  const handleCanvasRef = (canvas) => {
    canvasRef.current = canvas;
    if (canvas) {
      initScene(canvas);
    }
  };

  // Mouse handlers for rotation
  const handleMouseDown = (e) => {
    setIsDragging(true);
    setLastMouse({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    const deltaX = e.clientX - lastMouse.x;
    const deltaY = e.clientY - lastMouse.y;
    setRotation(prev => ({
      x: Math.max(-1, Math.min(1, prev.x + deltaY * 0.005)),
      y: prev.y + deltaX * 0.005
    }));
    setLastMouse({ x: e.clientX, y: e.clientY });
    
    // Update scene rotation
    if (sceneRef.current?.userData?.mainGroup) {
      sceneRef.current.userData.mainGroup.rotation.y = rotation.y + deltaX * 0.005;
      sceneRef.current.userData.mainGroup.rotation.x = rotation.x + deltaY * 0.005;
    }
  };

  const handleMouseUp = () => setIsDragging(false);

  // Get moisture color
  const getMoistureColor = (level) => {
    if (level < 30) return '#ef4444'; // Red - dry
    if (level < 50) return '#f59e0b'; // Orange - needs water
    if (level < 70) return '#22c55e'; // Green - good
    return '#3b82f6'; // Blue - wet
  };

  const getMoistureStatus = (level) => {
    if (level < 30) return '🔴 Sec - Arroser maintenant !';
    if (level < 50) return '🟠 Moyen - Bientôt à arroser';
    if (level < 70) return '🟢 Optimal - Tout va bien';
    return '🔵 Humide - Pas besoin d\'eau';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-white mb-2">
            🌱 ESP32 Plant Moisture Sensor
          </h1>
          <p className="text-slate-400">Simulation 3D Interactive - Glissez pour faire pivoter</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 3D Canvas */}
          <div className="lg:col-span-2">
            <div 
              className="bg-slate-800/50 rounded-2xl p-4 border border-slate-700"
              style={{ touchAction: 'none' }}
            >
              <canvas
                ref={handleCanvasRef}
                width={700}
                height={450}
                className="w-full rounded-xl cursor-grab active:cursor-grabbing"
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
              />
              <div className="flex justify-center gap-4 mt-3 text-sm text-slate-500">
                <span>🖱️ Glisser pour pivoter</span>
              </div>
            </div>
          </div>

          {/* Control Panel */}
          <div className="space-y-4">
            {/* Moisture Level */}
            <div className="bg-slate-800/50 rounded-xl p-5 border border-slate-700">
              <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                💧 Niveau d'Humidité
              </h2>
              <div className="relative h-4 bg-slate-700 rounded-full overflow-hidden mb-3">
                <div 
                  className="h-full transition-all duration-300 rounded-full"
                  style={{ 
                    width: `${moistureLevel}%`,
                    backgroundColor: getMoistureColor(moistureLevel)
                  }}
                />
              </div>
              <div className="flex justify-between items-center mb-4">
                <span className="text-3xl font-bold text-white">{moistureLevel}%</span>
                <span className="text-sm">{getMoistureStatus(moistureLevel)}</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={moistureLevel}
                onChange={(e) => setMoistureLevel(Number(e.target.value))}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
            </div>

            {/* Battery Status */}
            <div className="bg-slate-800/50 rounded-xl p-5 border border-slate-700">
              <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                🔋 Batterie 18650
              </h2>
              <div className="flex items-center gap-3 mb-3">
                <div className="flex-1 h-8 bg-slate-700 rounded-lg overflow-hidden relative">
                  <div 
                    className="h-full transition-all duration-300"
                    style={{ 
                      width: `${batteryLevel}%`,
                      backgroundColor: batteryLevel > 20 ? '#22c55e' : '#ef4444'
                    }}
                  />
                  <span className="absolute inset-0 flex items-center justify-center text-white font-medium">
                    {batteryLevel}%
                  </span>
                </div>
                <div className="w-2 h-4 bg-slate-600 rounded-r" />
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={batteryLevel}
                onChange={(e) => setBatteryLevel(Number(e.target.value))}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
              <p className="text-slate-400 text-sm mt-2">
                ~{Math.round(batteryLevel * 0.3)} jours d'autonomie
              </p>
            </div>

            {/* ESP32 Status */}
            <div className="bg-slate-800/50 rounded-xl p-5 border border-slate-700">
              <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                📡 État ESP32
              </h2>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Mode Deep Sleep</span>
                  <button
                    onClick={() => setIsDeepSleep(!isDeepSleep)}
                    className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                      isDeepSleep 
                        ? 'bg-orange-500/20 text-orange-400 border border-orange-500/50' 
                        : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/50'
                    }`}
                  >
                    {isDeepSleep ? '😴 Dormant' : '✨ Actif'}
                  </button>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">WiFi</span>
                  <span className="text-emerald-400">● Connecté</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">Prochaine lecture</span>
                  <span className="text-slate-300">{isDeepSleep ? '58 min' : 'Maintenant'}</span>
                </div>
              </div>
            </div>

            {/* Legend */}
            <div className="bg-slate-800/50 rounded-xl p-5 border border-slate-700">
              <h2 className="text-lg font-semibold text-white mb-3">📋 Composants</h2>
              <ul className="space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-green-600" />
                  <span className="text-slate-300">Capteur capacitif (dans la terre)</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-blue-500" />
                  <span className="text-slate-300">Batterie 18650 3.7V</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-emerald-500" />
                  <span className="text-slate-300">ESP32 DevKit</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-cyan-400" />
                  <span className="text-slate-300">Signal WiFi</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Wiring Diagram */}
        <div className="mt-6 bg-slate-800/50 rounded-xl p-6 border border-slate-700">
          <h2 className="text-xl font-semibold text-white mb-4">⚡ Schéma de Câblage</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-slate-900/50 rounded-lg p-4 font-mono text-sm">
              <pre className="text-slate-300">
{`ESP32 Pin     Moisture Sensor
─────────     ───────────────
  3V3    ──►  VCC (rouge)
  GND    ──►  GND (noir)
  GPIO34 ◄──  AOUT (jaune)

Batterie 18650
─────────────
  Via shield intégré ou TP4056`}
              </pre>
            </div>
            <div className="space-y-3">
              <div className="flex items-start gap-3 text-sm">
                <span className="text-2xl">💡</span>
                <p className="text-slate-300">
                  <strong className="text-white">Tip :</strong> Utilise un capteur 
                  <span className="text-emerald-400"> capacitif</span> (pas résistif) 
                  pour éviter la corrosion !
                </p>
              </div>
              <div className="flex items-start gap-3 text-sm">
                <span className="text-2xl">⚡</span>
                <p className="text-slate-300">
                  <strong className="text-white">Deep Sleep :</strong> ~10µA de conso, 
                  des mois d'autonomie avec une 18650 !
                </p>
              </div>
              <div className="flex items-start gap-3 text-sm">
                <span className="text-2xl">📡</span>
                <p className="text-slate-300">
                  <strong className="text-white">HTTP/MQTT :</strong> Envoie les données 
                  à ton app toutes les heures.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Shopping List */}
        <div className="mt-6 bg-gradient-to-r from-emerald-900/30 to-blue-900/30 rounded-xl p-6 border border-emerald-700/50">
          <h2 className="text-xl font-semibold text-white mb-4">🛒 Liste d'Achats Batterie</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-800/50 rounded-lg p-4">
              <div className="text-2xl mb-2">🏆</div>
              <h3 className="font-semibold text-emerald-400 mb-1">Option Recommandée</h3>
              <p className="text-white font-medium">ESP32 + Shield 18650</p>
              <p className="text-slate-400 text-sm">~12€ - Tout intégré, propre</p>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-4">
              <div className="text-2xl mb-2">💰</div>
              <h3 className="font-semibold text-blue-400 mb-1">Option Économique</h3>
              <p className="text-white font-medium">18650 + TP4056 + Support</p>
              <p className="text-slate-400 text-sm">~6€ - À câbler toi-même</p>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-4">
              <div className="text-2xl mb-2">📦</div>
              <h3 className="font-semibold text-purple-400 mb-1">Option Compacte</h3>
              <p className="text-white font-medium">LiPo 1000mAh + TP4056</p>
              <p className="text-slate-400 text-sm">~10€ - Plus petit, moins d'autonomie</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MoistureSensorVisualization;
