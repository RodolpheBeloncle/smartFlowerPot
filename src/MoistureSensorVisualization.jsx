import React, { useRef, useState, useEffect, useCallback } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

// IoT Components Catalog with realistic configurations
const IOT_COMPONENTS = {
  sensors: {
    name: 'Capteurs',
    icon: '📡',
    items: [
      { id: 'moisture', name: 'Capteur humidité', color: 0x00bcd4, category: 'sensor' },
      { id: 'temperature', name: 'Capteur DHT22', color: 0xff5722, category: 'sensor' },
      { id: 'light', name: 'Capteur lumière LDR', color: 0xffeb3b, category: 'sensor' },
      { id: 'motion', name: 'Capteur PIR', color: 0x9c27b0, category: 'sensor' },
      { id: 'ph', name: 'Capteur pH', color: 0x4caf50, category: 'sensor' },
    ]
  },
  microcontrollers: {
    name: 'Microcontrôleurs',
    icon: '🔧',
    items: [
      { id: 'esp32', name: 'ESP32', color: 0x2196f3, category: 'mcu' },
      { id: 'arduino', name: 'Arduino Uno', color: 0x00796b, category: 'mcu' },
      { id: 'raspberry', name: 'Raspberry Pi', color: 0xc62828, category: 'mcu' },
      { id: 'adafruit-feather', name: 'Adafruit Feather', color: 0x7b1fa2, category: 'mcu' },
      { id: 'adafruit-qtpy', name: 'Adafruit QT Py', color: 0x512da8, category: 'mcu' },
    ]
  },
  actuators: {
    name: 'Actionneurs',
    icon: '⚡',
    items: [
      { id: 'pump', name: 'Pompe à eau', color: 0x03a9f4, category: 'actuator' },
      { id: 'relay', name: 'Module Relais', color: 0x607d8b, category: 'actuator' },
      { id: 'motor', name: 'Moteur DC', color: 0x795548, category: 'actuator' },
      { id: 'servo', name: 'Servomoteur SG90', color: 0xff9800, category: 'actuator' },
      { id: 'led-strip', name: 'LED Strip WS2812', color: 0xe91e63, category: 'actuator' },
    ]
  },
  power: {
    name: 'Alimentation',
    icon: '🔋',
    items: [
      { id: 'battery-li', name: 'Batterie 18650', color: 0x4caf50, category: 'power' },
      { id: 'solar-panel', name: 'Panneau solaire 5V', color: 0x1565c0, category: 'power' },
      { id: 'regulator', name: 'Buck Converter', color: 0x424242, category: 'power' },
      { id: 'usb-power', name: 'USB-C Power', color: 0xf44336, category: 'power' },
      { id: 'powerbank', name: 'Powerbank 10000mAh', color: 0x37474f, category: 'power' },
    ]
  }
};

// Create realistic PCB texture procedurally
const createPCBTexture = (color, width = 512, height = 512) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Base PCB color (green, blue, or black)
  ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, width, height);

  // Add copper traces pattern
  ctx.strokeStyle = '#c4a000';
  ctx.lineWidth = 2;
  for (let i = 0; i < 20; i++) {
    ctx.beginPath();
    ctx.moveTo(Math.random() * width, Math.random() * height);
    ctx.lineTo(Math.random() * width, Math.random() * height);
    ctx.stroke();
  }

  // Add solder pads
  ctx.fillStyle = '#d4af37';
  for (let i = 0; i < 30; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 4 + Math.random() * 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Add vias (small holes)
  ctx.fillStyle = '#1a1a1a';
  for (let i = 0; i < 15; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
};

// Create metallic texture for components
const createMetallicTexture = (baseColor, width = 256, height = 256) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Gradient for metallic look
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  const r = (baseColor >> 16) & 255;
  const g = (baseColor >> 8) & 255;
  const b = baseColor & 255;

  gradient.addColorStop(0, `rgb(${Math.min(255, r + 40)}, ${Math.min(255, g + 40)}, ${Math.min(255, b + 40)})`);
  gradient.addColorStop(0.5, `rgb(${r}, ${g}, ${b})`);
  gradient.addColorStop(1, `rgb(${Math.max(0, r - 30)}, ${Math.max(0, g - 30)}, ${Math.max(0, b - 30)})`);

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // Add noise for brushed metal effect
  for (let i = 0; i < 3000; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const brightness = Math.random() * 30 - 15;
    ctx.fillStyle = `rgba(${128 + brightness}, ${128 + brightness}, ${128 + brightness}, 0.1)`;
    ctx.fillRect(x, y, 1, 3);
  }

  return new THREE.CanvasTexture(canvas);
};

// Function to create realistic IoT component 3D mesh
const createIoTComponent = (componentDef) => {
  const group = new THREE.Group();
  const id = componentDef.id;
  const color = componentDef.color;

  // Create different detailed models based on component type
  switch(id) {
    // ===== SENSORS =====
    case 'moisture': {
      // Soil moisture sensor with probe
      const probeGroup = new THREE.Group();
      // Main probe body
      const probeGeo = new THREE.BoxGeometry(0.08, 0.6, 0.02);
      const probeMat = new THREE.MeshStandardMaterial({
        color: 0xc0c0c0,
        metalness: 0.9,
        roughness: 0.2
      });
      const probe1 = new THREE.Mesh(probeGeo, probeMat);
      probe1.position.set(-0.06, -0.1, 0);
      const probe2 = probe1.clone();
      probe2.position.set(0.06, -0.1, 0);
      probeGroup.add(probe1, probe2);

      // PCB header
      const pcbGeo = new THREE.BoxGeometry(0.25, 0.15, 0.02);
      const pcbMat = new THREE.MeshStandardMaterial({
        map: createPCBTexture(0x006400),
        roughness: 0.7,
        metalness: 0.1
      });
      const pcb = new THREE.Mesh(pcbGeo, pcbMat);
      pcb.position.y = 0.25;
      probeGroup.add(pcb);

      // Connector
      const connGeo = new THREE.BoxGeometry(0.12, 0.08, 0.04);
      const connMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
      const conn = new THREE.Mesh(connGeo, connMat);
      conn.position.set(0, 0.35, 0);
      probeGroup.add(conn);

      group.add(probeGroup);
      break;
    }

    case 'temperature': {
      // DHT22 sensor
      const bodyGeo = new THREE.BoxGeometry(0.25, 0.35, 0.1);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.3,
        metalness: 0.0
      });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      group.add(body);

      // Ventilation grille
      for (let i = 0; i < 4; i++) {
        const slotGeo = new THREE.BoxGeometry(0.18, 0.015, 0.02);
        const slotMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
        const slot = new THREE.Mesh(slotGeo, slotMat);
        slot.position.set(0, 0.08 - i * 0.04, 0.05);
        group.add(slot);
      }

      // Pins
      for (let i = 0; i < 4; i++) {
        const pinGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.1, 8);
        const pinMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.9, roughness: 0.2 });
        const pin = new THREE.Mesh(pinGeo, pinMat);
        pin.position.set(-0.075 + i * 0.05, -0.22, 0);
        group.add(pin);
      }
      break;
    }

    case 'light': {
      // LDR photoresistor on module
      const pcbGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.02, 32);
      const pcbMat = new THREE.MeshStandardMaterial({
        map: createPCBTexture(0x000080),
        roughness: 0.6
      });
      const pcb = new THREE.Mesh(pcbGeo, pcbMat);
      group.add(pcb);

      // LDR element (photoresistor)
      const ldrGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.03, 32);
      const ldrMat = new THREE.MeshStandardMaterial({
        color: 0xff6600,
        roughness: 0.4,
        metalness: 0.2,
        emissive: 0xff3300,
        emissiveIntensity: 0.2
      });
      const ldr = new THREE.Mesh(ldrGeo, ldrMat);
      ldr.position.y = 0.025;
      group.add(ldr);

      // Spiral pattern on LDR
      const spiralGeo = new THREE.TorusGeometry(0.03, 0.005, 8, 32);
      const spiralMat = new THREE.MeshStandardMaterial({ color: 0x8b4513 });
      const spiral = new THREE.Mesh(spiralGeo, spiralMat);
      spiral.rotation.x = Math.PI / 2;
      spiral.position.y = 0.04;
      group.add(spiral);
      break;
    }

    case 'motion': {
      // PIR motion sensor (dome style)
      const baseGeo = new THREE.CylinderGeometry(0.2, 0.22, 0.1, 32);
      const baseMat = new THREE.MeshStandardMaterial({
        color: 0xf5f5f5,
        roughness: 0.4
      });
      const base = new THREE.Mesh(baseGeo, baseMat);
      group.add(base);

      // Fresnel lens dome
      const domeGeo = new THREE.SphereGeometry(0.18, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
      const domeMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.1,
        metalness: 0.0,
        transparent: true,
        opacity: 0.7
      });
      const dome = new THREE.Mesh(domeGeo, domeMat);
      dome.position.y = 0.05;
      group.add(dome);

      // Inner sensor
      const sensorGeo = new THREE.BoxGeometry(0.08, 0.04, 0.08);
      const sensorMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
      const sensor = new THREE.Mesh(sensorGeo, sensorMat);
      sensor.position.y = 0.07;
      group.add(sensor);
      break;
    }

    case 'ph': {
      // pH sensor probe
      const probeGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.5, 16);
      const probeMat = new THREE.MeshStandardMaterial({
        color: 0x2a2a2a,
        roughness: 0.3,
        metalness: 0.4
      });
      const probe = new THREE.Mesh(probeGeo, probeMat);
      group.add(probe);

      // Glass tip
      const tipGeo = new THREE.SphereGeometry(0.035, 16, 16);
      const tipMat = new THREE.MeshStandardMaterial({
        color: 0x88ccff,
        transparent: true,
        opacity: 0.6,
        roughness: 0.1
      });
      const tip = new THREE.Mesh(tipGeo, tipMat);
      tip.position.y = -0.26;
      group.add(tip);

      // BNC connector
      const bncGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.08, 16);
      const bncMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.9, roughness: 0.2 });
      const bnc = new THREE.Mesh(bncGeo, bncMat);
      bnc.position.y = 0.29;
      group.add(bnc);
      break;
    }

    // ===== MICROCONTROLLERS =====
    case 'esp32': {
      // ESP32 DevKit
      const pcbGeo = new THREE.BoxGeometry(0.55, 0.05, 0.28);
      const pcbMat = new THREE.MeshStandardMaterial({
        map: createPCBTexture(0x000050),
        roughness: 0.6
      });
      const pcb = new THREE.Mesh(pcbGeo, pcbMat);
      group.add(pcb);

      // ESP32 chip (metal shield)
      const chipGeo = new THREE.BoxGeometry(0.25, 0.04, 0.18);
      const chipMat = new THREE.MeshStandardMaterial({
        map: createMetallicTexture(0x808080),
        metalness: 0.8,
        roughness: 0.3
      });
      const chip = new THREE.Mesh(chipGeo, chipMat);
      chip.position.set(0.05, 0.045, 0);
      group.add(chip);

      // USB-C connector
      const usbGeo = new THREE.BoxGeometry(0.09, 0.035, 0.08);
      const usbMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.9, roughness: 0.2 });
      const usb = new THREE.Mesh(usbGeo, usbMat);
      usb.position.set(-0.25, 0.02, 0);
      group.add(usb);

      // Pin headers
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 15; i++) {
          const pinGeo = new THREE.BoxGeometry(0.025, 0.08, 0.025);
          const pinMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.8, roughness: 0.3 });
          const pin = new THREE.Mesh(pinGeo, pinMat);
          pin.position.set(-0.22 + i * 0.033, -0.06, side * 0.11);
          group.add(pin);
        }
      }
      break;
    }

    case 'arduino': {
      // Arduino Uno style board
      const pcbGeo = new THREE.BoxGeometry(0.7, 0.05, 0.55);
      const pcbMat = new THREE.MeshStandardMaterial({
        map: createPCBTexture(0x006666),
        roughness: 0.6
      });
      const pcb = new THREE.Mesh(pcbGeo, pcbMat);
      group.add(pcb);

      // ATmega chip (DIP package)
      const chipGeo = new THREE.BoxGeometry(0.3, 0.05, 0.08);
      const chipMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 });
      const chip = new THREE.Mesh(chipGeo, chipMat);
      chip.position.set(0.05, 0.05, 0.1);
      group.add(chip);

      // USB-B connector
      const usbGeo = new THREE.BoxGeometry(0.12, 0.11, 0.12);
      const usbMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.8, roughness: 0.3 });
      const usb = new THREE.Mesh(usbGeo, usbMat);
      usb.position.set(-0.27, 0.06, -0.15);
      group.add(usb);

      // Power jack
      const jackGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.12, 16);
      const jackMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
      const jack = new THREE.Mesh(jackGeo, jackMat);
      jack.rotation.z = Math.PI / 2;
      jack.position.set(-0.27, 0.04, 0.15);
      group.add(jack);

      // Crystal oscillator
      const crystalGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.08, 8);
      const crystalMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.9 });
      const crystal = new THREE.Mesh(crystalGeo, crystalMat);
      crystal.rotation.x = Math.PI / 2;
      crystal.position.set(0.15, 0.04, -0.05);
      group.add(crystal);

      // Reset button
      const btnGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.02, 16);
      const btnMat = new THREE.MeshStandardMaterial({ color: 0xff0000 });
      const btn = new THREE.Mesh(btnGeo, btnMat);
      btn.position.set(-0.1, 0.04, -0.15);
      group.add(btn);
      break;
    }

    case 'raspberry': {
      // Raspberry Pi style board
      const pcbGeo = new THREE.BoxGeometry(0.85, 0.05, 0.56);
      const pcbMat = new THREE.MeshStandardMaterial({
        map: createPCBTexture(0x006600),
        roughness: 0.6
      });
      const pcb = new THREE.Mesh(pcbGeo, pcbMat);
      group.add(pcb);

      // SoC chip
      const socGeo = new THREE.BoxGeometry(0.15, 0.025, 0.15);
      const socMat = new THREE.MeshStandardMaterial({
        map: createMetallicTexture(0x505050),
        metalness: 0.6,
        roughness: 0.4
      });
      const soc = new THREE.Mesh(socGeo, socMat);
      soc.position.set(0, 0.04, 0);
      group.add(soc);

      // GPIO header (40 pins)
      const gpioGeo = new THREE.BoxGeometry(0.5, 0.08, 0.05);
      const gpioMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
      const gpio = new THREE.Mesh(gpioGeo, gpioMat);
      gpio.position.set(0, 0.06, 0.22);
      group.add(gpio);

      // USB ports
      for (let i = 0; i < 2; i++) {
        const usbGeo = new THREE.BoxGeometry(0.06, 0.08, 0.15);
        const usbMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.8 });
        const usb = new THREE.Mesh(usbGeo, usbMat);
        usb.position.set(0.42, 0.05, -0.12 + i * 0.18);
        group.add(usb);
      }

      // Ethernet port
      const ethGeo = new THREE.BoxGeometry(0.08, 0.13, 0.16);
      const ethMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.7 });
      const eth = new THREE.Mesh(ethGeo, ethMat);
      eth.position.set(0.42, 0.07, 0.15);
      group.add(eth);

      // HDMI port
      const hdmiGeo = new THREE.BoxGeometry(0.15, 0.06, 0.05);
      const hdmiMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.8 });
      const hdmi = new THREE.Mesh(hdmiGeo, hdmiMat);
      hdmi.position.set(-0.15, 0.02, -0.28);
      group.add(hdmi);
      break;
    }

    case 'adafruit-feather':
    case 'adafruit-qtpy': {
      // Compact development board
      const isQtpy = id === 'adafruit-qtpy';
      const w = isQtpy ? 0.22 : 0.5;
      const d = isQtpy ? 0.18 : 0.23;

      const pcbGeo = new THREE.BoxGeometry(w, 0.04, d);
      const pcbMat = new THREE.MeshStandardMaterial({
        map: createPCBTexture(0x1a0030),
        roughness: 0.6
      });
      const pcb = new THREE.Mesh(pcbGeo, pcbMat);
      group.add(pcb);

      // Main chip
      const chipGeo = new THREE.BoxGeometry(w * 0.4, 0.02, d * 0.5);
      const chipMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
      const chip = new THREE.Mesh(chipGeo, chipMat);
      chip.position.y = 0.03;
      group.add(chip);

      // USB-C
      const usbGeo = new THREE.BoxGeometry(0.09, 0.03, 0.07);
      const usbMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.9 });
      const usb = new THREE.Mesh(usbGeo, usbMat);
      usb.position.set(-w / 2 + 0.05, 0.015, 0);
      group.add(usb);

      // NeoPixel LED
      const ledGeo = new THREE.BoxGeometry(0.03, 0.015, 0.03);
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x00ff00,
        emissive: 0x00ff00,
        emissiveIntensity: 0.5
      });
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(w / 2 - 0.05, 0.03, 0);
      group.add(led);
      break;
    }

    // ===== ACTUATORS =====
    case 'pump': {
      // Mini water pump
      const bodyGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.25, 32);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x1a1a1a,
        roughness: 0.4,
        metalness: 0.3
      });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      group.add(body);

      // Inlet tube
      const inletGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.1, 16);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: 0x808080,
        metalness: 0.6,
        roughness: 0.3
      });
      const inlet = new THREE.Mesh(inletGeo, tubeMat);
      inlet.position.set(0, -0.17, 0);
      group.add(inlet);

      // Outlet tube
      const outletGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.08, 16);
      const outlet = new THREE.Mesh(outletGeo, tubeMat);
      outlet.rotation.z = Math.PI / 2;
      outlet.position.set(0.15, 0.05, 0);
      group.add(outlet);

      // Wire connections
      const wireGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.15, 8);
      const wireMat1 = new THREE.MeshStandardMaterial({ color: 0xff0000 });
      const wireMat2 = new THREE.MeshStandardMaterial({ color: 0x000000 });
      const wire1 = new THREE.Mesh(wireGeo, wireMat1);
      const wire2 = new THREE.Mesh(wireGeo, wireMat2);
      wire1.rotation.z = Math.PI / 2;
      wire2.rotation.z = Math.PI / 2;
      wire1.position.set(-0.18, 0.08, 0.03);
      wire2.position.set(-0.18, 0.08, -0.03);
      group.add(wire1, wire2);
      break;
    }

    case 'relay': {
      // Relay module
      const pcbGeo = new THREE.BoxGeometry(0.45, 0.04, 0.28);
      const pcbMat = new THREE.MeshStandardMaterial({
        map: createPCBTexture(0x000060),
        roughness: 0.6
      });
      const pcb = new THREE.Mesh(pcbGeo, pcbMat);
      group.add(pcb);

      // Relay body
      const relayGeo = new THREE.BoxGeometry(0.2, 0.16, 0.15);
      const relayMat = new THREE.MeshStandardMaterial({
        color: 0x0000aa,
        roughness: 0.5
      });
      const relay = new THREE.Mesh(relayGeo, relayMat);
      relay.position.set(0.08, 0.1, 0);
      group.add(relay);

      // Screw terminals
      for (let i = 0; i < 3; i++) {
        const termGeo = new THREE.BoxGeometry(0.06, 0.1, 0.08);
        const termMat = new THREE.MeshStandardMaterial({ color: 0x00aa00 });
        const term = new THREE.Mesh(termGeo, termMat);
        term.position.set(-0.15, 0.07, -0.08 + i * 0.08);
        group.add(term);
      }

      // Status LED
      const ledGeo = new THREE.SphereGeometry(0.015, 8, 8);
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0xff0000,
        emissive: 0xff0000,
        emissiveIntensity: 0.5
      });
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(-0.05, 0.04, 0.1);
      group.add(led);
      break;
    }

    case 'motor': {
      // DC motor with gearbox
      const motorGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.25, 32);
      const motorMat = new THREE.MeshStandardMaterial({
        map: createMetallicTexture(0x606060),
        metalness: 0.7,
        roughness: 0.3
      });
      const motor = new THREE.Mesh(motorGeo, motorMat);
      motor.rotation.z = Math.PI / 2;
      group.add(motor);

      // Gearbox
      const gearboxGeo = new THREE.BoxGeometry(0.08, 0.12, 0.12);
      const gearboxMat = new THREE.MeshStandardMaterial({
        color: 0xffd700,
        metalness: 0.6,
        roughness: 0.4
      });
      const gearbox = new THREE.Mesh(gearboxGeo, gearboxMat);
      gearbox.position.set(0.165, 0, 0);
      group.add(gearbox);

      // Shaft
      const shaftGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.1, 16);
      const shaftMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.9 });
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.set(0.26, 0, 0);
      group.add(shaft);

      // End cap
      const capGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.03, 32);
      const cap = new THREE.Mesh(capGeo, motorMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(-0.14, 0, 0);
      group.add(cap);
      break;
    }

    case 'servo': {
      // SG90 servo motor
      const bodyGeo = new THREE.BoxGeometry(0.23, 0.12, 0.12);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x0066cc,
        roughness: 0.5
      });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      group.add(body);

      // Mounting tabs
      const tabGeo = new THREE.BoxGeometry(0.32, 0.025, 0.025);
      const tabMat = new THREE.MeshStandardMaterial({ color: 0x0066cc });
      const tab = new THREE.Mesh(tabGeo, tabMat);
      tab.position.y = -0.05;
      group.add(tab);

      // Output gear
      const gearGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.04, 32);
      const gearMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.4
      });
      const gear = new THREE.Mesh(gearGeo, gearMat);
      gear.position.set(0.07, 0.08, 0);
      group.add(gear);

      // Servo horn
      const hornGeo = new THREE.BoxGeometry(0.08, 0.015, 0.02);
      const horn = new THREE.Mesh(hornGeo, gearMat);
      horn.position.set(0.07, 0.11, 0);
      group.add(horn);

      // Cable
      const cableGeo = new THREE.BoxGeometry(0.08, 0.025, 0.06);
      const cableMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
      const cable = new THREE.Mesh(cableGeo, cableMat);
      cable.position.set(-0.15, 0, 0);
      group.add(cable);
      break;
    }

    case 'led-strip': {
      // WS2812 LED strip segment
      const stripGeo = new THREE.BoxGeometry(0.6, 0.015, 0.1);
      const stripMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.5
      });
      const strip = new THREE.Mesh(stripGeo, stripMat);
      group.add(strip);

      // Individual LEDs
      const colors = [0xff0000, 0x00ff00, 0x0000ff, 0xffff00, 0xff00ff, 0x00ffff];
      for (let i = 0; i < 6; i++) {
        const ledGeo = new THREE.BoxGeometry(0.05, 0.02, 0.05);
        const ledMat = new THREE.MeshStandardMaterial({
          color: colors[i],
          emissive: colors[i],
          emissiveIntensity: 0.8
        });
        const led = new THREE.Mesh(ledGeo, ledMat);
        led.position.set(-0.25 + i * 0.1, 0.015, 0);
        group.add(led);
      }

      // Copper pads between LEDs
      for (let i = 0; i < 5; i++) {
        const padGeo = new THREE.BoxGeometry(0.04, 0.005, 0.08);
        const padMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.8 });
        const pad = new THREE.Mesh(padGeo, padMat);
        pad.position.set(-0.2 + i * 0.1, 0.01, 0);
        group.add(pad);
      }
      break;
    }

    // ===== POWER =====
    case 'battery-li': {
      // 18650 lithium battery
      const cellGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.65, 32);
      const cellMat = new THREE.MeshStandardMaterial({
        map: createMetallicTexture(0x2255aa),
        metalness: 0.4,
        roughness: 0.5
      });
      const cell = new THREE.Mesh(cellGeo, cellMat);
      cell.rotation.z = Math.PI / 2;
      group.add(cell);

      // Positive terminal (button top)
      const posGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.02, 16);
      const posMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.9 });
      const pos = new THREE.Mesh(posGeo, posMat);
      pos.rotation.z = Math.PI / 2;
      pos.position.x = 0.335;
      group.add(pos);

      // Negative terminal (flat)
      const negGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.01, 32);
      const neg = new THREE.Mesh(negGeo, posMat);
      neg.rotation.z = Math.PI / 2;
      neg.position.x = -0.33;
      group.add(neg);

      // Label band
      const labelGeo = new THREE.CylinderGeometry(0.092, 0.092, 0.3, 32, 1, true);
      const labelMat = new THREE.MeshStandardMaterial({
        color: 0x00aa00,
        side: THREE.DoubleSide
      });
      const label = new THREE.Mesh(labelGeo, labelMat);
      label.rotation.z = Math.PI / 2;
      group.add(label);
      break;
    }

    case 'solar-panel': {
      // Mini solar panel
      const frameGeo = new THREE.BoxGeometry(0.7, 0.04, 0.5);
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x404040,
        metalness: 0.6,
        roughness: 0.4
      });
      const frame = new THREE.Mesh(frameGeo, frameMat);
      group.add(frame);

      // Solar cells (dark blue with grid pattern)
      const cellGeo = new THREE.BoxGeometry(0.65, 0.01, 0.45);
      const cellMat = new THREE.MeshStandardMaterial({
        color: 0x000033,
        metalness: 0.3,
        roughness: 0.2
      });
      const cell = new THREE.Mesh(cellGeo, cellMat);
      cell.position.y = 0.025;
      group.add(cell);

      // Grid lines
      for (let i = 0; i < 8; i++) {
        const lineGeo = new THREE.BoxGeometry(0.002, 0.005, 0.45);
        const lineMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.8 });
        const line = new THREE.Mesh(lineGeo, lineMat);
        line.position.set(-0.28 + i * 0.08, 0.035, 0);
        group.add(line);
      }
      for (let i = 0; i < 6; i++) {
        const lineGeo = new THREE.BoxGeometry(0.65, 0.005, 0.002);
        const lineMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.8 });
        const line = new THREE.Mesh(lineGeo, lineMat);
        line.position.set(0, 0.035, -0.2 + i * 0.08);
        group.add(line);
      }

      // Junction box
      const jboxGeo = new THREE.BoxGeometry(0.15, 0.04, 0.08);
      const jbox = new THREE.Mesh(jboxGeo, frameMat);
      jbox.position.set(0, -0.04, 0.2);
      group.add(jbox);
      break;
    }

    case 'regulator': {
      // DC-DC Buck converter module
      const pcbGeo = new THREE.BoxGeometry(0.4, 0.04, 0.2);
      const pcbMat = new THREE.MeshStandardMaterial({
        map: createPCBTexture(0x001a00),
        roughness: 0.6
      });
      const pcb = new THREE.Mesh(pcbGeo, pcbMat);
      group.add(pcb);

      // Inductor (toroid)
      const inductorGeo = new THREE.TorusGeometry(0.05, 0.02, 8, 16);
      const inductorMat = new THREE.MeshStandardMaterial({
        color: 0x1a1a1a,
        roughness: 0.7
      });
      const inductor = new THREE.Mesh(inductorGeo, inductorMat);
      inductor.rotation.x = Math.PI / 2;
      inductor.position.set(0.1, 0.05, 0);
      group.add(inductor);

      // Capacitors
      for (let i = 0; i < 2; i++) {
        const capGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.08, 16);
        const capMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(-0.1 + i * 0.08, 0.06, 0.05);
        group.add(cap);
      }

      // Potentiometer
      const potGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.03, 16);
      const potMat = new THREE.MeshStandardMaterial({ color: 0x0066ff });
      const pot = new THREE.Mesh(potGeo, potMat);
      pot.position.set(-0.12, 0.04, -0.05);
      group.add(pot);

      // Screw terminals
      for (let i = 0; i < 2; i++) {
        const termGeo = new THREE.BoxGeometry(0.06, 0.05, 0.06);
        const termMat = new THREE.MeshStandardMaterial({ color: 0x00aa00 });
        const term = new THREE.Mesh(termGeo, termMat);
        term.position.set(-0.15 + i * 0.3, 0.04, 0);
        group.add(term);
      }
      break;
    }

    case 'usb-power': {
      // USB-C power delivery module
      const pcbGeo = new THREE.BoxGeometry(0.35, 0.04, 0.2);
      const pcbMat = new THREE.MeshStandardMaterial({
        map: createPCBTexture(0x300000),
        roughness: 0.6
      });
      const pcb = new THREE.Mesh(pcbGeo, pcbMat);
      group.add(pcb);

      // USB-C port
      const usbGeo = new THREE.BoxGeometry(0.09, 0.035, 0.08);
      const usbMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.9, roughness: 0.2 });
      const usb = new THREE.Mesh(usbGeo, usbMat);
      usb.position.set(-0.14, 0.02, 0);
      group.add(usb);

      // USB-C inner (black)
      const innerGeo = new THREE.BoxGeometry(0.06, 0.02, 0.05);
      const innerMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
      const inner = new THREE.Mesh(innerGeo, innerMat);
      inner.position.set(-0.14, 0.02, 0);
      group.add(inner);

      // Power IC
      const icGeo = new THREE.BoxGeometry(0.08, 0.02, 0.08);
      const icMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
      const ic = new THREE.Mesh(icGeo, icMat);
      ic.position.set(0.05, 0.03, 0);
      group.add(ic);

      // Output pins
      for (let i = 0; i < 4; i++) {
        const pinGeo = new THREE.BoxGeometry(0.025, 0.05, 0.025);
        const pinMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.8 });
        const pin = new THREE.Mesh(pinGeo, pinMat);
        pin.position.set(0.14, -0.04, -0.06 + i * 0.04);
        group.add(pin);
      }
      break;
    }

    case 'powerbank': {
      // Powerbank enclosure
      const bodyGeo = new THREE.BoxGeometry(0.65, 0.12, 0.3);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x2a2a2a,
        roughness: 0.3,
        metalness: 0.2
      });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      group.add(body);

      // USB-A ports
      for (let i = 0; i < 2; i++) {
        const usbGeo = new THREE.BoxGeometry(0.04, 0.06, 0.13);
        const usbMat = new THREE.MeshStandardMaterial({ color: 0x00aa00 });
        const usb = new THREE.Mesh(usbGeo, usbMat);
        usb.position.set(0.34, 0, -0.05 + i * 0.1);
        group.add(usb);
      }

      // USB-C port (input)
      const usbcGeo = new THREE.BoxGeometry(0.04, 0.035, 0.08);
      const usbcMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.8 });
      const usbc = new THREE.Mesh(usbcGeo, usbcMat);
      usbc.position.set(-0.34, 0, 0);
      group.add(usbc);

      // Power button
      const btnGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.01, 16);
      const btnMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.7 });
      const btn = new THREE.Mesh(btnGeo, btnMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(-0.2, 0, 0.155);
      group.add(btn);

      // LED indicators
      for (let i = 0; i < 4; i++) {
        const ledGeo = new THREE.BoxGeometry(0.02, 0.015, 0.01);
        const ledMat = new THREE.MeshStandardMaterial({
          color: i < 3 ? 0x00ff00 : 0x333333,
          emissive: i < 3 ? 0x00ff00 : 0x000000,
          emissiveIntensity: i < 3 ? 0.5 : 0
        });
        const led = new THREE.Mesh(ledGeo, ledMat);
        led.position.set(-0.05 + i * 0.04, 0, 0.155);
        group.add(led);
      }
      break;
    }

    default: {
      // Fallback: simple colored box with label
      const geo = new THREE.BoxGeometry(0.4, 0.2, 0.3);
      const mat = new THREE.MeshStandardMaterial({
        color: color,
        roughness: 0.5,
        metalness: 0.3
      });
      const mesh = new THREE.Mesh(geo, mat);
      group.add(mesh);
    }
  }

  // Enable shadows for all meshes in the group
  group.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  // Store component data
  group.userData = {
    type: 'iot-component',
    componentId: componentDef.id,
    componentType: componentDef.id,
    componentName: componentDef.name
  };

  return group;
};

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
  const [pendingTextures, setPendingTextures] = useState({}); // Pour stocker les textures en attente
  const loadedModelsRef = useRef([]);
  const textureLoaderRef = useRef(new THREE.TextureLoader());
  const [selectedModelId, setSelectedModelId] = useState(null);
  const [cameraDistance, setCameraDistance] = useState(12);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const canvasContainerRef = useRef(null);

  // IoT Components state
  const [iotComponents, setIotComponents] = useState([]);
  const iotComponentsRef = useRef([]);
  const [connections, setConnections] = useState([]);
  const connectionsRef = useRef([]);
  const [connectionMode, setConnectionMode] = useState(false);
  const [connectionStart, setConnectionStart] = useState(null);
  const connectionStartRef = useRef(null); // Sync ref for connection start
  const [selectedIotComponent, setSelectedIotComponent] = useState(null);
  const [expandedCategories, setExpandedCategories] = useState({
    sensors: true,
    microcontrollers: true,
    actuators: true,
    power: true
  });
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

      // Update connection cable positions when components move
      connectionsRef.current.forEach(conn => {
        const startComponent = iotComponentsRef.current.find(c => c.instanceId === conn.startId);
        const endComponent = iotComponentsRef.current.find(c => c.instanceId === conn.endId);

        if (startComponent && endComponent) {
          const connectionObject = conn.mesh || conn.line;
          if (connectionObject) {
            // Check if positions have changed
            const startPos = startComponent.object.position;
            const endPos = endComponent.object.position;

            // For mesh-based connections, update child positions
            if (conn.mesh && conn.mesh.children.length >= 3) {
              const cable = conn.mesh.children[0];
              const startSphere = conn.mesh.children[1];
              const endSphere = conn.mesh.children[2];

              // Update sphere positions
              startSphere.position.copy(startPos);
              endSphere.position.copy(endPos);

              // Recreate the cable curve if components moved significantly
              const lastStart = conn._lastStartPos;
              const lastEnd = conn._lastEndPos;
              const threshold = 0.01;

              if (!lastStart || !lastEnd ||
                  startPos.distanceTo(lastStart) > threshold ||
                  endPos.distanceTo(lastEnd) > threshold) {

                // Store current positions
                conn._lastStartPos = startPos.clone();
                conn._lastEndPos = endPos.clone();

                // Recreate cable geometry
                const direction = new THREE.Vector3().subVectors(endPos, startPos);
                const length = direction.length();
                const midPoint = new THREE.Vector3().addVectors(startPos, endPos).multiplyScalar(0.5);
                const sagAmount = Math.min(length * 0.15, 0.3);

                const curve = new THREE.QuadraticBezierCurve3(
                  startPos.clone(),
                  new THREE.Vector3(midPoint.x, midPoint.y - sagAmount, midPoint.z),
                  endPos.clone()
                );

                // Dispose old geometry and create new
                if (cable.geometry) cable.geometry.dispose();
                cable.geometry = new THREE.TubeGeometry(curve, 20, 0.02, 8, false);

                // Update spheres
                startSphere.position.copy(startPos);
                endSphere.position.copy(endPos);
              }
            }
            // For line-based connections (legacy)
            else if (conn.line && conn.line.geometry) {
              const positions = conn.line.geometry.attributes.position;
              positions.setXYZ(0, startPos.x, startPos.y, startPos.z);
              positions.setXYZ(1, endPos.x, endPos.y, endPos.z);
              positions.needsUpdate = true;
            }
          }
        }
      });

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

    raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current);

    // Check for IoT component clicks (always check if there are IoT components)
    if (iotComponentsRef.current.length > 0) {
      const iotObjects = iotComponentsRef.current.map(c => c.object);
      // Use recursive=true to detect clicks on child meshes within groups
      const iotIntersects = raycasterRef.current.intersectObjects(iotObjects, true);

      if (iotIntersects.length > 0) {
        // Find the parent IoT component group from the clicked mesh
        let clickedObject = iotIntersects[0].object;
        let componentInfo = null;

        // Traverse up to find the IoT component group
        while (clickedObject) {
          componentInfo = iotComponentsRef.current.find(c => c.object === clickedObject);
          if (componentInfo) break;
          clickedObject = clickedObject.parent;
        }

        if (componentInfo) {
          if (connectionMode) {
            // Connection mode: first click selects start, second click creates connection
            // Use ref for synchronous read (React state updates are async)
            if (!connectionStartRef.current) {
              connectionStartRef.current = componentInfo.instanceId;
              setConnectionStart(componentInfo.instanceId);
              setSelectedIotComponent(componentInfo.instanceId);
              console.log('Connection start:', componentInfo.name);
            } else if (connectionStartRef.current !== componentInfo.instanceId) {
              console.log('Connection end:', componentInfo.name);
              createConnection(connectionStartRef.current, componentInfo.instanceId);
              connectionStartRef.current = null;
              setConnectionStart(null);
              setSelectedIotComponent(null);
            }
            return;
          } else {
            // Normal click or Shift+click: select and drag IoT component
            selectedObjectRef.current = componentInfo.object;
            setSelectedIotComponent(componentInfo.instanceId);
            setSelectedModelId(null); // Deselect any loaded model
            autoRotateRef.current = false;
            dragPlaneRef.current.constant = -componentInfo.object.position.y;
            e.currentTarget.setPointerCapture(e.pointerId);
            return;
          }
        }
      }
    }

    // Check if clicking on a loaded model (simple click to select and drag)
    if (loadedModelsRef.current.length > 0) {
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
          setSelectedIotComponent(null); // Deselect any IoT component
          autoRotateRef.current = false;

          // Set drag plane at object's Y position
          dragPlaneRef.current.constant = -modelInfo.object.position.y;
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }
    }

    // Default: rotate scene (only if nothing was clicked)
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
      // Don't clear selectedIotComponent in connection mode
      if (!connectionMode) {
        setSelectedIotComponent(null);
      }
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
    const newDistance = Math.max(0.1, Math.min(100, cameraDistanceRef.current * delta));
    cameraDistanceRef.current = newDistance;
    setCameraDistance(newDistance);

    if (cameraRef.current) {
      const direction = new THREE.Vector3();
      cameraRef.current.getWorldDirection(direction);
      cameraRef.current.position.set(0, 4, newDistance);
      cameraRef.current.lookAt(0, 0, 0);
    }
  }, []);

  // Toggle fullscreen mode for canvas
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      canvasContainerRef.current?.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  }, []);

  // Listen for fullscreen change events
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
      // Resize renderer when entering/exiting fullscreen
      if (rendererRef.current && cameraRef.current && canvasContainerRef.current) {
        const width = canvasContainerRef.current.clientWidth;
        const height = canvasContainerRef.current.clientHeight;
        rendererRef.current.setSize(width, height);
        cameraRef.current.aspect = width / height;
        cameraRef.current.updateProjectionMatrix();
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Move selected model/IoT component with arrow keys and WASD
  const handleKeyDown = useCallback((e) => {
    if (!selectedObjectRef.current) return;

    const moveSpeed = 0.15;
    const rotSpeed = 0.1;

    switch (e.key) {
      // Arrow keys: Y position and Y rotation
      case 'ArrowUp':
        selectedObjectRef.current.position.y += moveSpeed;
        break;
      case 'ArrowDown':
        selectedObjectRef.current.position.y -= moveSpeed;
        break;
      case 'ArrowLeft':
        selectedObjectRef.current.rotation.y -= rotSpeed;
        break;
      case 'ArrowRight':
        selectedObjectRef.current.rotation.y += rotSpeed;
        break;
      // WASD: X and Z position
      case 'w':
      case 'W':
        selectedObjectRef.current.position.z -= moveSpeed;
        break;
      case 's':
      case 'S':
        selectedObjectRef.current.position.z += moveSpeed;
        break;
      case 'a':
      case 'A':
        selectedObjectRef.current.position.x -= moveSpeed;
        break;
      case 'd':
      case 'D':
        selectedObjectRef.current.position.x += moveSpeed;
        break;
      // Q/E: X rotation (tilt)
      case 'q':
      case 'Q':
        selectedObjectRef.current.rotation.x -= rotSpeed;
        break;
      case 'e':
      case 'E':
        selectedObjectRef.current.rotation.x += rotSpeed;
        break;
      case 'Escape':
        selectedObjectRef.current = null;
        setSelectedModelId(null);
        setSelectedIotComponent(null);
        setConnectionStart(null);
        break;
    }
  }, []);

  // Load model from ArrayBuffer (internal) - detecte le format automatiquement
  const loadModelFromBuffer = useCallback((arrayBuffer, fileName, savedTransforms = null) => {
    if (!sceneRef.current) return;

    // Detecter le format du fichier
    const ext = fileName.toLowerCase().split('.').pop();
    let format = 'glb';
    if (ext === 'fbx') format = 'fbx';
    else if (ext === 'obj') format = 'obj';
    else if (ext === 'gltf' || ext === 'glb') format = 'glb';

    console.log('loadModelFromBuffer:', fileName, 'format:', format);

    // Fonction commune pour finaliser le modele
    const finalizeModel = (model) => {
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

          const materials = Array.isArray(child.material) ? child.material : [child.material];
          materials.forEach(material => {
            if (material) {
              if (material.map) {
                material.map.colorSpace = THREE.SRGBColorSpace;
                material.map.needsUpdate = true;
              }
              if (material.emissiveMap) {
                material.emissiveMap.colorSpace = THREE.SRGBColorSpace;
                material.emissiveMap.needsUpdate = true;
              }
              if (material.normalMap) {
                material.normalMap.colorSpace = THREE.LinearSRGBColorSpace;
              }
              if (material.roughnessMap) {
                material.roughnessMap.colorSpace = THREE.LinearSRGBColorSpace;
              }
              if (material.metalnessMap) {
                material.metalnessMap.colorSpace = THREE.LinearSRGBColorSpace;
              }
              if (material.aoMap) {
                material.aoMap.colorSpace = THREE.LinearSRGBColorSpace;
              }
              material.needsUpdate = true;
            }
          });
        }
      });

      sceneRef.current.userData.mainGroup.add(model);

      const modelInfo = { id: Date.now(), name: fileName, object: model, format: format };
      loadedModelsRef.current.push(modelInfo);
      setLoadedModels([...loadedModelsRef.current]);
      setLoadingModel(false);
    };

    // Charger selon le format
    if (format === 'fbx') {
      try {
        const fbxLoader = new FBXLoader();
        const model = fbxLoader.parse(arrayBuffer, '');
        finalizeModel(model);
      } catch (error) {
        console.error('Erreur parsing FBX:', error);
        setLoadingModel(false);
      }
    } else if (format === 'obj') {
      try {
        const decoder = new TextDecoder();
        const objText = decoder.decode(arrayBuffer);
        const objLoader = new OBJLoader();
        const model = objLoader.parse(objText);
        finalizeModel(model);
      } catch (error) {
        console.error('Erreur parsing OBJ:', error);
        setLoadingModel(false);
      }
    } else {
      // GLB/GLTF
      const loader = new GLTFLoader();
      const dracoLoader = new DRACOLoader();
      dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
      loader.setDRACOLoader(dracoLoader);

      loader.parse(
        arrayBuffer,
        '',
        (gltf) => {
          finalizeModel(gltf.scene);
        },
        (error) => {
          console.error('Erreur parsing GLB/GLTF:', error);
          setLoadingModel(false);
        }
      );
    }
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

  // Remove a loaded model from scene AND from IndexedDB
  const removeModel = useCallback(async (modelId) => {
    const modelIndex = loadedModelsRef.current.findIndex(m => m.id === modelId);
    if (modelIndex !== -1) {
      const model = loadedModelsRef.current[modelIndex];

      // Supprimer de IndexedDB
      try {
        await deleteModelFromDB(model.name);
        console.log('Modele supprime de IndexedDB:', model.name);
      } catch (err) {
        console.error('Erreur suppression IndexedDB:', err);
      }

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

  // ===== IoT COMPONENTS FUNCTIONS =====

  // Add IoT component to scene
  const addIotComponent = useCallback((componentDef) => {
    if (!sceneRef.current?.userData?.mainGroup) return;

    const mesh = createIoTComponent(componentDef);
    const instanceId = `iot-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    mesh.userData.instanceId = instanceId;

    // Position component at center with slight offset for each new one
    const offset = iotComponentsRef.current.length * 0.8;
    mesh.position.set(offset - 2, 0, 0);

    sceneRef.current.userData.mainGroup.add(mesh);

    const componentInfo = {
      instanceId,
      type: componentDef.id,
      name: componentDef.name,
      color: componentDef.color,
      object: mesh
    };

    iotComponentsRef.current.push(componentInfo);
    setIotComponents([...iotComponentsRef.current]);

    console.log('IoT component added:', componentDef.name);
  }, []);

  // Remove IoT component from scene
  const removeIotComponent = useCallback((instanceId) => {
    const componentIndex = iotComponentsRef.current.findIndex(c => c.instanceId === instanceId);
    if (componentIndex !== -1) {
      const component = iotComponentsRef.current[componentIndex];

      // Remove associated connections
      const connectionsToRemove = connectionsRef.current.filter(
        conn => conn.startId === instanceId || conn.endId === instanceId
      );
      connectionsToRemove.forEach(conn => {
        const connectionObject = conn.mesh || conn.line;
        if (connectionObject && sceneRef.current?.userData?.mainGroup) {
          sceneRef.current.userData.mainGroup.remove(connectionObject);
          // Dispose all geometries and materials in the group/object
          connectionObject.traverse((child) => {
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
      });
      connectionsRef.current = connectionsRef.current.filter(
        conn => conn.startId !== instanceId && conn.endId !== instanceId
      );
      setConnections([...connectionsRef.current]);

      // Remove component (now a Group, not a simple Mesh)
      if (component.object && sceneRef.current?.userData?.mainGroup) {
        sceneRef.current.userData.mainGroup.remove(component.object);
        // Dispose all children geometries and materials
        component.object.traverse((child) => {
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

      iotComponentsRef.current.splice(componentIndex, 1);
      setIotComponents([...iotComponentsRef.current]);

      // Clear selection if this component was selected
      if (selectedIotComponent === instanceId) {
        setSelectedIotComponent(null);
      }
      if (connectionStart === instanceId || connectionStartRef.current === instanceId) {
        connectionStartRef.current = null;
        setConnectionStart(null);
      }

      console.log('IoT component removed:', component.name);
    }
  }, [selectedIotComponent, connectionStart]);

  // Create a cable/wire mesh between two points
  const createCableMesh = useCallback((startPos, endPos) => {
    const direction = new THREE.Vector3().subVectors(endPos, startPos);
    const length = direction.length();
    const midPoint = new THREE.Vector3().addVectors(startPos, endPos).multiplyScalar(0.5);

    // Create a curved path for the cable (slight sag)
    const sagAmount = Math.min(length * 0.15, 0.3);
    const curve = new THREE.QuadraticBezierCurve3(
      startPos.clone(),
      new THREE.Vector3(midPoint.x, midPoint.y - sagAmount, midPoint.z),
      endPos.clone()
    );

    // Create tube geometry along the curve
    const tubeGeometry = new THREE.TubeGeometry(curve, 20, 0.02, 8, false);
    const tubeMaterial = new THREE.MeshStandardMaterial({
      color: 0x00ff88,
      roughness: 0.6,
      metalness: 0.3,
      emissive: 0x004422,
      emissiveIntensity: 0.3
    });

    const cable = new THREE.Mesh(tubeGeometry, tubeMaterial);
    cable.castShadow = true;

    // Add small spheres at connection points
    const sphereGeo = new THREE.SphereGeometry(0.04, 8, 8);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: 0x00ff88,
      emissive: 0x00ff88,
      emissiveIntensity: 0.5
    });

    const startSphere = new THREE.Mesh(sphereGeo, sphereMat);
    startSphere.position.copy(startPos);

    const endSphere = new THREE.Mesh(sphereGeo, sphereMat);
    endSphere.position.copy(endPos);

    // Group all parts
    const connectionGroup = new THREE.Group();
    connectionGroup.add(cable);
    connectionGroup.add(startSphere);
    connectionGroup.add(endSphere);

    return connectionGroup;
  }, []);

  // Create connection between two IoT components
  const createConnection = useCallback((startId, endId) => {
    if (startId === endId) return;

    // Check if connection already exists
    const existingConnection = connectionsRef.current.find(
      conn => (conn.startId === startId && conn.endId === endId) ||
              (conn.startId === endId && conn.endId === startId)
    );
    if (existingConnection) {
      console.log('Connection already exists');
      return;
    }

    const startComponent = iotComponentsRef.current.find(c => c.instanceId === startId);
    const endComponent = iotComponentsRef.current.find(c => c.instanceId === endId);

    if (!startComponent || !endComponent) return;

    // Create cable mesh
    const connectionMesh = createCableMesh(
      startComponent.object.position.clone(),
      endComponent.object.position.clone()
    );
    connectionMesh.userData = { type: 'connection', startId, endId };

    sceneRef.current.userData.mainGroup.add(connectionMesh);

    const connectionInfo = {
      id: `conn-${Date.now()}`,
      startId,
      endId,
      startName: startComponent.name,
      endName: endComponent.name,
      mesh: connectionMesh
    };

    connectionsRef.current.push(connectionInfo);
    setConnections([...connectionsRef.current]);

    console.log('Connection created:', startComponent.name, '→', endComponent.name);
  }, [createCableMesh]);

  // Remove connection
  const removeConnection = useCallback((connectionId) => {
    const connectionIndex = connectionsRef.current.findIndex(c => c.id === connectionId);
    if (connectionIndex !== -1) {
      const connection = connectionsRef.current[connectionIndex];

      // Remove mesh (new format) or line (old format)
      const connectionObject = connection.mesh || connection.line;
      if (connectionObject && sceneRef.current?.userData?.mainGroup) {
        sceneRef.current.userData.mainGroup.remove(connectionObject);
        // Dispose all geometries and materials in the group
        connectionObject.traverse((child) => {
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

      connectionsRef.current.splice(connectionIndex, 1);
      setConnections([...connectionsRef.current]);

      console.log('Connection removed');
    }
  }, []);

  // Update connection lines positions (called in animation loop)
  const updateConnectionLines = useCallback(() => {
    connectionsRef.current.forEach(conn => {
      const startComponent = iotComponentsRef.current.find(c => c.instanceId === conn.startId);
      const endComponent = iotComponentsRef.current.find(c => c.instanceId === conn.endId);

      if (startComponent && endComponent && conn.line) {
        const positions = conn.line.geometry.attributes.position;
        positions.setXYZ(0, startComponent.object.position.x, startComponent.object.position.y, startComponent.object.position.z);
        positions.setXYZ(1, endComponent.object.position.x, endComponent.object.position.y, endComponent.object.position.z);
        positions.needsUpdate = true;
      }
    });
  }, []);

  // Toggle category expansion
  const toggleCategory = useCallback((categoryKey) => {
    setExpandedCategories(prev => ({
      ...prev,
      [categoryKey]: !prev[categoryKey]
    }));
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

  // Generer des UV automatiques pour un mesh (projection box)
  const generateBoxUVs = useCallback((geometry) => {
    if (!geometry.attributes.position) return;

    const positions = geometry.attributes.position;
    const uvs = new Float32Array(positions.count * 2);
    const normal = new THREE.Vector3();
    const pos = new THREE.Vector3();

    // Calculer la bounding box pour normaliser les UVs
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    const size = new THREE.Vector3();
    box.getSize(size);

    for (let i = 0; i < positions.count; i++) {
      pos.fromBufferAttribute(positions, i);

      // Normaliser la position dans [0, 1]
      const nx = (pos.x - box.min.x) / size.x;
      const ny = (pos.y - box.min.y) / size.y;
      const nz = (pos.z - box.min.z) / size.z;

      // Projection basee sur la face dominante (simplifie)
      // Utiliser XY, XZ ou YZ selon la normale
      if (geometry.attributes.normal) {
        normal.fromBufferAttribute(geometry.attributes.normal, i);
        const absX = Math.abs(normal.x);
        const absY = Math.abs(normal.y);
        const absZ = Math.abs(normal.z);

        if (absX >= absY && absX >= absZ) {
          uvs[i * 2] = nz;
          uvs[i * 2 + 1] = ny;
        } else if (absY >= absX && absY >= absZ) {
          uvs[i * 2] = nx;
          uvs[i * 2 + 1] = nz;
        } else {
          uvs[i * 2] = nx;
          uvs[i * 2 + 1] = ny;
        }
      } else {
        // Fallback: projection XY
        uvs[i * 2] = nx;
        uvs[i * 2 + 1] = ny;
      }
    }

    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.attributes.uv.needsUpdate = true;
  }, []);

  // Fonction pour appliquer une texture a un modele
  // flipY: true pour OBJ/FBX, false pour GLB/GLTF
  const applyTextureToModel = useCallback((textureFile, modelObject, flipY = true) => {
    if (!modelObject) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      textureLoaderRef.current.load(dataUrl, (loadedTexture) => {
        // Configuration de la texture
        loadedTexture.colorSpace = THREE.SRGBColorSpace;
        loadedTexture.flipY = flipY; // true pour OBJ/FBX, false pour GLB/GLTF
        // RepeatWrapping pour les textures qui doivent se repeter
        loadedTexture.wrapS = THREE.RepeatWrapping;
        loadedTexture.wrapT = THREE.RepeatWrapping;
        loadedTexture.minFilter = THREE.LinearMipmapLinearFilter;
        loadedTexture.magFilter = THREE.LinearFilter;
        loadedTexture.generateMipmaps = true;
        // Anisotropie max pour ameliorer la qualite des textures vues en angle
        if (rendererRef.current) {
          loadedTexture.anisotropy = rendererRef.current.capabilities.getMaxAnisotropy();
        }
        loadedTexture.needsUpdate = true;

        modelObject.traverse((child) => {
          if (child.isMesh && child.material) {
            // Verifier si le mesh a des UVs, sinon les generer
            if (!child.geometry.attributes.uv) {
              console.log('Mesh sans UVs detecte, generation automatique...', child.name);
              child.geometry.computeVertexNormals();
              generateBoxUVs(child.geometry);
            }

            // Pour les aoMap, on a besoin de uv2 (second UV channel)
            if (!child.geometry.attributes.uv2 && child.geometry.attributes.uv) {
              child.geometry.setAttribute('uv2', child.geometry.attributes.uv);
            }

            const materials = Array.isArray(child.material) ? child.material : [child.material];
            materials.forEach(material => {
              // Detecter le type de texture par le nom du fichier
              const fileName = textureFile.name.toLowerCase();

              if (fileName.includes('normal')) {
                material.normalMap = loadedTexture.clone();
                material.normalMap.colorSpace = THREE.LinearSRGBColorSpace;
                material.normalScale = new THREE.Vector2(1, 1);
              } else if (fileName.includes('rough')) {
                material.roughnessMap = loadedTexture.clone();
                material.roughnessMap.colorSpace = THREE.LinearSRGBColorSpace;
                material.roughness = 1.0; // Utiliser la map
              } else if (fileName.includes('metal')) {
                material.metalnessMap = loadedTexture.clone();
                material.metalnessMap.colorSpace = THREE.LinearSRGBColorSpace;
                material.metalness = 1.0; // Utiliser la map
              } else if (fileName.includes('ao') || fileName.includes('occlusion')) {
                material.aoMap = loadedTexture.clone();
                material.aoMap.colorSpace = THREE.LinearSRGBColorSpace;
                material.aoMapIntensity = 1.0;
              } else if (fileName.includes('emissive') || fileName.includes('emission')) {
                material.emissiveMap = loadedTexture.clone();
                material.emissive = new THREE.Color(0xffffff);
                material.emissiveIntensity = 1.0;
              } else {
                // Par defaut, c'est la texture de base (albedo/diffuse)
                material.map = loadedTexture.clone();
              }
              material.needsUpdate = true;
            });
          }
        });

        console.log('Texture appliquee:', textureFile.name, 'flipY:', loadedTexture.flipY);
      });
    };
    reader.readAsDataURL(textureFile);
  }, [generateBoxUVs]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files);

    // Handle GLB/GLTF model files
    const glbFiles = files.filter(file =>
      file.name.endsWith('.glb') ||
      file.name.endsWith('.gltf')
    );

    // Handle OBJ files
    const objFiles = files.filter(file => file.name.endsWith('.obj'));

    // Handle MTL files
    const mtlFiles = files.filter(file => file.name.endsWith('.mtl'));

    // Handle FBX files
    const fbxFiles = files.filter(file => file.name.endsWith('.fbx'));

    // Handle JSON config files
    const jsonFiles = files.filter(file => file.name.endsWith('.json'));

    // Handle texture files (images)
    const textureFiles = files.filter(file =>
      file.name.match(/\.(png|jpg|jpeg|webp|tga|bmp)$/i)
    );

    // Fonction pour extraire l'identifiant du fichier (ex: "n" de "character-n.glb" ou "texture-n.png")
    const extractId = (filename) => {
      const match = filename.match(/[-_]([a-z0-9]+)\.(glb|gltf|obj|mtl|png|jpg|jpeg|webp)$/i);
      return match ? match[1].toLowerCase() : null;
    };

    // Fonction pour extraire le nom de base (sans extension)
    const getBaseName = (filename) => {
      return filename.replace(/\.[^.]+$/, '');
    };

    // Creer des maps pour associer les fichiers
    const textureMap = {};
    const textureByName = {};
    textureFiles.forEach(file => {
      const id = extractId(file.name);
      if (id) {
        textureMap[id] = file;
      }
      textureByName[file.name.toLowerCase()] = file;
    });

    const mtlMap = {};
    mtlFiles.forEach(file => {
      const baseName = getBaseName(file.name);
      mtlMap[baseName.toLowerCase()] = file;
    });

    // ========== CHARGER LES FICHIERS OBJ + MTL ==========
    if (objFiles.length > 0) {
      objFiles.forEach(objFile => {
        const baseName = getBaseName(objFile.name);
        const mtlFile = mtlMap[baseName.toLowerCase()];
        const modelId = extractId(objFile.name);

        setLoadingModel(true);

        // Lire le fichier OBJ
        const objReader = new FileReader();
        objReader.onload = async (objEvent) => {
          const objText = objEvent.target.result;

          // Fonction pour finaliser le chargement du modele OBJ
          const finalizeObjModel = (materials) => {
            const objLoader = new OBJLoader();
            if (materials) {
              objLoader.setMaterials(materials);
            }

            const model = objLoader.parse(objText);

            // Positionner le modele
            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z);
            const scale = 2 / maxDim;
            model.scale.setScalar(scale);
            model.position.x = -center.x * scale;
            model.position.y = -center.y * scale + 1;
            model.position.z = -center.z * scale + 3;

            // Configurer les ombres et les materiaux
            model.traverse((child) => {
              if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;

                // Ameliorer la qualite des textures
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                mats.forEach(mat => {
                  if (mat.map) {
                    mat.map.minFilter = THREE.LinearMipmapLinearFilter;
                    mat.map.magFilter = THREE.LinearFilter;
                    mat.map.anisotropy = rendererRef.current?.capabilities?.getMaxAnisotropy() || 1;
                    mat.map.colorSpace = THREE.SRGBColorSpace;
                    mat.map.needsUpdate = true;
                  }
                  mat.needsUpdate = true;
                });
              }
            });

            sceneRef.current.userData.mainGroup.add(model);

            // format: 'obj' pour savoir quel flipY utiliser plus tard
            const modelInfo = { id: Date.now(), name: objFile.name, object: model, format: 'obj' };
            loadedModelsRef.current.push(modelInfo);
            setLoadedModels([...loadedModelsRef.current]);
            setLoadingModel(false);

            // Sauvegarder en IndexedDB (on sauvegarde le texte OBJ)
            const encoder = new TextEncoder();
            saveModelToDB(objFile.name, encoder.encode(objText).buffer, null).catch(console.error);

            console.log('Modele OBJ charge:', objFile.name);
          };

          // Si on a un fichier MTL correspondant
          if (mtlFile) {
            const mtlReader = new FileReader();
            mtlReader.onload = (mtlEvent) => {
              const mtlText = mtlEvent.target.result;

              // Parser le MTL pour trouver les textures referencees
              const mtlLoader = new MTLLoader();

              // Creer un gestionnaire de ressources pour les textures droppees
              const resourceManager = {
                textures: {},
                loadTexture: function(url, onLoad) {
                  const textureName = url.split('/').pop().toLowerCase();
                  const textureFile = textureByName[textureName];

                  if (textureFile) {
                    const texReader = new FileReader();
                    texReader.onload = (texEvent) => {
                      const texLoader = new THREE.TextureLoader();
                      texLoader.load(texEvent.target.result, (texture) => {
                        texture.colorSpace = THREE.SRGBColorSpace;
                        texture.flipY = true; // OBJ utilise flipY = true
                        texture.minFilter = THREE.LinearMipmapLinearFilter;
                        texture.magFilter = THREE.LinearFilter;
                        texture.needsUpdate = true;
                        if (onLoad) onLoad(texture);
                      });
                    };
                    texReader.readAsDataURL(textureFile);
                  } else {
                    console.warn('Texture non trouvee:', textureName);
                    if (onLoad) onLoad(null);
                  }
                }
              };

              // Parser le MTL manuellement et charger les textures
              const materials = mtlLoader.parse(mtlText, '');

              // Charger les textures pour chaque materiau
              let texturesLoaded = 0;
              let texturesToLoad = 0;

              // Compter les textures a charger
              for (const matName in materials.materialsInfo) {
                const matInfo = materials.materialsInfo[matName];
                if (matInfo.map_kd) texturesToLoad++;
              }

              if (texturesToLoad === 0) {
                materials.preload();
                finalizeObjModel(materials);
                return;
              }

              // Charger chaque texture
              for (const matName in materials.materialsInfo) {
                const matInfo = materials.materialsInfo[matName];
                if (matInfo.map_kd) {
                  const texturePath = matInfo.map_kd;
                  const textureName = texturePath.split('/').pop().toLowerCase();
                  const textureFile = textureByName[textureName];

                  if (textureFile) {
                    const texReader = new FileReader();
                    texReader.onload = (texEvent) => {
                      const texLoader = new THREE.TextureLoader();
                      texLoader.load(texEvent.target.result, (texture) => {
                        texture.colorSpace = THREE.SRGBColorSpace;
                        texture.flipY = true;
                        texture.minFilter = THREE.LinearMipmapLinearFilter;
                        texture.magFilter = THREE.LinearFilter;
                        texture.wrapS = THREE.RepeatWrapping;
                        texture.wrapT = THREE.RepeatWrapping;
                        if (rendererRef.current) {
                          texture.anisotropy = rendererRef.current.capabilities.getMaxAnisotropy();
                        }
                        texture.needsUpdate = true;

                        // Appliquer la texture au materiau
                        const mat = materials.materials[matName];
                        if (mat) {
                          mat.map = texture;
                          mat.needsUpdate = true;
                        }

                        texturesLoaded++;
                        if (texturesLoaded >= texturesToLoad) {
                          materials.preload();
                          finalizeObjModel(materials);
                        }
                      });
                    };
                    texReader.readAsDataURL(textureFile);
                  } else {
                    console.warn('Texture non trouvee pour MTL:', textureName);
                    texturesLoaded++;
                    if (texturesLoaded >= texturesToLoad) {
                      materials.preload();
                      finalizeObjModel(materials);
                    }
                  }
                }
              }
            };
            mtlReader.readAsText(mtlFile);
          } else {
            // Pas de MTL, charger l'OBJ seul
            finalizeObjModel(null);

            // Si on a une texture avec le meme ID, l'appliquer
            if (modelId && textureMap[modelId]) {
              const model = loadedModelsRef.current[loadedModelsRef.current.length - 1]?.object;
              if (model) {
                setTimeout(() => {
                  applyTextureToModel(textureMap[modelId], model);
                }, 100);
              }
            }
          }
        };
        objReader.readAsText(objFile);
      });
    }

    // ========== CHARGER LES FICHIERS GLB/GLTF ==========
    if (glbFiles.length > 0) {
      glbFiles.forEach(modelFile => {
        const modelId = extractId(modelFile.name);

        const reader = new FileReader();
        reader.onload = async (event) => {
          const arrayBuffer = event.target.result;

          try {
            await saveModelToDB(modelFile.name, arrayBuffer, null);
          } catch (err) {
            console.error('Erreur sauvegarde IndexedDB:', err);
          }

          const loader = new GLTFLoader();
          const dracoLoader = new DRACOLoader();
          dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
          loader.setDRACOLoader(dracoLoader);

          setLoadingModel(true);
          loader.parse(
            arrayBuffer,
            '',
            (gltf) => {
              const model = gltf.scene;

              const box = new THREE.Box3().setFromObject(model);
              const size = box.getSize(new THREE.Vector3());
              const center = box.getCenter(new THREE.Vector3());
              const maxDim = Math.max(size.x, size.y, size.z);
              const scale = 2 / maxDim;
              model.scale.setScalar(scale);
              model.position.x = -center.x * scale;
              model.position.y = -center.y * scale + 1;
              model.position.z = -center.z * scale + 3;

              model.traverse((child) => {
                if (child.isMesh) {
                  child.castShadow = true;
                  child.receiveShadow = true;
                }
              });

              sceneRef.current.userData.mainGroup.add(model);

              // format: 'glb' pour savoir quel flipY utiliser plus tard
              const modelInfo = { id: Date.now(), name: modelFile.name, object: model, format: 'glb' };
              loadedModelsRef.current.push(modelInfo);
              setLoadedModels([...loadedModelsRef.current]);
              setLoadingModel(false);

              if (modelId && textureMap[modelId]) {
                console.log(`Application auto de texture-${modelId}.png sur ${modelFile.name}`);
                setTimeout(() => {
                  applyTextureToModel(textureMap[modelId], model, false); // GLB = flipY false
                }, 100);
              } else if (textureFiles.length === 1 && glbFiles.length === 1 && objFiles.length === 0) {
                console.log(`Application de ${textureFiles[0].name} sur ${modelFile.name}`);
                setTimeout(() => {
                  applyTextureToModel(textureFiles[0], model, false); // GLB = flipY false
                }, 100);
              }
            },
            (error) => {
              console.error('Erreur parsing modele:', error);
              setLoadingModel(false);
            }
          );
        };
        reader.readAsArrayBuffer(modelFile);
      });
    }

    // ========== CHARGER LES FICHIERS FBX ==========
    if (fbxFiles.length > 0) {
      fbxFiles.forEach(fbxFile => {
        const modelId = extractId(fbxFile.name);

        setLoadingModel(true);
        console.log('Debut chargement FBX:', fbxFile.name);

        const reader = new FileReader();
        reader.onerror = (err) => {
          console.error('Erreur lecture fichier FBX:', err);
          setLoadingModel(false);
        };
        reader.onload = async (event) => {
          const arrayBuffer = event.target.result;
          console.log('Fichier FBX lu, taille:', arrayBuffer.byteLength);

          const fbxLoader = new FBXLoader();

          try {
            console.log('Parsing FBX...');
            const model = fbxLoader.parse(arrayBuffer, '');
            console.log('FBX parse OK');

            // Positionner le modele
            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z);
            const scale = 2 / maxDim;
            model.scale.setScalar(scale);
            model.position.x = -center.x * scale;
            model.position.y = -center.y * scale + 1;
            model.position.z = -center.z * scale + 3;

            // Configurer les ombres et ameliorer les materiaux
            model.traverse((child) => {
              if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;

                // Ameliorer la qualite des textures existantes
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                mats.forEach(mat => {
                  if (mat.map) {
                    mat.map.minFilter = THREE.LinearMipmapLinearFilter;
                    mat.map.magFilter = THREE.LinearFilter;
                    mat.map.colorSpace = THREE.SRGBColorSpace;
                    if (rendererRef.current) {
                      mat.map.anisotropy = rendererRef.current.capabilities.getMaxAnisotropy();
                    }
                    mat.map.needsUpdate = true;
                  }
                  mat.needsUpdate = true;
                });
              }
            });

            sceneRef.current.userData.mainGroup.add(model);

            // format: 'fbx' pour savoir quel flipY utiliser plus tard
            const modelInfo = { id: Date.now(), name: fbxFile.name, object: model, format: 'fbx' };
            loadedModelsRef.current.push(modelInfo);
            setLoadedModels([...loadedModelsRef.current]);
            setLoadingModel(false);

            // Sauvegarder en IndexedDB
            try {
              await saveModelToDB(fbxFile.name, arrayBuffer, null);
            } catch (err) {
              console.error('Erreur sauvegarde IndexedDB:', err);
            }

            console.log('Modele FBX charge:', fbxFile.name);

            // Appliquer la texture correspondante si disponible (FBX = flipY true)
            if (modelId && textureMap[modelId]) {
              console.log(`Application auto de texture-${modelId}.png sur ${fbxFile.name}`);
              setTimeout(() => {
                applyTextureToModel(textureMap[modelId], model, true); // FBX = flipY true
              }, 100);
            } else if (textureFiles.length === 1 && fbxFiles.length === 1) {
              console.log(`Application de ${textureFiles[0].name} sur ${fbxFile.name}`);
              setTimeout(() => {
                applyTextureToModel(textureFiles[0], model, true); // FBX = flipY true
              }, 100);
            }
          } catch (error) {
            console.error('Erreur parsing FBX:', error);
            setLoadingModel(false);
            alert('Erreur chargement FBX: ' + (error.message || error));
          }
        };
        reader.readAsArrayBuffer(fbxFile);

        // Timeout de securite pour eviter boucle infinie
        setTimeout(() => {
          if (loadingModel) {
            console.warn('Timeout chargement FBX - annulation');
            setLoadingModel(false);
          }
        }, 30000); // 30 secondes max
      });
    }

    // Si seulement des textures sont droppees, les appliquer au dernier modele
    if (textureFiles.length > 0 && glbFiles.length === 0 && objFiles.length === 0 && fbxFiles.length === 0 && loadedModelsRef.current.length > 0) {
      const lastModel = loadedModelsRef.current[loadedModelsRef.current.length - 1];
      // Determiner flipY selon le format du modele (GLB/GLTF = false, OBJ/FBX = true)
      const flipY = lastModel.format !== 'glb' && lastModel.format !== 'gltf';
      textureFiles.forEach(textureFile => {
        applyTextureToModel(textureFile, lastModel.object, flipY);
      });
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

            // Load IoT components from config
            if (configData.iotComponents && configData.iotComponents.length > 0 && sceneRef.current?.userData?.mainGroup) {
              console.log('Chargement des composants IoT...');

              // Clear existing IoT components first (now Groups, not simple Meshes)
              iotComponentsRef.current.forEach(comp => {
                if (comp.object && sceneRef.current?.userData?.mainGroup) {
                  sceneRef.current.userData.mainGroup.remove(comp.object);
                  comp.object.traverse((child) => {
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
              });
              iotComponentsRef.current = [];

              // Clear existing connections (mesh or line format)
              connectionsRef.current.forEach(conn => {
                const connectionObject = conn.mesh || conn.line;
                if (connectionObject && sceneRef.current?.userData?.mainGroup) {
                  sceneRef.current.userData.mainGroup.remove(connectionObject);
                  connectionObject.traverse((child) => {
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
              });
              connectionsRef.current = [];

              // Create a map to track old instanceId to new instanceId
              const instanceIdMap = {};

              // Load each IoT component
              for (const iotConfig of configData.iotComponents) {
                // Find the component definition in catalog
                let componentDef = null;
                for (const category of Object.values(IOT_COMPONENTS)) {
                  const found = category.items.find(item => item.id === iotConfig.type);
                  if (found) {
                    componentDef = found;
                    break;
                  }
                }

                if (componentDef) {
                  const mesh = createIoTComponent(componentDef);
                  const newInstanceId = `iot-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                  mesh.userData.instanceId = newInstanceId;

                  // Map old instanceId to new one
                  instanceIdMap[iotConfig.instanceId] = newInstanceId;

                  // Apply saved position and rotation
                  if (iotConfig.position) {
                    mesh.position.set(iotConfig.position.x, iotConfig.position.y, iotConfig.position.z);
                  }
                  if (iotConfig.rotation) {
                    mesh.rotation.set(iotConfig.rotation.x, iotConfig.rotation.y, iotConfig.rotation.z);
                  }

                  sceneRef.current.userData.mainGroup.add(mesh);

                  const componentInfo = {
                    instanceId: newInstanceId,
                    type: componentDef.id,
                    name: componentDef.name,
                    color: componentDef.color,
                    object: mesh
                  };

                  iotComponentsRef.current.push(componentInfo);
                }
              }

              setIotComponents([...iotComponentsRef.current]);
              console.log('Composants IoT charges:', iotComponentsRef.current.length);

              // Load connections with remapped instanceIds
              if (configData.connections && configData.connections.length > 0) {
                console.log('Chargement des connexions...');
                for (const connConfig of configData.connections) {
                  const newStartId = instanceIdMap[connConfig.startId];
                  const newEndId = instanceIdMap[connConfig.endId];

                  if (newStartId && newEndId) {
                    const startComponent = iotComponentsRef.current.find(c => c.instanceId === newStartId);
                    const endComponent = iotComponentsRef.current.find(c => c.instanceId === newEndId);

                    if (startComponent && endComponent) {
                      const material = new THREE.LineBasicMaterial({
                        color: 0x00ff88,
                        linewidth: 2
                      });

                      const points = [
                        startComponent.object.position.clone(),
                        endComponent.object.position.clone()
                      ];

                      const geometry = new THREE.BufferGeometry().setFromPoints(points);
                      const line = new THREE.Line(geometry, material);
                      line.userData = { type: 'connection', startId: newStartId, endId: newEndId };

                      sceneRef.current.userData.mainGroup.add(line);

                      const connectionInfo = {
                        id: `conn-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                        startId: newStartId,
                        endId: newEndId,
                        startName: startComponent.name,
                        endName: endComponent.name,
                        line
                      };

                      connectionsRef.current.push(connectionInfo);
                    }
                  }
                }

                setConnections([...connectionsRef.current]);
                console.log('Connexions chargees:', connectionsRef.current.length);
              }
            }
          } catch (err) {
            console.error('Erreur lecture JSON:', err);
          }
        };
        reader.readAsText(file);
      });
    }
  }, [loadModel, loadModelFromBuffer, applyTextureToModel]);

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

    // IoT Components data
    const iotComponentsData = iotComponentsRef.current.map(component => ({
      instanceId: component.instanceId,
      type: component.type,
      name: component.name,
      color: component.color,
      position: {
        x: component.object.position.x,
        y: component.object.position.y,
        z: component.object.position.z
      },
      rotation: {
        x: component.object.rotation.x,
        y: component.object.rotation.y,
        z: component.object.rotation.z
      }
    }));

    // Connections data
    const connectionsData = connectionsRef.current.map(conn => ({
      id: conn.id,
      startId: conn.startId,
      endId: conn.endId,
      startName: conn.startName,
      endName: conn.endName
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

    const jsonData = JSON.stringify({
      models: modelsData,
      iotComponents: iotComponentsData,
      connections: connectionsData,
      savedAt: new Date().toISOString()
    }, null, 2);

    // Save to localStorage
    localStorage.setItem('smartpot-models', jsonData);

    // Download as file
    const blob = new Blob([jsonData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smartpot-config.json';
    a.click();
    URL.revokeObjectURL(url);

    console.log('Configuration sauvegardee:', modelsData.length, 'modeles,', iotComponentsData.length, 'composants IoT,', connectionsData.length, 'connexions');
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

        <div className="grid grid-cols-1 lg:grid-cols-4 xl:grid-cols-4 gap-4">
          {/* IoT Components Panel - Left */}
          <div className="lg:col-span-1 order-2 lg:order-1">
            <div className="bg-gradient-to-br from-slate-800/60 to-slate-900/60 rounded-2xl p-4 border border-slate-700/50 backdrop-blur shadow-xl">
              <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <span>📡</span>
                Composants IoT
              </h2>

              {/* Categories Accordion */}
              <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                {Object.entries(IOT_COMPONENTS).map(([categoryKey, category]) => (
                  <div key={categoryKey} className="border border-slate-700/50 rounded-lg overflow-hidden">
                    <button
                      onClick={() => toggleCategory(categoryKey)}
                      className="w-full px-3 py-2 bg-slate-700/30 hover:bg-slate-700/50 flex items-center justify-between text-left transition-colors"
                    >
                      <span className="flex items-center gap-2 text-slate-200 text-sm font-medium">
                        <span>{category.icon}</span>
                        {category.name}
                      </span>
                      <svg
                        className={`w-4 h-4 text-slate-400 transition-transform ${expandedCategories[categoryKey] ? 'rotate-180' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {expandedCategories[categoryKey] && (
                      <div className="p-2 space-y-1 bg-slate-800/30">
                        {category.items.map((item) => (
                          <button
                            key={item.id}
                            onClick={() => addIotComponent(item)}
                            className="w-full px-3 py-2 text-left text-sm rounded-lg hover:bg-slate-700/50 transition-colors flex items-center gap-2 group"
                          >
                            <span
                              className="w-3 h-3 rounded-full flex-shrink-0"
                              style={{ backgroundColor: `#${item.color.toString(16).padStart(6, '0')}` }}
                            />
                            <span className="text-slate-300 group-hover:text-white truncate">{item.name}</span>
                            <svg className="w-4 h-4 text-slate-500 group-hover:text-cyan-400 ml-auto flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Connection Mode Toggle */}
              <div className="mt-4 pt-4 border-t border-slate-700/50">
                <button
                  onClick={() => {
                    setConnectionMode(!connectionMode);
                    connectionStartRef.current = null;
                    setConnectionStart(null);
                    setSelectedIotComponent(null);
                  }}
                  className={`w-full py-2 px-4 rounded-lg font-medium text-sm transition-all flex items-center justify-center gap-2 ${
                    connectionMode
                      ? 'bg-green-600 hover:bg-green-500 text-white'
                      : 'bg-slate-700/50 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                  {connectionMode ? 'Mode Connexion ACTIF' : 'Mode Connexion'}
                </button>
                {connectionMode && (
                  <p className="text-xs text-green-400 mt-2 text-center">
                    {connectionStart ? 'Cliquez sur le 2e composant' : 'Cliquez sur le 1er composant'}
                  </p>
                )}
              </div>

              {/* IoT Components in Scene */}
              {iotComponents.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-700/50">
                  <h3 className="text-sm font-medium text-slate-300 mb-2">
                    Dans la scene ({iotComponents.length})
                  </h3>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {iotComponents.map((component) => (
                      <div
                        key={component.instanceId}
                        className={`flex items-center justify-between rounded-lg px-2 py-1 text-xs transition-all cursor-pointer ${
                          selectedIotComponent === component.instanceId
                            ? 'bg-cyan-600/30 border border-cyan-500/50'
                            : 'bg-slate-700/30 hover:bg-slate-700/50'
                        }`}
                        onClick={() => {
                          const comp = iotComponentsRef.current.find(c => c.instanceId === component.instanceId);
                          if (comp) {
                            selectedObjectRef.current = comp.object;
                            setSelectedIotComponent(component.instanceId);
                          }
                        }}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span
                            className="w-2 h-2 rounded-full flex-shrink-0"
                            style={{ backgroundColor: `#${component.color.toString(16).padStart(6, '0')}` }}
                          />
                          <span className="text-slate-300 truncate">{component.name}</span>
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeIotComponent(component.instanceId);
                          }}
                          className="text-red-400 hover:text-red-300 ml-1 flex-shrink-0"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                  {/* Controls help */}
                  <div className="mt-2 pt-2 border-t border-slate-700/30 text-xs text-slate-500">
                    <p><strong>Controles:</strong></p>
                    <p>Clic = selectionner + glisser</p>
                    <p>WASD = deplacer X/Z</p>
                    <p>Fleches = hauteur/rotation</p>
                    <p>Q/E = incliner</p>
                    <p>Echap = deselectionner</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3D Canvas with Drag & Drop */}
          <div className="lg:col-span-2 order-1 lg:order-2">
            <div
              ref={canvasContainerRef}
              className={`bg-gradient-to-br from-slate-800/50 to-slate-900/50 rounded-3xl p-2 border shadow-2xl backdrop-blur relative transition-all duration-200 ${
                isDragging
                  ? 'border-cyan-400 bg-cyan-500/10'
                  : 'border-slate-700/50'
              } ${isFullscreen ? 'fixed inset-0 z-50 rounded-none' : ''}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              {/* Fullscreen toggle button */}
              <button
                onClick={toggleFullscreen}
                className="absolute top-4 right-4 z-20 p-2 bg-slate-800/80 hover:bg-slate-700 rounded-lg transition-colors border border-slate-600/50"
                title={isFullscreen ? 'Quitter plein écran' : 'Plein écran'}
              >
                {isFullscreen ? (
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                  </svg>
                )}
              </button>
              {/* Drag overlay */}
              {isDragging && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/80 rounded-3xl">
                  <div className="text-center">
                    <div className="text-6xl mb-4">📦</div>
                    <p className="text-cyan-400 text-xl font-semibold">Deposez vos fichiers ici</p>
                    <p className="text-slate-400 text-sm mt-2">.glb, .gltf, .obj, .fbx (modeles) | .png, .jpg (textures) | .json (config)</p>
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
                className={`w-full cursor-grab active:cursor-grabbing ${isFullscreen ? 'h-full rounded-none' : 'aspect-video rounded-2xl'}`}
                style={{ touchAction: 'none' }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
              />
              <div className={`flex justify-center items-center gap-6 mt-4 text-sm text-slate-500 ${isFullscreen ? 'hidden' : ''}`}>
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

          {/* Configs Panel - Right */}
          <div className="lg:col-span-1 order-3 space-y-4">
            {/* Save Button */}
            <button
              onClick={saveModelsToJSON}
              disabled={loadedModels.length === 0 && iotComponents.length === 0}
              className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 disabled:from-slate-600 disabled:to-slate-600 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all duration-300 flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
              </svg>
              Sauvegarder config
            </button>

            {/* Connections List */}
            {connections.length > 0 && (
              <div className="bg-gradient-to-br from-slate-800/60 to-slate-900/60 rounded-2xl p-4 border border-slate-700/50 backdrop-blur shadow-xl">
                <h2 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                  <svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                  Connexions ({connections.length})
                </h2>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {connections.map((conn) => (
                    <div
                      key={conn.id}
                      className="flex items-center justify-between bg-slate-700/30 rounded-lg px-2 py-1 text-xs"
                    >
                      <span className="text-slate-300 truncate flex-1">
                        {conn.startName} → {conn.endName}
                      </span>
                      <button
                        onClick={() => removeConnection(conn.id)}
                        className="text-red-400 hover:text-red-300 ml-2 flex-shrink-0"
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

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
                <li>• <strong>.glb/.gltf</strong> - Modeles 3D (textures embarquees ou externes)</li>
                <li>• <strong>.fbx + .png</strong> - Modele FBX + texture ensemble</li>
                <li>• <strong>.obj + .mtl + .png</strong> - Selectionnez les 3 fichiers ensemble</li>
                <li>• <strong>.png/.jpg</strong> - Textures a appliquer au dernier modele</li>
                <li>• <strong>.json</strong> - Configuration de positionnement</li>
                <li>• Shift+clic pour deplacer un modele</li>
                <li>• Fleches pour ajuster la position</li>
                <li>• Molette pour zoomer</li>
              </ul>
              <div className="mt-3 pt-3 border-t border-slate-700">
                <p className="text-xs text-slate-500">
                  <strong>Noms de textures reconnus:</strong><br/>
                  • diffuse/albedo/base → map<br/>
                  • normal → normalMap<br/>
                  • rough → roughnessMap<br/>
                  • metal → metalnessMap<br/>
                  • ao/occlusion → aoMap<br/>
                  • emissive → emissiveMap
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MoistureSensorVisualization;
