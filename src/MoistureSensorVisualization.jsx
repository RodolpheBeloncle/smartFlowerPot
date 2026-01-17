import React, { useRef, useState, useEffect, useCallback } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const MoistureSensorVisualization = () => {
  const [moistureLevel, setMoistureLevel] = useState(65);
  const [isDeepSleep, setIsDeepSleep] = useState(false);
  const [batteryLevel, setBatteryLevel] = useState(85);
  const [pumpActive, setPumpActive] = useState(false);
  const [waterLevel, setWaterLevel] = useState(70);
  const [loadedModels, setLoadedModels] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [loadingModel, setLoadingModel] = useState(false);
  const loadedModelsRef = useRef([]);
  const [selectedModelId, setSelectedModelId] = useState(null);
  const [cameraDistance, setCameraDistance] = useState(12);
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const rendererRef = useRef(null);
  const cameraRef = useRef(null);
  const frameRef = useRef(null);
  const rotationRef = useRef({ x: -0.2, y: 0 });
  const targetRotationRef = useRef({ x: -0.2, y: 0 });
  const positionRef = useRef({ x: 0, y: 0 });
  const targetPositionRef = useRef({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const autoRotateRef = useRef(true);
  const plantRef = useRef(null);
  const waterParticlesRef = useRef(null);
  const ledRef = useRef(null);
  const pumpRef = useRef(null);
  const waterFlowRef = useRef(null);
  const moistureRef = useRef(65);
  const sleepRef = useRef(false);
  const pumpRefState = useRef(false);
  const hoseCurveRef = useRef(null);
  const cameraDistanceRef = useRef(12);
  const raycasterRef = useRef(new THREE.Raycaster());
  const mouseRef = useRef(new THREE.Vector2());
  const selectedObjectRef = useRef(null);
  const dragPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));

  // Update refs when state changes
  useEffect(() => {
    moistureRef.current = moistureLevel;
  }, [moistureLevel]);

  useEffect(() => {
    sleepRef.current = isDeepSleep;
  }, [isDeepSleep]);

  useEffect(() => {
    pumpRefState.current = pumpActive;
  }, [pumpActive]);

  const initScene = useCallback((canvas) => {
    if (!canvas || rendererRef.current) return;

    // Handle WebGL context loss
    const handleContextLost = (event) => {
      event.preventDefault();
      console.warn('WebGL context lost. Attempting to restore...');
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };

    const handleContextRestored = () => {
      console.log('WebGL context restored. Reinitializing scene...');
      // Clear refs to allow reinitialization
      rendererRef.current = null;
      sceneRef.current = null;
      initScene(canvas);
    };

    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    // Scene - Daylight ambiance
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb); // Sky blue
    scene.fog = new THREE.Fog(0x87ceeb, 20, 50);
    sceneRef.current = scene;

    // Get canvas dimensions with fallback defaults
    const width = canvas.clientWidth || 900;
    const height = canvas.clientHeight || 550;

    // Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 4, 12);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // Advanced Renderer Configuration
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
      stencil: false,
      depth: true
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    
    // Advanced Shadow Configuration
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap; // Variance Shadow Maps for softer shadows
    renderer.shadowMap.autoUpdate = true;
    
    // Tone Mapping and Color Space
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.physicallyCorrectLights = true;
    
    // Advanced Rendering Features
    renderer.gammaFactor = 2.2;
    renderer.gammaOutput = true;
    renderer.sortObjects = true;
    renderer.setClearColor(0x87ceeb, 1.0);
    
    // Anti-aliasing enhancements
    renderer.setScissorTest(false);
    
    // Performance optimizations
    renderer.info.autoReset = false;
    
    rendererRef.current = renderer;

    // Advanced Cinematic Lighting Setup
    // HDRI Environment for realistic reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    
    // Create procedural HDRI environment
    const envScene = new THREE.Scene();
    const envLight = new THREE.HemisphereLight(0xffffff, 0x4444ff, 1);
    envScene.add(envLight);
    
    // Add gradient background to environment
    const envTexture = pmremGenerator.fromScene(envScene, 0.1).texture;
    scene.environment = envTexture;
    scene.backgroundBlurriness = 0.05;
    
    // Adaptive shadow quality based on device capability
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const shadowMapSize = isMobile ? 1024 : Math.min(2048, renderer.capabilities.maxTextureSize);

    // Main Key Light - Soft cinematic light
    const mainLight = new THREE.DirectionalLight(0xffffff, 3.5);
    mainLight.position.set(12, 15, 8);
    mainLight.target.position.set(0, 0, 0);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = shadowMapSize;
    mainLight.shadow.mapSize.height = shadowMapSize;
    mainLight.shadow.camera.near = 0.1;
    mainLight.shadow.camera.far = 100;
    mainLight.shadow.camera.left = -20;
    mainLight.shadow.camera.right = 20;
    mainLight.shadow.camera.top = 20;
    mainLight.shadow.camera.bottom = -20;
    mainLight.shadow.bias = -0.0005;
    mainLight.shadow.normalBias = 0.05;
    mainLight.shadow.radius = 4;
    scene.add(mainLight);
    scene.add(mainLight.target);

    // Soft Fill Light - Complements main light
    const fillLight = new THREE.DirectionalLight(0x87ceeb, 1.2);
    fillLight.position.set(-8, 6, -6);
    fillLight.target.position.set(0, 0, 0);
    scene.add(fillLight);
    scene.add(fillLight.target);

    // Rim Lights - Creates edge highlights
    const rimLight1 = new THREE.DirectionalLight(0xff6b6b, 0.8);
    rimLight1.position.set(0, 5, -15);
    rimLight1.target.position.set(0, 0, 0);
    scene.add(rimLight1);
    scene.add(rimLight1.target);
    
    const rimLight2 = new THREE.DirectionalLight(0x4ecdc4, 0.6);
    rimLight2.position.set(-15, 3, 0);
    rimLight2.target.position.set(0, 0, 0);
    scene.add(rimLight2);
    scene.add(rimLight2.target);

    // Top Light - Simulates overhead lighting
    const topLight = new THREE.DirectionalLight(0xf0f8ff, 0.8);
    topLight.position.set(0, 20, 0);
    topLight.target.position.set(0, 0, 0);
    scene.add(topLight);
    scene.add(topLight.target);

    // Bottom Light - Reduces harsh shadows
    const bottomLight = new THREE.DirectionalLight(0x1e3a8a, 0.3);
    bottomLight.position.set(0, -10, 0);
    bottomLight.target.position.set(0, 0, 0);
    scene.add(bottomLight);
    scene.add(bottomLight.target);

    // Ambient Light - Bright daylight base illumination
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    // Hemisphere Light - Sky/ground simulation for daylight
    const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x8b7355, 0.8);
    hemiLight.position.set(0, 10, 0);
    scene.add(hemiLight);

    // Dynamic Accent Lights for components
    const pumpAccentLight = new THREE.PointLight(0x00d4ff, 1.0, 4);
    pumpAccentLight.position.set(2.5, -2.5, -1.5);
    pumpAccentLight.decay = 2;
    scene.add(pumpAccentLight);

    const sensorAccentLight = new THREE.PointLight(0x00ff88, 0.8, 3);
    sensorAccentLight.position.set(-1.8, 0, 0.6);
    sensorAccentLight.decay = 2;
    scene.add(sensorAccentLight);

    const batteryAccentLight = new THREE.PointLight(0xffaa00, 0.6, 2.5);
    batteryAccentLight.position.set(-2.5, -2.5, 2);
    batteryAccentLight.decay = 2;
    scene.add(batteryAccentLight);

    const esp32AccentLight = new THREE.PointLight(0x00ccff, 0.7, 3);
    esp32AccentLight.position.set(2.2, -1.5, 0);
    esp32AccentLight.decay = 2;
    scene.add(esp32AccentLight);

    // Main group for rotation
    const mainGroup = new THREE.Group();
    scene.add(mainGroup);

    // ===== GROUND PLANE =====
    const groundGeo = new THREE.PlaneGeometry(30, 30);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x90a955, // Green grass color for daylight
      roughness: 0.95,
      metalness: 0.0
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -3.5;
    ground.receiveShadow = true;
    mainGroup.add(ground);

// ===== PREMIUM TERRACOTTA POT =====
    const potGroup = new THREE.Group();
    potGroup.position.set(-2.5, -1.8, 0);

    // Enhanced pot shape with more realistic curves
    const potPoints = [];
    potPoints.push(new THREE.Vector2(0.75, 0));
    potPoints.push(new THREE.Vector2(0.78, 0.05));
    potPoints.push(new THREE.Vector2(0.82, 0.15));
    potPoints.push(new THREE.Vector2(0.88, 0.35));
    potPoints.push(new THREE.Vector2(0.95, 0.7));
    potPoints.push(new THREE.Vector2(1.05, 1.0));
    potPoints.push(new THREE.Vector2(1.18, 1.4));
    potPoints.push(new THREE.Vector2(1.28, 1.8));
    potPoints.push(new THREE.Vector2(1.38, 1.85));
    potPoints.push(new THREE.Vector2(1.40, 1.95));
    potPoints.push(new THREE.Vector2(1.35, 2.0));
    potPoints.push(new THREE.Vector2(1.25, 1.95));
    potPoints.push(new THREE.Vector2(1.15, 1.85));

    const potGeo = new THREE.LatheGeometry(potPoints, 128);
    
    // Multi-layer material for realistic terracotta
    const potMat = new THREE.MeshPhysicalMaterial({
      color: 0xd2691e,
      roughness: 0.9,
      metalness: 0.0,
      clearcoat: 0.1,
      clearcoatRoughness: 0.8,
      transmission: 0.02,
      thickness: 0.1,
      ior: 1.5,
      reflectivity: 0.1,
      envMapIntensity: 0.3
    });
    
    const pot = new THREE.Mesh(potGeo, potMat);
    pot.castShadow = true;
    pot.receiveShadow = true;
    pot.userData = { type: 'pot', material: potMat };
    potGroup.add(pot);

    // Add subtle surface imperfections
    const bumpTexture = new THREE.TextureLoader().load(
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
    );
    bumpTexture.wrapS = THREE.RepeatWrapping;
    bumpTexture.wrapT = THREE.RepeatWrapping;
    bumpTexture.repeat.set(4, 8);
    
    const potBumpMat = new THREE.MeshPhysicalMaterial({
      color: 0xd2691e,
      roughness: 0.95,
      metalness: 0.0,
      normalMap: bumpTexture,
      normalScale: new THREE.Vector2(0.05, 0.05),
      envMapIntensity: 0.2
    });
    
    // Add rim details
    const rimGeo = new THREE.TorusGeometry(1.35, 0.05, 8, 128);
    const rim = new THREE.Mesh(rimGeo, potBumpMat);
    rim.position.y = 1.85;
    rim.castShadow = true;
    rim.receiveShadow = true;
    potGroup.add(rim);

// Premium soil with realistic texture
    const soilGeo = new THREE.CylinderGeometry(1.1, 1.0, 0.4, 64);
    
    // Create procedural soil texture
    const soilCanvas = document.createElement('canvas');
    soilCanvas.width = 512;
    soilCanvas.height = 256;
    const soilCtx = soilCanvas.getContext('2d');
    
    // Base soil color
    soilCtx.fillStyle = '#3d2817';
    soilCtx.fillRect(0, 0, 512, 256);
    
    // Add texture variations
    for (let i = 0; i < 1000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 256;
      const size = Math.random() * 3 + 1;
      const brightness = Math.random() * 30 + 10;
      
      soilCtx.fillStyle = `rgba(${70 + brightness}, ${40 + brightness/2}, ${23 + brightness/3}, ${Math.random() * 0.5})`;
      soilCtx.fillRect(x, y, size, size);
    }
    
    const soilTexture = new THREE.CanvasTexture(soilCanvas);
    soilTexture.wrapS = THREE.RepeatWrapping;
    soilTexture.wrapT = THREE.RepeatWrapping;
    soilTexture.repeat.set(2, 1);
    
    const soilMat = new THREE.MeshPhysicalMaterial({
      color: 0x3d2817,
      roughness: 0.95,
      metalness: 0.0,
      map: soilTexture,
      bumpScale: 0.02,
      envMapIntensity: 0.1
    });
    
    const soil = new THREE.Mesh(soilGeo, soilMat);
    soil.position.y = 1.7;
    soil.receiveShadow = true;
    soil.userData = { type: 'soil', material: soilMat };
    potGroup.add(soil);

    // Enhanced soil details using InstancedMesh for better performance
    const soilParticleCount = 30;
    const soilParticleGeo = new THREE.DodecahedronGeometry(0.07, 0);
    const soilParticleMat = new THREE.MeshPhysicalMaterial({
      color: 0x3d2817,
      roughness: 0.95,
      metalness: 0.0,
      clearcoat: 0.05,
      envMapIntensity: 0.05
    });

    const soilParticles = new THREE.InstancedMesh(soilParticleGeo, soilParticleMat, soilParticleCount);
    soilParticles.castShadow = true;
    soilParticles.receiveShadow = true;

    const tempMatrix = new THREE.Matrix4();
    const tempPosition = new THREE.Vector3();
    const tempQuaternion = new THREE.Quaternion();
    const tempScale = new THREE.Vector3();
    const tempEuler = new THREE.Euler();

    for (let i = 0; i < soilParticleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 0.95;
      const height = 1.85 + Math.random() * 0.15;
      const scale = 0.8 + Math.random() * 0.4;

      tempPosition.set(
        Math.cos(angle) * radius + (Math.random() - 0.5) * 0.1,
        height,
        Math.sin(angle) * radius + (Math.random() - 0.5) * 0.1
      );

      tempEuler.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );
      tempQuaternion.setFromEuler(tempEuler);

      tempScale.set(scale, scale, scale);

      tempMatrix.compose(tempPosition, tempQuaternion, tempScale);
      soilParticles.setMatrixAt(i, tempMatrix);

      // Vary color per instance
      const baseColor = new THREE.Color(0x3d2817);
      const variation = Math.random();
      const particleColor = variation < 0.3
        ? baseColor.clone().lerp(new THREE.Color(0x2a1a0f), variation)
        : baseColor.clone().lerp(new THREE.Color(0x4a3828), variation * 0.5);
      soilParticles.setColorAt(i, particleColor);
    }

    soilParticles.instanceMatrix.needsUpdate = true;
    if (soilParticles.instanceColor) soilParticles.instanceColor.needsUpdate = true;
    soilParticles.userData = { type: 'soil_particles' };
    potGroup.add(soilParticles);

    mainGroup.add(potGroup);

    // ===== PREMIUM REALISTIC PLANT =====
    const plantGroup = new THREE.Group();
    plantGroup.position.set(-2.5, 0, 0);
    plantRef.current = plantGroup;

    // Enhanced main stem with organic curves
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.03, 0.3, 0.01),
      new THREE.Vector3(-0.02, 0.6, 0.02),
      new THREE.Vector3(0.04, 0.9, -0.01),
      new THREE.Vector3(-0.01, 1.2, 0.01),
      new THREE.Vector3(0.02, 1.5, 0),
    ]);
    
    const stemGeo = new THREE.TubeGeometry(stemCurve, 30, 0.06, 12, false);
    const stemMat = new THREE.MeshPhysicalMaterial({
      color: 0x2d5a27,
      roughness: 0.7,
      metalness: 0.0,
      clearcoat: 0.2,
      clearcoatRoughness: 0.8,
      envMapIntensity: 0.3
    });
    
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.castShadow = true;
    stem.receiveShadow = true;
    stem.userData = { type: 'stem', material: stemMat };
    plantGroup.add(stem);

    // Add stem segments for more realistic look
    for (let i = 0.2; i < 1.5; i += 0.3) {
      const stemPos = stemCurve.getPoint(i / 1.5);
      const segmentGeo = new THREE.SphereGeometry(0.04 + Math.random() * 0.02, 8, 8);
      const segment = new THREE.Mesh(segmentGeo, stemMat);
      segment.position.copy(stemPos);
      segment.position.y += i * 1.5;
      segment.castShadow = true;
      segment.userData = { type: 'stem_segment' };
      plantGroup.add(segment);
    }

    // Enhanced premium leaves with realistic materials
    const createLeaf = (position, rotation, scale, leafIndex) => {
      // More organic leaf shape
      const leafShape = new THREE.Shape();
      const width = 0.3 + Math.random() * 0.2;
      const length = 0.8 + Math.random() * 0.4;
      
      leafShape.moveTo(0, 0);
      leafShape.bezierCurveTo(width * 0.3, length * 0.2, width * 0.6, length * 0.6, width * 0.2, length);
      leafShape.bezierCurveTo(width * 0.1, length * 1.1, -width * 0.1, length * 1.1, -width * 0.2, length);
      leafShape.bezierCurveTo(-width * 0.6, length * 0.6, -width * 0.3, length * 0.2, 0, 0);

      // Leaf geometry without vein holes (causes Three.js errors)
      const leafGeo = new THREE.ShapeGeometry(leafShape);
      leafGeo.computeVertexNormals();
      
      // Realistic leaf material with translucency
      const leafMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0x3cb043).lerp(new THREE.Color(0x2d5a27), Math.random() * 0.3),
        side: THREE.DoubleSide,
        roughness: 0.6 + Math.random() * 0.2,
        metalness: 0.0,
        transmission: 0.3,
        thickness: 0.1,
        ior: 1.4,
        clearcoat: 0.1,
        clearcoatRoughness: 0.8,
        envMapIntensity: 0.4,
        normalScale: new THREE.Vector2(0.1, 0.1)
      });
      
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.copy(position);
      leaf.rotation.set(rotation.x, rotation.y, rotation.z);
      leaf.scale.setScalar(scale);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      leaf.userData = { 
        type: 'leaf', 
        material: leafMat,
        baseRotation: { ...rotation },
        phase: Math.random() * Math.PI * 2,
        health: 0.7 + Math.random() * 0.3
      };
      
      return leaf;
    };

    // Add premium varied leaves
    const leaves = [
      { pos: new THREE.Vector3(0.12, 0.7, 0.05), rot: { x: -0.4, y: 0.2, z: 0.3 }, scale: 1.2 },
      { pos: new THREE.Vector3(-0.15, 0.9, 0.08), rot: { x: -0.5, y: 1.8, z: -0.2 }, scale: 1.0 },
      { pos: new THREE.Vector3(0.05, 1.1, -0.05), rot: { x: -0.6, y: 3.2, z: 0.1 }, scale: 1.3 },
      { pos: new THREE.Vector3(0.18, 1.3, 0.02), rot: { x: -0.3, y: 1.0, z: 0.4 }, scale: 0.9 },
      { pos: new THREE.Vector3(-0.08, 1.25, -0.06), rot: { x: -0.5, y: 2.5, z: -0.3 }, scale: 1.1 },
      { pos: new THREE.Vector3(0.03, 1.45, 0.03), rot: { x: -0.2, y: 4.0, z: 0.1 }, scale: 0.8 },
      { pos: new THREE.Vector3(-0.05, 0.85, 0.07), rot: { x: -0.4, y: 0.8, z: 0.2 }, scale: 0.7 },
      { pos: new THREE.Vector3(0.1, 1.35, -0.03), rot: { x: -0.3, y: 3.8, z: 0.2 }, scale: 1.0 },
    ];

    leaves.forEach((l, i) => {
      const leaf = createLeaf(l.pos, l.rot, l.scale, i);
      plantGroup.add(leaf);
    });

    // Add small flower buds
    for (let i = 0; i < 2; i++) {
      const budGeo = new THREE.SphereGeometry(0.08, 16, 16);
      const budMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0xff69b4).lerp(new THREE.Color(0xff1493), Math.random() * 0.3),
        roughness: 0.3,
        metalness: 0.0,
        transmission: 0.4,
        thickness: 0.2,
        ior: 1.5,
        clearcoat: 0.8,
        clearcoatRoughness: 0.2,
        envMapIntensity: 0.8
      });
      
      const bud = new THREE.Mesh(budGeo, budMat);
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.15;
      bud.position.set(
        Math.cos(angle) * radius,
        1.2 + Math.random() * 0.3,
        Math.sin(angle) * radius
      );
      bud.castShadow = true;
      bud.receiveShadow = true;
      bud.userData = { type: 'flower_bud', material: budMat };
      plantGroup.add(bud);
    }

    mainGroup.add(plantGroup);

    // ===== ENHANCED CAPACITIVE MOISTURE SENSOR =====
    const sensorGroup = new THREE.Group();
    sensorGroup.position.set(-2.5, -0.6, 0.3);
    sensorGroup.rotation.z = 0.15;
    sensorGroup.scale.setScalar(0.6); // Scale down to fit in pot

    // Main PCB board
    const pcbGeo = new THREE.BoxGeometry(0.8, 2.5, 0.15);
    const pcbMat = new THREE.MeshStandardMaterial({
      color: 0x0d4f1f,
      roughness: 0.6
    });
    const pcb = new THREE.Mesh(pcbGeo, pcbMat);
    pcb.castShadow = true;
    sensorGroup.add(pcb);

    // Capacitive sensing plates (copper areas)
    const plateGeo = new THREE.BoxGeometry(0.6, 0.8, 0.02);
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0xb87333,
      metalness: 0.8,
      roughness: 0.3
    });
    
    // Top sensing plate
    const topPlate = new THREE.Mesh(plateGeo, plateMat);
    topPlate.position.y = 0.8;
    topPlate.position.z = 0.08;
    sensorGroup.add(topPlate);

    // Bottom sensing plate
    const bottomPlate = new THREE.Mesh(plateGeo, plateMat);
    bottomPlate.position.y = -0.8;
    bottomPlate.position.z = 0.08;
    sensorGroup.add(bottomPlate);

    // Microcontroller chip (ATtiny85 or similar)
    const chipGeo = new THREE.BoxGeometry(0.3, 0.3, 0.05);
    const chipMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a1a,
      roughness: 0.2
    });
    const chip = new THREE.Mesh(chipGeo, chipMat);
    chip.position.set(0, 0.3, 0.08);
    sensorGroup.add(chip);

    // Chip pins
    for (let i = 0; i < 8; i++) {
      const pinGeo = new THREE.BoxGeometry(0.02, 0.08, 0.02);
      const pinMat = new THREE.MeshStandardMaterial({
        color: 0xc0c0c0,
        metalness: 0.9
      });
      const pin = new THREE.Mesh(pinGeo, pinMat);
      const angle = (i / 8) * Math.PI * 2;
      pin.position.set(
        Math.cos(angle) * 0.18,
        Math.sin(angle) * 0.18 + 0.3,
        0.08
      );
      sensorGroup.add(pin);
    }

    // SMD resistors and capacitors
    const smdComponents = [
      { pos: [0.2, 0.8, 0.08], size: [0.08, 0.04, 0.02], color: 0x8b4513 }, // Resistor
      { pos: [-0.2, 0.8, 0.08], size: [0.06, 0.06, 0.03], color: 0x4169e1 }, // Capacitor
      { pos: [0.2, -0.8, 0.08], size: [0.08, 0.04, 0.02], color: 0x8b4513 }, // Resistor
      { pos: [-0.2, -0.8, 0.08], size: [0.06, 0.06, 0.03], color: 0x4169e1 }, // Capacitor
    ];

    smdComponents.forEach(comp => {
      const compGeo = new THREE.BoxGeometry(...comp.size);
      const compMat = new THREE.MeshStandardMaterial({ color: comp.color });
      const compMesh = new THREE.Mesh(compGeo, compMat);
      compMesh.position.set(...comp.pos);
      sensorGroup.add(compMesh);
    });

    // Gold-plated contact pads
    const padGeo = new THREE.BoxGeometry(0.12, 0.08, 0.02);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      metalness: 0.9,
      roughness: 0.1
    });
    
    const padPositions = [
      [0, 1.1, 0.08], // VCC
      [0, 0.9, 0.08], // GND
      [0, 0.7, 0.08], // AOUT
      [0, 0.5, 0.08], // SCL
      [0, 0.3, 0.08], // SDA
    ];

    padPositions.forEach((pos, i) => {
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(...pos);
      pad.userData = { type: 'pad', index: i };
      sensorGroup.add(pad);
    });

    // Protective conformal coating effect
    const coatingGeo = new THREE.BoxGeometry(0.82, 2.52, 0.01);
    const coatingMat = new THREE.MeshStandardMaterial({
      color: 0x2a4d3a,
      transparent: true,
      opacity: 0.3,
      roughness: 0.8
    });
    const coating = new THREE.Mesh(coatingGeo, coatingMat);
    coating.position.z = 0.09;
    sensorGroup.add(coating);

    // Wire connector (JST-XH style)
    const connectorGeo = new THREE.BoxGeometry(0.3, 0.4, 0.2);
    const connectorMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const connector = new THREE.Mesh(connectorGeo, connectorMat);
    connector.position.set(0, 1.2, 0.1);
    sensorGroup.add(connector);

    // Connector pins
    for (let i = 0; i < 3; i++) {
      const connPinGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.15, 6);
      const connPinMat = new THREE.MeshStandardMaterial({
        color: 0xffd700,
        metalness: 0.9
      });
      const connPin = new THREE.Mesh(connPinGeo, connPinMat);
      connPin.position.set((i - 1) * 0.08, 1.2, 0.15);
      sensorGroup.add(connPin);
    }

    // Moisture indicator LED
    const sensorLedGeo = new THREE.SphereGeometry(0.03, 6, 6);
    const sensorLedMat = new THREE.MeshStandardMaterial({
      color: 0x00ff00,
      emissive: 0x00ff00,
      emissiveIntensity: 0.2
    });
    const sensorLed = new THREE.Mesh(sensorLedGeo, sensorLedMat);
    sensorLed.position.set(0.3, 0.3, 0.08);
    sensorLed.userData = { type: 'sensor' };
    sensorGroup.add(sensorLed);

    mainGroup.add(sensorGroup);

    // ===== 3D PRINTED ENCLOSURE FOR ESP32 =====
    const enclosureGroup = new THREE.Group();
    enclosureGroup.position.set(2.2, -1.5, 0);

    // Main enclosure body - realistic 3D printed look
    const enclosureWidth = 3.2;
    const enclosureHeight = 1.8;
    const enclosureDepth = 2.0;
    const wallThickness = 0.15;
    const cornerRadius = 0.15;

    // Create rounded box shape for enclosure
    const shape = new THREE.Shape();
    const w = enclosureWidth / 2 - cornerRadius;
    const d = enclosureDepth / 2 - cornerRadius;

    shape.moveTo(-w, -d - cornerRadius);
    shape.lineTo(w, -d - cornerRadius);
    shape.quadraticCurveTo(w + cornerRadius, -d - cornerRadius, w + cornerRadius, -d);
    shape.lineTo(w + cornerRadius, d);
    shape.quadraticCurveTo(w + cornerRadius, d + cornerRadius, w, d + cornerRadius);
    shape.lineTo(-w, d + cornerRadius);
    shape.quadraticCurveTo(-w - cornerRadius, d + cornerRadius, -w - cornerRadius, d);
    shape.lineTo(-w - cornerRadius, -d);
    shape.quadraticCurveTo(-w - cornerRadius, -d - cornerRadius, -w, -d - cornerRadius);

    const extrudeSettings = {
      depth: enclosureHeight,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 3
    };

    const enclosureGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    const enclosureMat = new THREE.MeshStandardMaterial({
      color: 0x2d2d2d,
      roughness: 0.7,
      metalness: 0.1
    });
    const enclosure = new THREE.Mesh(enclosureGeo, enclosureMat);
    enclosure.rotation.x = -Math.PI / 2;
    enclosure.position.y = 0;
    enclosure.castShadow = true;
    enclosure.receiveShadow = true;
    enclosureGroup.add(enclosure);

    // Lid with slight gap
    const lidGeo = new THREE.ExtrudeGeometry(shape, { ...extrudeSettings, depth: 0.2 });
    const lidMat = new THREE.MeshStandardMaterial({
      color: 0x3a3a3a,
      roughness: 0.6,
      metalness: 0.1
    });
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.rotation.x = -Math.PI / 2;
    lid.position.y = enclosureHeight + 0.02;
    lid.castShadow = true;
    enclosureGroup.add(lid);

    // Ventilation slots
    for (let i = 0; i < 5; i++) {
      const slotGeo = new THREE.BoxGeometry(0.4, 0.08, 0.05);
      const slotMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
      const slot = new THREE.Mesh(slotGeo, slotMat);
      slot.position.set(-0.8 + i * 0.4, enclosureHeight + 0.22, 0.5);
      enclosureGroup.add(slot);
    }

    // USB-C port hole
    const usbHoleGeo = new THREE.BoxGeometry(0.4, 0.15, 0.1);
    const usbHoleMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a });
    const usbHole = new THREE.Mesh(usbHoleGeo, usbHoleMat);
    usbHole.position.set(enclosureWidth / 2 + 0.05, 0.8, 0);
    enclosureGroup.add(usbHole);

    // Status LED window (transparent)
    const ledWindowGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.1, 16);
    const ledWindowMat = new THREE.MeshStandardMaterial({
      color: 0x88ff88,
      transparent: true,
      opacity: 0.6,
      emissive: 0x00ff00,
      emissiveIntensity: 0.5
    });
    const ledWindow = new THREE.Mesh(ledWindowGeo, ledWindowMat);
    ledWindow.rotation.z = Math.PI / 2;
    ledWindow.position.set(-enclosureWidth / 2 - 0.05, enclosureHeight - 0.3, 0.5);
    ledRef.current = ledWindow;
    enclosureGroup.add(ledWindow);

    // Internal ESP32 visible through vent (subtle)
    const esp32PcbGeo = new THREE.BoxGeometry(2.0, 0.12, 1.0);
    const esp32PcbMat = new THREE.MeshStandardMaterial({ color: 0x1a5f2a });
    const esp32Pcb = new THREE.Mesh(esp32PcbGeo, esp32PcbMat);
    esp32Pcb.position.y = 0.5;
    enclosureGroup.add(esp32Pcb);

    // Chip on PCB
    const esp32ChipGeo = new THREE.BoxGeometry(0.8, 0.08, 0.5);
    const esp32ChipMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.3 });
    const esp32Chip = new THREE.Mesh(esp32ChipGeo, esp32ChipMat);
    esp32Chip.position.set(-0.3, 0.6, 0);
    enclosureGroup.add(esp32Chip);

    // Battery compartment bump
    const batteryBumpGeo = new THREE.BoxGeometry(2.4, 0.8, 1.4);
    const batteryBump = new THREE.Mesh(batteryBumpGeo, enclosureMat.clone());
    batteryBump.position.set(0, -0.3, 0);
    batteryBump.castShadow = true;
    enclosureGroup.add(batteryBump);

    // Battery indicator LEDs
    for (let i = 0; i < 4; i++) {
      const batLedGeo = new THREE.BoxGeometry(0.15, 0.05, 0.08);
      const batLedMat = new THREE.MeshStandardMaterial({
        color: i < 3 ? 0x00ff00 : 0x333333,
        emissive: i < 3 ? 0x00ff00 : 0x000000,
        emissiveIntensity: 0.3
      });
      const batLed = new THREE.Mesh(batLedGeo, batLedMat);
      batLed.position.set(-0.6 + i * 0.25, enclosureHeight + 0.23, -0.6);
      enclosureGroup.add(batLed);
    }

    // Mounting holes
    [[-1.3, -0.7], [-1.3, 0.7], [1.3, -0.7], [1.3, 0.7]].forEach(([x, z]) => {
      const holeGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.3, 16);
      const holeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
      const hole = new THREE.Mesh(holeGeo, holeMat);
      hole.position.set(x, enclosureHeight + 0.15, z);
      enclosureGroup.add(hole);
    });

    // Label on enclosure
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 256;
    labelCanvas.height = 64;
    const ctx = labelCanvas.getContext('2d');
    ctx.fillStyle = '#2d2d2d';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px Arial';
    ctx.fillText('SmartPot v1.0', 50, 35);
    ctx.font = '12px Arial';
    ctx.fillText('ESP32 | WiFi | BLE', 65, 55);
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    const labelMat2 = new THREE.MeshBasicMaterial({ map: labelTex, transparent: true });
    const labelGeo2 = new THREE.PlaneGeometry(1.5, 0.4);
    const label2 = new THREE.Mesh(labelGeo2, labelMat2);
    label2.position.set(0, enclosureHeight + 0.23, 0);
    label2.rotation.x = -Math.PI / 2;
    enclosureGroup.add(label2);

    mainGroup.add(enclosureGroup);

    // ===== WIRES =====
    const wireGroup = new THREE.Group();

    // Wire from sensor to ESP32
    const wirePoints = [
      new THREE.Vector3(-1.8, 0.9, 0.6),
      new THREE.Vector3(-1.2, 1.4, 0.4),
      new THREE.Vector3(-0.2, 1.2, 0.2),
      new THREE.Vector3(0.8, 0.8, 0),
      new THREE.Vector3(1.5, 0.2, 0),
    ];
    const wireCurve = new THREE.CatmullRomCurve3(wirePoints);
    const wireGeo = new THREE.TubeGeometry(wireCurve, 30, 0.04, 8, false);
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6 });
    const wire = new THREE.Mesh(wireGeo, wireMat);
    wire.castShadow = true;
    wireGroup.add(wire);

    // Colored wires bundle
    const colors = [0xff0000, 0x000000, 0xffff00];
    colors.forEach((color, i) => {
      const offset = (i - 1) * 0.025;
      const pts = wirePoints.map(p => new THREE.Vector3(p.x, p.y + offset, p.z + offset));
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, 30, 0.015, 6, false);
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5 });
      const w = new THREE.Mesh(geo, mat);
      wireGroup.add(w);
    });

    mainGroup.add(wireGroup);

    // ===== PREMIUM WATER PUMP SYSTEM =====
    const pumpGroup = new THREE.Group();
    pumpGroup.position.set(2.5, -2.8, -1.5);
    pumpRef.current = pumpGroup;

    // Enhanced water reservoir with thick glass effect
    const reservoirGeo = new THREE.BoxGeometry(2.0, 1.2, 1.5);
    const reservoirMat = new THREE.MeshPhysicalMaterial({
      color: 0x4a90d9,
      transparent: true,
      opacity: 0.25,
      roughness: 0.05,
      metalness: 0.1,
      transmission: 0.8,
      thickness: 0.1,
      ior: 1.33, // Water refractive index
      clearcoat: 1.0,
      clearcoatRoughness: 0.0,
      envMapIntensity: 0.8,
      reflectivity: 0.9
    });
    const reservoir = new THREE.Mesh(reservoirGeo, reservoirMat);
    reservoir.position.y = 0.6;
    reservoir.castShadow = true;
    reservoir.receiveShadow = true;
    reservoir.userData = { type: 'reservoir', material: reservoirMat };
    pumpGroup.add(reservoir);

    // Add water level indicator lines
    for (let i = 0; i < 5; i++) {
      const lineGeo = new THREE.RingGeometry(0.8, 0.85, 32);
      const lineMat = new THREE.MeshPhysicalMaterial({
        color: 0x87ceeb,
        transparent: true,
        opacity: 0.3,
        roughness: 0.1,
        metalness: 0.2,
        envMapIntensity: 0.5
      });
      const line = new THREE.Mesh(lineGeo, lineMat);
      line.position.y = 0.2 + i * 0.25;
      line.position.z = 0.76;
      line.rotation.x = -Math.PI / 2;
      pumpGroup.add(line);
    }

    // Enhanced water with realistic liquid properties
    const waterGeo = new THREE.BoxGeometry(1.8, 0.8, 1.3);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x0066cc,
      transparent: true,
      opacity: 0.7,
      roughness: 0.02,
      metalness: 0.0,
      transmission: 0.9,
      thickness: 0.5,
      ior: 1.333, // Water refraction
      clearcoat: 0.0,
      envMapIntensity: 1.0,
      reflectivity: 0.2
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.position.y = 0.4;
    water.userData = { type: 'water', material: waterMat };
    pumpGroup.add(water);

    // Add water surface ripples
    const rippleGeo = new THREE.PlaneGeometry(1.6, 1.1, 32, 32);
    const rippleMat = new THREE.MeshPhysicalMaterial({
      color: 0x00aaff,
      transparent: true,
      opacity: 0.3,
      roughness: 0.0,
      metalness: 0.0,
      transmission: 0.8,
      thickness: 0.1,
      ior: 1.333,
      envMapIntensity: 0.9,
      side: THREE.DoubleSide
    });
    
    // Add wave displacement to ripples
    const ripplePositions = rippleGeo.attributes.position;
    for (let i = 0; i < ripplePositions.count; i++) {
      const x = ripplePositions.getX(i);
      const y = ripplePositions.getY(i);
      const waveHeight = Math.sin(x * 10) * Math.cos(y * 10) * 0.02;
      ripplePositions.setZ(i, waveHeight);
    }
    rippleGeo.computeVertexNormals();
    
    const ripples = new THREE.Mesh(rippleGeo, rippleMat);
    ripples.position.y = 0.81;
    ripples.rotation.x = -Math.PI / 2;
    ripples.userData = { type: 'ripples', material: rippleMat };
    pumpGroup.add(ripples);

    // Premium pump body with metallic finish
    const pumpBodyGeo = new THREE.CylinderGeometry(0.3, 0.35, 0.8, 32);
    const pumpBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x2c3e50,
      roughness: 0.2,
      metalness: 0.8,
      clearcoat: 0.3,
      clearcoatRoughness: 0.7,
      envMapIntensity: 1.0,
      reflectivity: 0.5
    });
    const pumpBody = new THREE.Mesh(pumpBodyGeo, pumpBodyMat);
    pumpBody.position.y = 0.4;
    pumpBody.rotation.z = Math.PI / 2;
    pumpBody.castShadow = true;
    pumpBody.receiveShadow = true;
    pumpBody.userData = { type: 'pump_body', material: pumpBodyMat };
    pumpGroup.add(pumpBody);

    // Add pump details - intake grate
    const intakeGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.1, 16);
    const intakeMat = new THREE.MeshPhysicalMaterial({
      color: 0x34495e,
      roughness: 0.3,
      metalness: 0.7,
      envMapIntensity: 0.9
    });
    const intake = new THREE.Mesh(intakeGeo, intakeMat);
    intake.position.set(-0.4, 0.4, 0);
    intake.rotation.z = Math.PI / 2;
    intake.castShadow = true;
    intake.userData = { type: 'intake', material: intakeMat };
    pumpGroup.add(intake);

    // Pump branding label
    const pumpLabelCanvas = document.createElement('canvas');
    pumpLabelCanvas.width = 128;
    pumpLabelCanvas.height = 32;
    const pumpLabelCtx = pumpLabelCanvas.getContext('2d');
    pumpLabelCtx.fillStyle = '#2c3e50';
    pumpLabelCtx.fillRect(0, 0, 128, 32);
    pumpLabelCtx.fillStyle = '#ffffff';
    pumpLabelCtx.font = 'bold 10px Arial';
    pumpLabelCtx.fillText('AQUA-PUMP', 20, 20);
    
    const pumpLabelTexture = new THREE.CanvasTexture(pumpLabelCanvas);
    const pumpLabelMat = new THREE.MeshBasicMaterial({ map: pumpLabelTexture });
    const pumpLabelGeo = new THREE.PlaneGeometry(0.4, 0.1);
    const pumpLabel = new THREE.Mesh(pumpLabelGeo, pumpLabelMat);
    pumpLabel.position.set(0, 0.4, 0.36);
    pumpLabel.rotation.z = Math.PI / 2;
    pumpGroup.add(pumpLabel);

    // Pump inlet
    const inletGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.3, 8);
    const inletMat = new THREE.MeshStandardMaterial({ color: 0x34495e });
    const inlet = new THREE.Mesh(inletGeo, inletMat);
    inlet.position.set(-0.4, 0.4, 0);
    inlet.rotation.z = Math.PI / 2;
    pumpGroup.add(inlet);

    // Pump outlet
    const outletGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8);
    const outletMat = new THREE.MeshStandardMaterial({ color: 0x34495e });
    const outlet = new THREE.Mesh(outletGeo, outletMat);
    outlet.position.set(0.4, 0.4, 0);
    outlet.rotation.z = Math.PI / 2;
    pumpGroup.add(outlet);

    // Enhanced flexible hose with realistic material
    const hosePoints = [
      new THREE.Vector3(2.9, -2.4, -1.5),
      new THREE.Vector3(2.6, -1.8, -1.3),
      new THREE.Vector3(2.2, -1.2, -1.0),
      new THREE.Vector3(1.7, -0.7, -0.7),
      new THREE.Vector3(1.1, -0.2, -0.5),
      new THREE.Vector3(0.5, 0.3, -0.3),
      new THREE.Vector3(-0.2, 0.8, -0.2),
      new THREE.Vector3(-0.9, 1.3, -0.1),
      new THREE.Vector3(-1.6, 1.7, -0.05),
      new THREE.Vector3(-2.2, 2.0, -0.02),
      new THREE.Vector3(-2.5, 2.2, 0)
    ];
    const hoseCurve = new THREE.CatmullRomCurve3(hosePoints);
    hoseCurveRef.current = hoseCurve;
    const hoseGeo = new THREE.TubeGeometry(hoseCurve, 80, 0.12, 16, false);
    
    // Realistic hose material with rubber-like properties
    const hoseMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a1a1a,
      roughness: 0.8,
      metalness: 0.0,
      clearcoat: 0.1,
      clearcoatRoughness: 0.9,
      envMapIntensity: 0.2
    });
    
    const hose = new THREE.Mesh(hoseGeo, hoseMat);
    hose.castShadow = true;
    hose.receiveShadow = true;
    hose.userData = { type: 'hose', material: hoseMat };
    pumpGroup.add(hose);

    // Add hose reinforcements (rings)
    for (let i = 0.1; i < 0.9; i += 0.15) {
      const ringPoint = hoseCurve.getPoint(i);
      const ringGeo = new THREE.TorusGeometry(0.14, 0.02, 8, 16);
      const ringMat = new THREE.MeshPhysicalMaterial({
        color: 0x2c3e50,
        roughness: 0.4,
        metalness: 0.6,
        envMapIntensity: 0.5
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.copy(ringPoint);
      
      // Calculate ring orientation
      const tangent = hoseCurve.getTangent(i);
      ring.lookAt(ringPoint.clone().add(tangent));
      
      ring.castShadow = true;
      ring.userData = { type: 'hose_ring' };
      pumpGroup.add(ring);
    }

    // Water flow particles in hose
    const flowParticleCount = 20;
    const flowGeo = new THREE.BufferGeometry();
    const flowPositions = new Float32Array(flowParticleCount * 3);
    for (let i = 0; i < flowParticleCount; i++) {
      const t = i / flowParticleCount;
      const point = hoseCurve.getPoint(t);
      flowPositions[i * 3] = point.x;
      flowPositions[i * 3 + 1] = point.y;
      flowPositions[i * 3 + 2] = point.z;
    }
    flowGeo.setAttribute('position', new THREE.BufferAttribute(flowPositions, 3));
    const flowMat = new THREE.PointsMaterial({
      color: 0x00ccff,
      size: 0.06,
      transparent: true,
      opacity: 0
    });
    const flowParticles = new THREE.Points(flowGeo, flowMat);
    waterFlowRef.current = flowParticles;
    pumpGroup.add(flowParticles);

    // Pump nozzle at plant
    const nozzleGeo = new THREE.ConeGeometry(0.08, 0.2, 8);
    const nozzleMat = new THREE.MeshStandardMaterial({
      color: 0x7f8c8d,
      roughness: 0.5,
      metalness: 0.3
    });
    const nozzle = new THREE.Mesh(nozzleGeo, nozzleMat);
    nozzle.position.set(-2.5, 2.2, 0);
    nozzle.rotation.z = -Math.PI / 2;
    pumpGroup.add(nozzle);

    // Pump control LED
    const pumpLedGeo = new THREE.SphereGeometry(0.05, 8, 8);
    const pumpLedMat = new THREE.MeshStandardMaterial({
      color: 0xff0000,
      emissive: 0xff0000,
      emissiveIntensity: 0
    });
    const pumpLed = new THREE.Mesh(pumpLedGeo, pumpLedMat);
    pumpLed.position.set(2.5, -2.3, -1.5);
    pumpLed.userData = { baseIntensity: 0 };
    pumpGroup.add(pumpLed);

    mainGroup.add(pumpGroup);

    // ===== ENHANCED BATTERY SYSTEM WITH TP4056 =====
    const batteryGroup = new THREE.Group();
    batteryGroup.position.set(-2.5, -2.5, 2);

    // 18650 battery
    const batteryGeo = new THREE.CylinderGeometry(0.45, 0.45, 3.2, 16);
    const batteryMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a1a,
      roughness: 0.3,
      metalness: 0.8
    });
    const battery = new THREE.Mesh(batteryGeo, batteryMat);
    battery.rotation.z = Math.PI / 2;
    battery.castShadow = true;
    batteryGroup.add(battery);

    // Battery positive terminal
    const posTerminalGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.1, 8);
    const posTerminalMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      metalness: 0.9,
      roughness: 0.1
    });
    const posTerminal = new THREE.Mesh(posTerminalGeo, posTerminalMat);
    posTerminal.position.set(1.65, 0, 0);
    posTerminal.rotation.z = Math.PI / 2;
    batteryGroup.add(posTerminal);

    // Battery negative terminal
    const negTerminalGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.1, 8);
    const negTerminalMat = new THREE.MeshStandardMaterial({
      color: 0xc0c0c0,
      metalness: 0.9,
      roughness: 0.1
    });
    const negTerminal = new THREE.Mesh(negTerminalGeo, negTerminalMat);
    negTerminal.position.set(-1.65, 0, 0);
    negTerminal.rotation.z = Math.PI / 2;
    batteryGroup.add(negTerminal);

    // TP4056 charging module
    const tp4056Geo = new THREE.BoxGeometry(2.8, 1.8, 0.2);
    const tp4056Mat = new THREE.MeshStandardMaterial({
      color: 0x006400,
      roughness: 0.6
    });
    const tp4056 = new THREE.Mesh(tp4056Geo, tp4056Mat);
    tp4056.position.set(0, 0.5, 0.3);
    batteryGroup.add(tp4056);

    // TP4056 components
    // USB port
    const usbGeo = new THREE.BoxGeometry(0.8, 0.3, 0.15);
    const usbMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
    const usb = new THREE.Mesh(usbGeo, usbMat);
    usb.position.set(0, 0.5, 0.4);
    batteryGroup.add(usb);

    // Charging status LEDs
    const chargingLeds = [
      { pos: [-0.8, 0.8, 0.25], color: 0xff0000 }, // Red (charging)
      { pos: [0, 0.8, 0.25], color: 0xffff00 }, // Yellow (mid)
      { pos: [0.8, 0.8, 0.25], color: 0x00ff00 }  // Green (full)
    ];
    
    chargingLeds.forEach((led, i) => {
      const ledGeo = new THREE.SphereGeometry(0.04, 6, 6);
      const ledMat = new THREE.MeshStandardMaterial({
        color: led.color,
        emissive: led.color,
        emissiveIntensity: i < Math.floor(batteryLevel / 33) ? 0.3 : 0
      });
      const ledMesh = new THREE.Mesh(ledGeo, ledMat);
      ledMesh.position.set(...led.pos);
      ledMesh.userData = { type: 'battery', index: i };
      batteryGroup.add(ledMesh);
    });

    // Battery holder clips
    for (let i = -1; i <= 1; i += 2) {
      const clipGeo = new THREE.BoxGeometry(0.2, 0.8, 0.1);
      const clipMat = new THREE.MeshStandardMaterial({
        color: 0x808080,
        metalness: 0.7,
        roughness: 0.3
      });
      const clip = new THREE.Mesh(clipGeo, clipMat);
      clip.position.set(i * 1.2, -0.2, 0);
      batteryGroup.add(clip);
    }

    mainGroup.add(batteryGroup);

    // ===== WIFI SIGNAL ANIMATION =====
    const wifiGroup = new THREE.Group();
    wifiGroup.position.set(2.2, 2.5, 0);

    for (let i = 0; i < 4; i++) {
      const ringGeo = new THREE.TorusGeometry(0.15 + i * 0.18, 0.025, 8, 32, Math.PI * 0.8);
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0x00d4ff,
        transparent: true,
        opacity: 0,
        emissive: 0x00d4ff,
        emissiveIntensity: 0.5
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.z = Math.PI * 0.6;
      ring.rotation.x = Math.PI * 0.1;
      wifiGroup.add(ring);
    }

    // WiFi dot
    const wifiDotGeo = new THREE.SphereGeometry(0.08, 16, 16);
    const wifiDotMat = new THREE.MeshStandardMaterial({
      color: 0x00d4ff,
      emissive: 0x00d4ff,
      emissiveIntensity: 0.8
    });
    const wifiDot = new THREE.Mesh(wifiDotGeo, wifiDotMat);
    wifiDot.position.set(-0.05, -0.15, 0);
    wifiGroup.add(wifiDot);

    mainGroup.add(wifiGroup);

    // ===== WATER DROPLET PARTICLES =====
    const particleCount = 30;
    const particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = [];

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = -2.5 + (Math.random() - 0.5) * 1.5;
      positions[i * 3 + 1] = 3 + Math.random() * 2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 1.5;
      velocities.push({
        x: (Math.random() - 0.5) * 0.01,
        y: -0.02 - Math.random() * 0.02,
        z: (Math.random() - 0.5) * 0.01
      });
    }

    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x4fc3f7,
      size: 0.08,
      transparent: true,
      opacity: 0.8
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    particles.userData.velocities = velocities;
    particles.visible = false;
    waterParticlesRef.current = particles;
    mainGroup.add(particles);

    // Store reference
    scene.userData = { mainGroup, wifiGroup, plantGroup, hoseCurve };

    // ===== ANIMATION LOOP =====
    let time = 0;
    const animate = () => {
      frameRef.current = requestAnimationFrame(animate);
      time += 0.016;

      // Smooth rotation interpolation
      if (autoRotateRef.current && !isDraggingRef.current) {
        targetRotationRef.current.y += 0.003;
      }

      rotationRef.current.x += (targetRotationRef.current.x - rotationRef.current.x) * 0.08;
      rotationRef.current.y += (targetRotationRef.current.y - rotationRef.current.y) * 0.08;

      // Smooth position interpolation
      positionRef.current.x += (targetPositionRef.current.x - positionRef.current.x) * 0.08;
      positionRef.current.y += (targetPositionRef.current.y - positionRef.current.y) * 0.08;

      if (scene.userData.mainGroup) {
        scene.userData.mainGroup.rotation.x = rotationRef.current.x;
        scene.userData.mainGroup.rotation.y = rotationRef.current.y;
        scene.userData.mainGroup.position.x = positionRef.current.x;
        scene.userData.mainGroup.position.y = positionRef.current.y;
      }

      // Enhanced plant animation with realistic moisture response
      if (plantRef.current) {
        const moisture = moistureRef.current;
        const droopFactor = Math.max(0, (50 - moisture) / 50);
        const healthFactor = Math.min(1, moisture / 70);

        plantRef.current.children.forEach((child, i) => {
          if (child.userData.type === 'leaf') {
            const wave = Math.sin(time * 2 + child.userData.phase) * 0.05;
            const windEffect = Math.sin(time * 0.5 + i) * 0.02;
            
            // Enhanced drooping with natural movement
            child.rotation.x = child.userData.baseRotation.x - droopFactor * 0.7 + wave + windEffect;
            child.rotation.z = child.userData.baseRotation.z + wave * 0.5 + windEffect * 0.5;

            // Dynamic color based on moisture and health
            if (child.material && child.userData.health) {
              const health = child.userData.health * healthFactor;
              const healthyColor = new THREE.Color(0x4caf50);
              const dryColor = new THREE.Color(0x8b7355);
              const deadColor = new THREE.Color(0x5d4037);
              
              let targetColor;
              if (moisture < 20) {
                targetColor = healthyColor.lerp(deadColor, droopFactor);
              } else if (moisture < 40) {
                targetColor = healthyColor.lerp(dryColor, droopFactor * 0.7);
              } else {
                targetColor = healthyColor.lerp(dryColor, droopFactor * 0.3);
              }
              
              child.material.color.lerp(targetColor, 0.05);
              
              // Adjust translucency based on health
              child.material.transmission = 0.3 * (1 - droopFactor * 0.5);
              child.material.roughness = 0.6 + droopFactor * 0.3;
            }
          } else if (child.userData.type === 'flower_bud') {
            // Animate flower buds with gentle swaying
            const sway = Math.sin(time * 1.5 + i * 2) * 0.02;
            child.rotation.z += sway;
            child.rotation.x += sway * 0.5;
            
            // Material changes based on moisture
            if (child.material) {
              const bloomFactor = Math.min(1, moisture / 60);
              child.material.emissiveIntensity = 0.2 * bloomFactor;
              child.material.emissive.setHex(0xff69b4).multiplyScalar(bloomFactor);
            }
          } else if (child.userData.type === 'stem' || child.userData.type === 'stem_segment') {
            // Stem health visualization
            if (child.material) {
              const stemHealth = Math.min(1, moisture / 50);
              const healthyStem = new THREE.Color(0x2d5a27);
              const dryStem = new THREE.Color(0x8b4513);
              child.material.color.lerp(healthyStem.lerp(dryStem, 1 - stemHealth), 0.02);
            }
          }
        });
      }

      // Animate WiFi rings
      if (scene.userData.wifiGroup && !sleepRef.current) {
        scene.userData.wifiGroup.children.forEach((ring, i) => {
          if (ring.material) {
            const phase = (time * 2 + i * 0.5) % 3;
            ring.material.opacity = phase < 1 ? phase : Math.max(0, 2 - phase);
          }
        });
      } else if (scene.userData.wifiGroup) {
        scene.userData.wifiGroup.children.forEach((ring) => {
          if (ring.material) ring.material.opacity = 0;
        });
      }

      // Animate sensor LED based on moisture
      const sensorLed = scene.children.find(child => 
        child.children.find(grandchild => 
          grandchild.userData && grandchild.userData.type === 'sensor'
        )
      )?.children.find(child => child.userData && child.userData.type === 'sensor');
      
      if (sensorLed) {
        const moisture = moistureRef.current;
        if (moisture < 30) {
          sensorLed.material.color.setHex(0xff0000);
          sensorLed.material.emissive.setHex(0xff0000);
          sensorLed.material.emissiveIntensity = 0.8 + Math.sin(time * 6) * 0.2;
        } else if (moisture < 50) {
          sensorLed.material.color.setHex(0xffa500);
          sensorLed.material.emissive.setHex(0xffa500);
          sensorLed.material.emissiveIntensity = 0.4 + Math.sin(time * 3) * 0.2;
        } else {
          sensorLed.material.color.setHex(0x00ff00);
          sensorLed.material.emissive.setHex(0x00ff00);
          sensorLed.material.emissiveIntensity = 0.2;
        }
      }

      // Animate LED
      if (ledRef.current) {
        const isAsleep = sleepRef.current;
        if (isAsleep) {
          ledRef.current.material.color.setHex(0xff6600);
          ledRef.current.material.emissive.setHex(0xff6600);
          ledRef.current.material.emissiveIntensity = 0.2 + Math.sin(time * 0.5) * 0.1;
        } else {
          ledRef.current.material.color.setHex(0x00ff00);
          ledRef.current.material.emissive.setHex(0x00ff00);
          ledRef.current.material.emissiveIntensity = 0.5 + Math.sin(time * 4) * 0.3;
        }
      }

      // Animate pump and water flow
      if (pumpRef.current && pumpRefState.current) {
        // Pump LED animation
        const pumpLed = pumpRef.current.children.find(child => 
          child.geometry && child.geometry.type === 'SphereGeometry'
        );
        if (pumpLed) {
          pumpLed.material.emissiveIntensity = 0.5 + Math.sin(time * 8) * 0.5;
        }

        // Water flow animation
        if (waterFlowRef.current && hoseCurveRef.current) {
          waterFlowRef.current.material.opacity = 0.8;
          const positions = waterFlowRef.current.geometry.attributes.position.array;
          for (let i = 0; i < positions.length / 3; i++) {
            const t = (i / (positions.length / 3) + time * 0.5) % 1;
            const point = hoseCurveRef.current.getPoint(t);
            positions[i * 3] = point.x;
            positions[i * 3 + 1] = point.y;
            positions[i * 3 + 2] = point.z;
          }
          waterFlowRef.current.geometry.attributes.position.needsUpdate = true;
        }
      } else if (waterFlowRef.current) {
        waterFlowRef.current.material.opacity = 0;
      }

      // Animate water particles when moisture is low or pump is active
      if (waterParticlesRef.current) {
        const moisture = moistureRef.current;
        const isPumpOn = pumpRefState.current;
        waterParticlesRef.current.visible = moisture < 40 || isPumpOn;

        if (moisture < 40 || isPumpOn) {
          const positions = waterParticlesRef.current.geometry.attributes.position.array;
          const velocities = waterParticlesRef.current.userData.velocities;

          for (let i = 0; i < positions.length / 3; i++) {
            positions[i * 3] += velocities[i].x;
            positions[i * 3 + 1] += velocities[i].y;
            positions[i * 3 + 2] += velocities[i].z;

            // Enhanced water flow when pump is active
            if (isPumpOn) {
              velocities[i].y -= 0.03; // Stronger downward flow
              velocities[i].x += (Math.random() - 0.5) * 0.002; // More spread
            }

            // Reset if below ground
            if (positions[i * 3 + 1] < -0.5) {
              positions[i * 3] = -2.5 + (Math.random() - 0.5) * 1.5;
              positions[i * 3 + 1] = 3 + Math.random();
              positions[i * 3 + 2] = (Math.random() - 0.5) * 1.5;
              velocities[i] = {
                x: (Math.random() - 0.5) * 0.01,
                y: -0.02 - Math.random() * 0.02,
                z: (Math.random() - 0.5) * 0.01
              };
            }
          }
          waterParticlesRef.current.geometry.attributes.position.needsUpdate = true;
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    // Handle resize with proper canvas sizing
    const handleResize = () => {
      if (!canvas || !camera || !renderer) return;

      // Get the actual display size of the canvas
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;

      // Check if the canvas size actually changed
      const needsResize = canvas.width !== width || canvas.height !== height;

      if (needsResize) {
        // Update canvas internal resolution to match display size
        canvas.width = width;
        canvas.height = height;

        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false); // false to not set CSS style
      }
    };

    // Initial resize to set proper dimensions
    handleResize();

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (frameRef.current) cancelAnimationFrame(frameRef.current);

      // Remove WebGL context event listeners
      if (canvas) {
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      }

      // Dispose of all Three.js resources to prevent memory leaks
      if (sceneRef.current) {
        sceneRef.current.traverse((object) => {
          if (object.geometry) {
            object.geometry.dispose();
          }
          if (object.material) {
            if (Array.isArray(object.material)) {
              object.material.forEach((material) => {
                disposeMaterial(material);
              });
            } else {
              disposeMaterial(object.material);
            }
          }
        });

        // Dispose environment texture
        if (sceneRef.current.environment) {
          sceneRef.current.environment.dispose();
        }
      }

      // Dispose renderer
      if (rendererRef.current) {
        rendererRef.current.dispose();
        rendererRef.current.forceContextLoss();
        rendererRef.current = null;
      }

      // Clear refs
      sceneRef.current = null;
      cameraRef.current = null;
      plantRef.current = null;
      waterParticlesRef.current = null;
      ledRef.current = null;
      pumpRef.current = null;
      waterFlowRef.current = null;
      hoseCurveRef.current = null;
    };

    function disposeMaterial(material) {
      if (material.map) material.map.dispose();
      if (material.lightMap) material.lightMap.dispose();
      if (material.bumpMap) material.bumpMap.dispose();
      if (material.normalMap) material.normalMap.dispose();
      if (material.specularMap) material.specularMap.dispose();
      if (material.envMap) material.envMap.dispose();
      if (material.alphaMap) material.alphaMap.dispose();
      if (material.aoMap) material.aoMap.dispose();
      if (material.displacementMap) material.displacementMap.dispose();
      if (material.emissiveMap) material.emissiveMap.dispose();
      if (material.gradientMap) material.gradientMap.dispose();
      if (material.metalnessMap) material.metalnessMap.dispose();
      if (material.roughnessMap) material.roughnessMap.dispose();
      if (material.clearcoatMap) material.clearcoatMap.dispose();
      if (material.clearcoatNormalMap) material.clearcoatNormalMap.dispose();
      if (material.clearcoatRoughnessMap) material.clearcoatRoughnessMap.dispose();
      if (material.transmissionMap) material.transmissionMap.dispose();
      if (material.thicknessMap) material.thicknessMap.dispose();
      material.dispose();
    }
  }, []);

  // Mouse/touch handlers
  const handlePointerDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas || !cameraRef.current || !sceneRef.current) return;

    const rect = canvas.getBoundingClientRect();
    mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    // Check if clicking on a loaded model (with Shift key for model dragging)
    if (e.shiftKey && loadedModelsRef.current.length > 0) {
      raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current);

      const modelObjects = loadedModelsRef.current.map(m => m.object);
      const intersects = raycasterRef.current.intersectObjects(modelObjects, true);

      if (intersects.length > 0) {
        // Find the root model object
        let obj = intersects[0].object;
        while (obj.parent && !loadedModelsRef.current.find(m => m.object === obj)) {
          obj = obj.parent;
        }

        const modelInfo = loadedModelsRef.current.find(m => m.object === obj);
        if (modelInfo) {
          selectedObjectRef.current = modelInfo.object;
          setSelectedModelId(modelInfo.id);
          autoRotateRef.current = false;

          // Set drag plane at object's Y position
          dragPlaneRef.current.constant = -modelInfo.object.position.y;
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }
    }

    // Default: rotate scene
    isDraggingRef.current = true;
    autoRotateRef.current = false;
    lastMouseRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // If dragging a model
    if (selectedObjectRef.current && cameraRef.current) {
      const rect = canvas.getBoundingClientRect();
      mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current);

      const intersectPoint = new THREE.Vector3();
      raycasterRef.current.ray.intersectPlane(dragPlaneRef.current, intersectPoint);

      if (intersectPoint) {
        // Apply inverse of mainGroup rotation to get local position
        const mainGroup = sceneRef.current?.userData?.mainGroup;
        if (mainGroup) {
          const inverseMatrix = new THREE.Matrix4().copy(mainGroup.matrixWorld).invert();
          intersectPoint.applyMatrix4(inverseMatrix);
        }

        selectedObjectRef.current.position.x = intersectPoint.x;
        selectedObjectRef.current.position.z = intersectPoint.z;
      }
      return;
    }

    // Default: rotate scene
    if (!isDraggingRef.current) return;
    const deltaX = e.clientX - lastMouseRef.current.x;
    const deltaY = e.clientY - lastMouseRef.current.y;

    targetRotationRef.current.y += deltaX * 0.008;
    targetRotationRef.current.x = Math.max(-0.8, Math.min(0.8, targetRotationRef.current.x + deltaY * 0.008));

    lastMouseRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e) => {
    if (selectedObjectRef.current) {
      selectedObjectRef.current = null;
      setSelectedModelId(null);
    }

    isDraggingRef.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
    // Resume auto-rotate after 3 seconds
    setTimeout(() => {
      if (!isDraggingRef.current && !selectedObjectRef.current) autoRotateRef.current = true;
    }, 3000);
  };

  // Zoom with mouse wheel
  const handleWheel = useCallback((e) => {
    if (e.cancelable) {
      e.preventDefault();
    }
    const delta = e.deltaY > 0 ? 1.1 : 0.9;
    const newDistance = Math.max(5, Math.min(30, cameraDistanceRef.current * delta));
    cameraDistanceRef.current = newDistance;
    setCameraDistance(newDistance);

    if (cameraRef.current) {
      const direction = new THREE.Vector3();
      cameraRef.current.getWorldDirection(direction);
      cameraRef.current.position.set(0, 4, newDistance);
      cameraRef.current.lookAt(0, 0, 0);
    }
  }, []);

  // Move selected model up/down with arrow keys
  const handleKeyDown = useCallback((e) => {
    if (!selectedObjectRef.current) return;

    const moveSpeed = 0.2;
    switch (e.key) {
      case 'ArrowUp':
        selectedObjectRef.current.position.y += moveSpeed;
        break;
      case 'ArrowDown':
        selectedObjectRef.current.position.y -= moveSpeed;
        break;
      case 'ArrowLeft':
        selectedObjectRef.current.rotation.y -= 0.1;
        break;
      case 'ArrowRight':
        selectedObjectRef.current.rotation.y += 0.1;
        break;
      case 'Escape':
        selectedObjectRef.current = null;
        setSelectedModelId(null);
        break;
    }
  }, []);

  // Load 3D model from file
  const loadModel = useCallback((file) => {
    if (!sceneRef.current) return;

    setLoadingModel(true);
    const loader = new GLTFLoader();

    // Setup DRACO decoder for compressed models
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    loader.setDRACOLoader(dracoLoader);

    const url = URL.createObjectURL(file);

    loader.load(
      url,
      (gltf) => {
        const model = gltf.scene;

        // Calculate bounding box to center and scale the model
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());

        // Scale model to fit nicely in scene (max 2 units)
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = 2 / maxDim;
        model.scale.setScalar(scale);

        // Center the model
        model.position.x = -center.x * scale;
        model.position.y = -center.y * scale + 1;
        model.position.z = -center.z * scale + 3;

        // Enable shadows
        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        // Add to scene
        sceneRef.current.userData.mainGroup.add(model);

        // Track loaded model
        const modelInfo = { id: Date.now(), name: file.name, object: model };
        loadedModelsRef.current.push(modelInfo);
        setLoadedModels([...loadedModelsRef.current]);

        URL.revokeObjectURL(url);
        setLoadingModel(false);
      },
      (progress) => {
        console.log('Loading progress:', (progress.loaded / progress.total * 100).toFixed(0) + '%');
      },
      (error) => {
        console.error('Error loading model:', error);
        URL.revokeObjectURL(url);
        setLoadingModel(false);
      }
    );
  }, []);

  // Remove a loaded model
  const removeModel = useCallback((modelId) => {
    const modelIndex = loadedModelsRef.current.findIndex(m => m.id === modelId);
    if (modelIndex !== -1) {
      const model = loadedModelsRef.current[modelIndex];
      if (model.object && sceneRef.current?.userData?.mainGroup) {
        sceneRef.current.userData.mainGroup.remove(model.object);
        model.object.traverse((child) => {
          if (child.geometry) child.geometry.dispose();
          if (child.material) {
            if (Array.isArray(child.material)) {
              child.material.forEach(m => m.dispose());
            } else {
              child.material.dispose();
            }
          }
        });
      }
      loadedModelsRef.current.splice(modelIndex, 1);
      setLoadedModels([...loadedModelsRef.current]);
    }
  }, []);

  // Drag and drop handlers
  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files);
    const validFiles = files.filter(file =>
      file.name.endsWith('.glb') ||
      file.name.endsWith('.gltf')
    );

    if (validFiles.length > 0) {
      validFiles.forEach(file => loadModel(file));
    }
  }, [loadModel]);


  // Initialize scene
  useEffect(() => {
    if (canvasRef.current) {
      initScene(canvasRef.current);
    }
  }, [initScene]);

  // Setup wheel and keyboard event listeners
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      canvas.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleWheel, handleKeyDown]);

  // Utility functions
  const getMoistureColor = (level) => {
    if (level < 30) return '#ef4444';
    if (level < 50) return '#f59e0b';
    if (level < 70) return '#22c55e';
    return '#3b82f6';
  };

  const getMoistureStatus = (level) => {
    if (level < 30) return { text: 'Critique - Arroser!', icon: '🚨' };
    if (level < 50) return { text: 'Sec - A arroser bientot', icon: '💧' };
    if (level < 70) return { text: 'Optimal', icon: '✅' };
    return { text: 'Bien humide', icon: '💦' };
  };

  const handleMoveObject = (direction) => {
    const step = 1.0;
    switch (direction) {
      case 'up':
        targetPositionRef.current.y += step;
        break;
      case 'down':
        targetPositionRef.current.y -= step;
        break;
      case 'left':
        targetPositionRef.current.x -= step;
        break;
      case 'right':
        targetPositionRef.current.x += step;
        break;
      case 'reset':
        targetPositionRef.current = { x: 0, y: 0 };
        break;
      default:
        break;
    }
  };

  const status = getMoistureStatus(moistureLevel);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-4 md:p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-emerald-400 via-cyan-400 to-blue-400 bg-clip-text text-transparent mb-3">
            SmartPot IoT
          </h1>
          <p className="text-slate-400 text-lg">Capteur d'humidite intelligent - Projet DIY imprime 3D</p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* 3D Canvas with Drag & Drop */}
          <div className="xl:col-span-2">
            <div
              className={`bg-gradient-to-br from-slate-800/50 to-slate-900/50 rounded-3xl p-2 border shadow-2xl backdrop-blur relative transition-all duration-200 ${
                isDragging
                  ? 'border-cyan-400 bg-cyan-500/10'
                  : 'border-slate-700/50'
              }`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              {/* Drag overlay */}
              {isDragging && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/80 rounded-3xl">
                  <div className="text-center">
                    <div className="text-6xl mb-4">📦</div>
                    <p className="text-cyan-400 text-xl font-semibold">Deposez votre modele 3D ici</p>
                    <p className="text-slate-400 text-sm mt-2">Formats acceptes: .glb, .gltf</p>
                  </div>
                </div>
              )}

              {/* Loading indicator */}
              {loadingModel && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/80 rounded-3xl">
                  <div className="text-center">
                    <div className="animate-spin w-12 h-12 border-4 border-cyan-400 border-t-transparent rounded-full mx-auto mb-4"></div>
                    <p className="text-cyan-400 text-lg">Chargement du modele...</p>
                  </div>
                </div>
              )}

              <canvas
                ref={canvasRef}
                className="w-full aspect-video rounded-2xl cursor-grab active:cursor-grabbing"
                style={{ touchAction: 'none' }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
              />
              <div className="flex justify-center items-center gap-6 mt-4 text-sm text-slate-500">
                <span className="flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                  </svg>
                  Glisser pour pivoter
                </span>
                <span className="text-slate-600">|</span>
                <span className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${isDeepSleep ? 'bg-orange-500' : 'bg-emerald-500 animate-pulse'}`} />
                  {isDeepSleep ? 'Mode veille' : 'Actif'}
                </span>
                <span className="text-slate-600">|</span>
                <span className="flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  Glissez un fichier .glb/.gltf
                </span>
              </div>

              {/* Loaded models list */}
              {loadedModels.length > 0 && (
                <div className="mt-4 p-3 bg-slate-800/50 rounded-xl">
                  <h3 className="text-sm font-semibold text-slate-300 mb-2">Modeles charges ({loadedModels.length})</h3>
                  <p className="text-xs text-slate-500 mb-2">Shift+clic pour deplacer | Fleches pour ajuster</p>
                  <div className="space-y-2">
                    {loadedModels.map((model) => (
                      <div
                        key={model.id}
                        className={`flex items-center justify-between rounded-lg px-3 py-2 transition-all ${
                          selectedModelId === model.id
                            ? 'bg-cyan-600/30 border border-cyan-500/50'
                            : 'bg-slate-700/50'
                        }`}
                      >
                        <span className="text-sm text-slate-300 truncate flex-1">
                          {selectedModelId === model.id && <span className="text-cyan-400 mr-1">●</span>}
                          {model.name}
                        </span>
                        <button
                          onClick={() => removeModel(model.id)}
                          className="ml-2 text-red-400 hover:text-red-300 transition-colors"
                          title="Supprimer le modele"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 text-xs text-slate-500 space-y-1">
                    <p>↑↓ Monter/Descendre | ←→ Rotation</p>
                    <p>Molette: Zoom ({cameraDistance.toFixed(1)})</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Control Panel */}
          <div className="space-y-5">
            {/* Moisture Level Card */}
            <div className="bg-gradient-to-br from-slate-800/60 to-slate-900/60 rounded-2xl p-6 border border-slate-700/50 backdrop-blur shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-white flex items-center gap-3">
                  <span className="text-2xl">{status.icon}</span>
                  Humidite du sol
                </h2>
              </div>

              {/* Circular gauge */}
              <div className="flex justify-center mb-4">
                <div className="relative w-36 h-36">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle
                      cx="72"
                      cy="72"
                      r="60"
                      stroke="currentColor"
                      strokeWidth="12"
                      fill="none"
                      className="text-slate-700"
                    />
                    <circle
                      cx="72"
                      cy="72"
                      r="60"
                      stroke={getMoistureColor(moistureLevel)}
                      strokeWidth="12"
                      fill="none"
                      strokeDasharray={`${moistureLevel * 3.77} 377`}
                      strokeLinecap="round"
                      className="transition-all duration-300"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-bold text-white">{moistureLevel}</span>
                    <span className="text-slate-400 text-sm">%</span>
                  </div>
                </div>
              </div>

              <p className="text-center text-slate-300 mb-4">{status.text}</p>

              <input
                type="range"
                min="0"
                max="100"
                value={moistureLevel}
                onChange={(e) => setMoistureLevel(Number(e.target.value))}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, ${getMoistureColor(moistureLevel)} 0%, ${getMoistureColor(moistureLevel)} ${moistureLevel}%, #334155 ${moistureLevel}%, #334155 100%)`
                }}
              />

              {moistureLevel < 40 && (
                <div className="mt-4 p-3 bg-red-500/20 border border-red-500/30 rounded-xl">
                  <p className="text-red-400 text-sm flex items-center gap-2">
                    <span className="animate-pulse">💧</span>
                    Arrosage recommande!
                  </p>
                </div>
              )}
            </div>

            {/* Battery Card */}
            <div className="bg-gradient-to-br from-slate-800/60 to-slate-900/60 rounded-2xl p-6 border border-slate-700/50 backdrop-blur shadow-xl">
              <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-3">
                <span className="text-2xl">🔋</span>
                Batterie 18650
              </h2>

              <div className="flex items-center gap-3 mb-4">
                <div className="flex-1 h-10 bg-slate-700/50 rounded-xl overflow-hidden relative border border-slate-600/50">
                  <div
                    className="h-full transition-all duration-500 rounded-lg"
                    style={{
                      width: `${batteryLevel}%`,
                      background: batteryLevel > 50
                        ? 'linear-gradient(90deg, #22c55e, #4ade80)'
                        : batteryLevel > 20
                          ? 'linear-gradient(90deg, #f59e0b, #fbbf24)'
                          : 'linear-gradient(90deg, #ef4444, #f87171)'
                    }}
                  />
                  <span className="absolute inset-0 flex items-center justify-center text-white font-bold">
                    {batteryLevel}%
                  </span>
                </div>
                <div className="w-3 h-5 bg-slate-500 rounded-r-sm" />
              </div>

              <input
                type="range"
                min="0"
                max="100"
                value={batteryLevel}
                onChange={(e) => setBatteryLevel(Number(e.target.value))}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
              />

              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="bg-slate-800/50 rounded-lg p-3">
                  <p className="text-slate-400">Autonomie</p>
                  <p className="text-white font-semibold">~{Math.round(batteryLevel * 0.4)} jours</p>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-3">
                  <p className="text-slate-400">Voltage</p>
                  <p className="text-white font-semibold">{(3.0 + batteryLevel * 0.012).toFixed(2)}V</p>
                </div>
              </div>
            </div>

            {/* Water Pump Control Card */}
            <div className="bg-gradient-to-br from-blue-800/60 to-cyan-900/60 rounded-2xl p-6 border border-blue-700/50 backdrop-blur shadow-xl">
              <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-3">
                <span className="text-2xl">💧</span>
                Pompe à eau
              </h2>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Systeme d'arrosage</span>
                  <button
                    onClick={() => setPumpActive(!pumpActive)}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-300 ${
                      pumpActive
                        ? 'bg-blue-500/30 text-blue-300 border border-blue-500/50 shadow-blue-500/30 shadow-lg'
                        : 'bg-slate-700/50 text-slate-400 border border-slate-600/50'
                    }`}
                  >
                    {pumpActive ? '🌊 Actif' : '⏸️ Inactif'}
                  </button>
                </div>

                <div className="bg-slate-800/50 rounded-lg p-3">
                  <div className="flex justify-between text-slate-400 mb-2">
                    <span>Niveau d'eau</span>
                    <span className="text-white font-semibold">{waterLevel}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-500"
                      style={{ width: `${waterLevel}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex items-center justify-between bg-slate-800/50 rounded-lg p-3">
                    <span className="text-slate-400">Débit</span>
                    <span className="text-cyan-300 font-mono">{pumpActive ? '120 ml/h' : '0 ml/h'}</span>
                  </div>
                  <div className="flex items-center justify-between bg-slate-800/50 rounded-lg p-3">
                    <span className="text-slate-400">Pression</span>
                    <span className="text-cyan-300 font-mono">{pumpActive ? '0.8 bar' : '0 bar'}</span>
                  </div>
                </div>

                {pumpActive && (
                  <div className="p-3 bg-blue-500/20 border border-blue-500/30 rounded-xl">
                    <p className="text-blue-300 text-sm flex items-center gap-2">
                      <span className="animate-pulse">💧</span>
                      Arrosage automatique en cours...
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* ESP32 Status Card */}
            <div className="bg-gradient-to-br from-slate-800/60 to-slate-900/60 rounded-2xl p-6 border border-slate-700/50 backdrop-blur shadow-xl">
              <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-3">
                <span className="text-2xl">📡</span>
                ESP32-WROOM
              </h2>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Mode economie</span>
                  <button
                    onClick={() => setIsDeepSleep(!isDeepSleep)}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-300 ${
                      isDeepSleep
                        ? 'bg-orange-500/20 text-orange-400 border border-orange-500/40 shadow-orange-500/20 shadow-lg'
                        : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-emerald-500/20 shadow-lg'
                    }`}
                  >
                    {isDeepSleep ? '😴 Deep Sleep' : '⚡ Actif'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex items-center justify-between bg-slate-800/50 rounded-lg p-3">
                    <span className="text-slate-400">WiFi</span>
                    <span className={`flex items-center gap-1 ${isDeepSleep ? 'text-slate-500' : 'text-cyan-400'}`}>
                      <div className={`w-2 h-2 rounded-full ${isDeepSleep ? 'bg-slate-500' : 'bg-cyan-400 animate-pulse'}`} />
                      {isDeepSleep ? 'Off' : 'Connecte'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between bg-slate-800/50 rounded-lg p-3">
                    <span className="text-slate-400">Mesure</span>
                    <span className="text-slate-300">{isDeepSleep ? '55 min' : 'Live'}</span>
                  </div>
                </div>

                <div className="bg-slate-800/50 rounded-lg p-3 text-sm">
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Consommation</span>
                    <span className="text-white font-mono">{isDeepSleep ? '~10 µA' : '~80 mA'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Info Cards */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Wiring Diagram */}
          <div className="bg-gradient-to-br from-slate-800/60 to-slate-900/60 rounded-2xl p-6 border border-slate-700/50 backdrop-blur">
            <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-3">
              <span className="text-2xl">⚡</span>
              Schema de cablage
            </h2>
            <div className="bg-slate-900/70 rounded-xl p-4 font-mono text-sm overflow-x-auto">
              <pre className="text-slate-300">
{`ESP32          Sensor        18650
─────          ──────        ─────
3V3   ────────► VCC
GND   ────────► GND   ◄───── (-)
GPIO34 ◄─────── AOUT
VIN   ◄──────────────────────(+)

* Via module TP4056 pour charge USB`}
              </pre>
            </div>
          </div>

          {/* 3D Print Info */}
          <div className="bg-gradient-to-br from-emerald-900/30 to-cyan-900/30 rounded-2xl p-6 border border-emerald-700/30 backdrop-blur">
            <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-3">
              <span className="text-2xl">🖨️</span>
              Impression 3D
            </h2>
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <span className="text-emerald-400 font-bold">PLA</span>
                <p className="text-slate-300">Materiau recommande - biodegradable</p>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-cyan-400 font-bold">0.2mm</span>
                <p className="text-slate-300">Hauteur de couche pour bon rendu</p>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-blue-400 font-bold">15%</span>
                <p className="text-slate-300">Remplissage suffisant pour le boitier</p>
              </div>
              <div className="mt-4 p-3 bg-slate-800/50 rounded-xl">
                <p className="text-slate-400 text-xs">Fichiers STL disponibles sur GitHub</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MoistureSensorVisualization;
