import React, { useRef, useState, useEffect, useCallback } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// IndexedDB helper functions
const DB_NAME = 'SmartPot3D';
const DB_VERSION = 1;
const STORE_NAME = 'models';

const openDB = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'name' });
      }
    };
  });
};

const saveModelToDB = async (name, arrayBuffer, transforms) => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.put({ name, data: arrayBuffer, transforms, savedAt: new Date().toISOString() });
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

const getModelFromDB = async (name) => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(name);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

const getAllModelsFromDB = async () => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

const deleteModelFromDB = async (name) => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

const MoistureSensorVisualization = () => {
  const [loadedModels, setLoadedModels] = useState([]);
  const [loadedConfigs, setLoadedConfigs] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [loadingModel, setLoadingModel] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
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
  const cameraDistanceRef = useRef(12);
  const raycasterRef = useRef(new THREE.Raycaster());
  const mouseRef = useRef(new THREE.Vector2());
  const selectedObjectRef = useRef(null);
  const dragPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));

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
    const envTexture = pmremGenerator.fromScene(envScene, 0.04).texture;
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

    // Store reference (template supprimé - scène vide pour charger vos modèles)
    scene.userData = { mainGroup };

    // Mark scene as ready
    setSceneReady(true);
    console.log('Scene prete');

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

  // Load model from ArrayBuffer (internal)
  const loadModelFromBuffer = useCallback((arrayBuffer, fileName, savedTransforms = null) => {
    if (!sceneRef.current) return;

    const loader = new GLTFLoader();
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    loader.setDRACOLoader(dracoLoader);

    loader.parse(
      arrayBuffer,
      '',
      (gltf) => {
        const model = gltf.scene;

        // Apply saved transforms if available
        if (savedTransforms) {
          model.position.set(savedTransforms.position.x, savedTransforms.position.y, savedTransforms.position.z);
          model.rotation.set(savedTransforms.rotation.x, savedTransforms.rotation.y, savedTransforms.rotation.z);
          model.scale.set(savedTransforms.scale.x, savedTransforms.scale.y, savedTransforms.scale.z);
        } else {
          // Try localStorage config
          const configStr = localStorage.getItem('smartpot-models-config');
          let transformsApplied = false;

          if (configStr) {
            try {
              const config = JSON.parse(configStr);
              const modelConfig = config.models.find(m => m.name === fileName);
              if (modelConfig) {
                model.position.set(modelConfig.position.x, modelConfig.position.y, modelConfig.position.z);
                model.rotation.set(modelConfig.rotation.x, modelConfig.rotation.y, modelConfig.rotation.z);
                model.scale.set(modelConfig.scale.x, modelConfig.scale.y, modelConfig.scale.z);
                transformsApplied = true;
              }
            } catch (err) {
              console.error('Erreur application config:', err);
            }
          }

          if (!transformsApplied) {
            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z);
            const scale = 2 / maxDim;
            model.scale.setScalar(scale);
            model.position.x = -center.x * scale;
            model.position.y = -center.y * scale + 1;
            model.position.z = -center.z * scale + 3;
          }
        }

        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        sceneRef.current.userData.mainGroup.add(model);

        const modelInfo = { id: Date.now(), name: fileName, object: model };
        loadedModelsRef.current.push(modelInfo);
        setLoadedModels([...loadedModelsRef.current]);
        setLoadingModel(false);
      },
      (error) => {
        console.error('Erreur parsing modele:', error);
        setLoadingModel(false);
      }
    );
  }, []);

  // Load 3D model from file and save to IndexedDB
  const loadModel = useCallback((file) => {
    if (!sceneRef.current) {
      console.error('Scene non prete, impossible de charger le modele');
      return;
    }

    console.log('Chargement du modele:', file.name, 'taille:', file.size);
    setLoadingModel(true);

    const reader = new FileReader();
    reader.onload = async (e) => {
      const arrayBuffer = e.target.result;
      console.log('Fichier lu, taille ArrayBuffer:', arrayBuffer.byteLength);

      // Save to IndexedDB
      try {
        await saveModelToDB(file.name, arrayBuffer, null);
        console.log('Modele sauvegarde en IndexedDB:', file.name);
      } catch (err) {
        console.error('Erreur sauvegarde IndexedDB:', err);
      }

      // Load the model
      loadModelFromBuffer(arrayBuffer, file.name);
    };
    reader.onerror = (err) => {
      console.error('Erreur lecture fichier:', err);
      setLoadingModel(false);
    };
    reader.readAsArrayBuffer(file);
  }, [loadModelFromBuffer]);

  // Load all models from IndexedDB on startup
  const loadModelsFromDB = useCallback(async () => {
    if (!sceneRef.current) return;

    try {
      const storedModels = await getAllModelsFromDB();
      console.log('Modeles en IndexedDB:', storedModels.length);

      for (const stored of storedModels) {
        setLoadingModel(true);
        loadModelFromBuffer(stored.data, stored.name, stored.transforms);
      }
    } catch (err) {
      console.error('Erreur chargement IndexedDB:', err);
    }
  }, [loadModelFromBuffer]);

  // Update model transforms in IndexedDB when saving
  const updateModelInDB = useCallback(async (name, transforms) => {
    try {
      const stored = await getModelFromDB(name);
      if (stored) {
        await saveModelToDB(name, stored.data, transforms);
      }
    } catch (err) {
      console.error('Erreur update IndexedDB:', err);
    }
  }, []);

  // Remove a loaded model from scene (keeps in IndexedDB library)
  const removeModel = useCallback(async (modelId) => {
    const modelIndex = loadedModelsRef.current.findIndex(m => m.id === modelId);
    if (modelIndex !== -1) {
      const model = loadedModelsRef.current[modelIndex];

      // Note: On garde le modèle en IndexedDB pour pouvoir le recharger plus tard
      console.log('Modele retire de la scene (garde en IndexedDB):', model.name);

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

  // Permanently delete model from IndexedDB
  const deleteModelPermanently = useCallback(async (modelName) => {
    try {
      await deleteModelFromDB(modelName);
      console.log('Modele supprime definitivement de IndexedDB:', modelName);
    } catch (err) {
      console.error('Erreur suppression IndexedDB:', err);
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

    // Handle 3D model files
    const modelFiles = files.filter(file =>
      file.name.endsWith('.glb') ||
      file.name.endsWith('.gltf')
    );

    // Handle JSON config files
    const jsonFiles = files.filter(file => file.name.endsWith('.json'));

    if (modelFiles.length > 0) {
      modelFiles.forEach(file => loadModel(file));
    }

    if (jsonFiles.length > 0) {
      jsonFiles.forEach(file => {
        const reader = new FileReader();
        reader.onload = async (event) => {
          try {
            const config = JSON.parse(event.target.result);
            console.log('JSON chargé:', file.name, config);
            const configData = config.models ? config : { models: [], ...config };
            localStorage.setItem('smartpot-models-config', JSON.stringify(configData));
            setLoadedConfigs(prev => [...prev, { name: file.name, data: configData, id: Date.now() }]);

            // Recharger automatiquement les modèles depuis IndexedDB
            if (configData.models && configData.models.length > 0) {
              console.log('Rechargement des modeles depuis IndexedDB...');
              for (const modelConfig of configData.models) {
                try {
                  const stored = await getModelFromDB(modelConfig.name);
                  if (stored) {
                    console.log('Modele trouve en IndexedDB:', modelConfig.name);
                    setLoadingModel(true);
                    loadModelFromBuffer(stored.data, stored.name, {
                      position: modelConfig.position,
                      rotation: modelConfig.rotation,
                      scale: modelConfig.scale
                    });
                  } else {
                    console.warn('Modele non trouve en IndexedDB:', modelConfig.name);
                  }
                } catch (err) {
                  console.error('Erreur chargement modele:', modelConfig.name, err);
                }
              }
            }
          } catch (err) {
            console.error('Erreur lecture JSON:', err);
          }
        };
        reader.readAsText(file);
      });
    }
  }, [loadModel, loadModelFromBuffer]);

  // Save models configuration to JSON file and update IndexedDB
  const saveModelsToJSON = useCallback(async () => {
    const modelsData = loadedModelsRef.current.map(model => ({
      id: model.id,
      name: model.name,
      position: {
        x: model.object.position.x,
        y: model.object.position.y,
        z: model.object.position.z
      },
      rotation: {
        x: model.object.rotation.x,
        y: model.object.rotation.y,
        z: model.object.rotation.z
      },
      scale: {
        x: model.object.scale.x,
        y: model.object.scale.y,
        z: model.object.scale.z
      }
    }));

    // Update transforms in IndexedDB for each model
    for (const modelData of modelsData) {
      try {
        const stored = await getModelFromDB(modelData.name);
        if (stored) {
          await saveModelToDB(modelData.name, stored.data, {
            position: modelData.position,
            rotation: modelData.rotation,
            scale: modelData.scale
          });
        }
      } catch (err) {
        console.error('Erreur update IndexedDB:', err);
      }
    }

    const jsonData = JSON.stringify({ models: modelsData, savedAt: new Date().toISOString() }, null, 2);

    // Save to localStorage
    localStorage.setItem('smartpot-models', jsonData);

    // Download as file
    const blob = new Blob([jsonData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smartpot-models.json';
    a.click();
    URL.revokeObjectURL(url);

    console.log('Modeles sauvegardes avec transforms en IndexedDB');
  }, []);

  // Load models configuration from JSON file
  const loadModelsConfig = useCallback((configFile) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const config = JSON.parse(e.target.result);
        // Store config for later use when loading models
        localStorage.setItem('smartpot-models-config', JSON.stringify(config));
        alert(`Configuration chargée: ${config.models.length} modèle(s). Glissez maintenant les fichiers .glb/.gltf correspondants.`);
      } catch (err) {
        console.error('Erreur lecture JSON:', err);
        alert('Erreur: fichier JSON invalide');
      }
    };
    reader.readAsText(configFile);
  }, []);

  // Apply saved transforms to a model by name
  const applyStoredTransforms = useCallback((model, fileName) => {
    const configStr = localStorage.getItem('smartpot-models-config');
    if (!configStr) return false;

    try {
      const config = JSON.parse(configStr);
      const modelConfig = config.models.find(m => m.name === fileName);
      if (modelConfig) {
        model.position.set(modelConfig.position.x, modelConfig.position.y, modelConfig.position.z);
        model.rotation.set(modelConfig.rotation.x, modelConfig.rotation.y, modelConfig.rotation.z);
        model.scale.set(modelConfig.scale.x, modelConfig.scale.y, modelConfig.scale.z);
        return true;
      }
    } catch (err) {
      console.error('Erreur application transforms:', err);
    }
    return false;
  }, []);


  // Initialize scene
  useEffect(() => {
    if (canvasRef.current) {
      initScene(canvasRef.current);
    }
  }, [initScene]);

  // Load models from IndexedDB after scene is ready
  useEffect(() => {
    if (sceneReady) {
      console.log('Scene prete, chargement des modeles depuis IndexedDB...');
      loadModelsFromDB();
    }
  }, [sceneReady, loadModelsFromDB]);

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
                    <p className="text-cyan-400 text-xl font-semibold">Deposez vos fichiers ici</p>
                    <p className="text-slate-400 text-sm mt-2">.glb, .gltf (modeles) | .json (config)</p>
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

          {/* Configs Panel */}
          <div className="space-y-5">
            {/* Save Button */}
            <button
              onClick={saveModelsToJSON}
              disabled={loadedModels.length === 0}
              className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 disabled:from-slate-600 disabled:to-slate-600 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all duration-300 flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
              </svg>
              Sauvegarder config ({loadedModels.length} modele{loadedModels.length > 1 ? 's' : ''})
            </button>

            {/* Loaded Configs */}
            <div className="bg-gradient-to-br from-slate-800/60 to-slate-900/60 rounded-2xl p-6 border border-slate-700/50 backdrop-blur shadow-xl">
              <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-3">
                <svg className="w-6 h-6 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Configs JSON
              </h2>

              {loadedConfigs.length === 0 ? (
                <div className="text-center py-8 text-slate-400">
                  <p className="text-sm">Glissez un fichier .json pour charger une config</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {loadedConfigs.map((config) => (
                    <div
                      key={config.id}
                      className="flex items-center justify-between bg-slate-700/50 rounded-lg px-3 py-2"
                    >
                      <div className="flex-1">
                        <span className="text-sm text-slate-300">{config.name}</span>
                        <p className="text-xs text-slate-500">{config.data.models.length} modele(s)</p>
                      </div>
                      <button
                        onClick={() => {
                          localStorage.setItem('smartpot-models-config', JSON.stringify(config.data));
                          alert(`Config "${config.name}" active. Glissez les fichiers correspondants.`);
                        }}
                        className="px-3 py-1 text-xs bg-cyan-600/30 text-cyan-300 rounded-lg hover:bg-cyan-600/50 transition-colors"
                      >
                        Activer
                      </button>
                      <button
                        onClick={() => setLoadedConfigs(prev => prev.filter(c => c.id !== config.id))}
                        className="ml-2 text-red-400 hover:text-red-300 transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Instructions */}
            <div className="bg-gradient-to-br from-slate-800/60 to-slate-900/60 rounded-2xl p-6 border border-slate-700/50 backdrop-blur shadow-xl">
              <h2 className="text-lg font-semibold text-white mb-3">Instructions</h2>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>• Glissez des fichiers .glb/.gltf pour charger des modeles</li>
                <li>• Glissez un .json pour charger une config</li>
                <li>• Shift+clic pour deplacer un modele</li>
                <li>• Fleches pour ajuster la position</li>
                <li>• Molette pour zoomer</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MoistureSensorVisualization;
