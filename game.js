(() => {
  const canvas = document.querySelector("#gameCanvas");
  const context = canvas.getContext("2d");
  const startButton = document.querySelector("#startButton");
  const resumeButton = document.querySelector("#resumeButton");
  const pauseButton = document.querySelector("#pauseButton");
  const sonarButton = document.querySelector("#sonarButton");
  const touchSonarButton = document.querySelector("#touchSonarButton");
  const levelsButton = document.querySelector("#levelsButton");
  const instructionsButton = document.querySelector("#instructionsButton");
  const levelsBackButton = document.querySelector("#levelsBackButton");
  const instructionsBackButton = document.querySelector("#instructionsBackButton");
  const soundButton = document.querySelector("#soundButton");
  const soundState = document.querySelector("#soundState");
  const restartMenuButton = document.querySelector("#restartMenuButton");
  const pauseRestartButton = document.querySelector("#pauseRestartButton");
  const mainMenuButton = document.querySelector("#mainMenuButton");
  const mainMenuPanel = document.querySelector("#mainMenuPanel");
  const levelsPanel = document.querySelector("#levelsPanel");
  const instructionsPanel = document.querySelector("#instructionsPanel");
  const levelOptions = document.querySelectorAll(".level-option");
  const selectedLevelMeta = document.querySelector("#selectedLevelMeta");
  const zoneLabel = document.querySelector("#zoneLabel");
  const levelLabel = document.querySelector("#levelLabel");
  const startOverlay = document.querySelector("#startOverlay");
  const pauseOverlay = document.querySelector("#pauseOverlay");
  const winOverlay = document.querySelector("#winOverlay");
  const loseOverlay = document.querySelector("#loseOverlay");
  const nextLevelButton = document.querySelector("#nextLevelButton");
  const winRetryButton = document.querySelector("#winRetryButton");
  const winMenuButton = document.querySelector("#winMenuButton");
  const loseRetryButton = document.querySelector("#loseRetryButton");
  const loseMenuButton = document.querySelector("#loseMenuButton");
  const statusText = document.querySelector("#statusText");
  const sporeCount = document.querySelector("#sporeCount");
  const depthValue = document.querySelector("#depthValue");
  const announcement = document.querySelector("#announcement");
  const controlButtons = document.querySelectorAll("[data-control]");
  const keysDown = new Set();
  const touchDown = new Set();
  const particles = [];
  const bubbles = [];
  const seaPlants = [];
  const rocks = [];
  const spores = [];
  const coralBeds = [];
  const pulses = [];
  const capstans = [
    { id: "left", x: 0, y: 0, angle: 0, targetAngle: 0, notch: 0, lockedDist: null, tension: 0, active: false, connected: true },
    { id: "right", x: 0, y: 0, angle: 0, targetAngle: 0, notch: 0, lockedDist: null, tension: 0, active: false, connected: true }
  ];
  let selectedCapstan = 0;
  const RATCHET_TEETH = 12;
  const RATCHET_STEP = (Math.PI * 2) / RATCHET_TEETH;

  const levels = [
    { name: "AZURE SHELF", label: "ZONE 01", code: "01", spores: 8, baseDepth: 18, hues: [157, 176, 187, 322, 267], hazards: false, mass: 2.2, currentScale: 1.0 },
    { name: "VIOLET TRENCH", label: "ZONE 02", code: "02", spores: 12, baseDepth: 42, hues: [268, 286, 192, 320, 170], hazards: true, mass: 2.9, currentScale: 1.45 },
    { name: "SUNLIT ARCH", label: "ZONE 03", code: "03", spores: 16, baseDepth: 12, hues: [148, 165, 195, 42, 330], hazards: true, mass: 3.3, currentScale: 1.65 }
  ];
  let tutorialStep = 0;
  let ratchetTurns = 0;
  let foughtCurrent = false;
  let destinationReached = false;
  let levelComplete = false;
  const tideBarriers = [
    { xRatio: 0.42, phase: 0, state: "dormant", width: 28 },
    { xRatio: 0.66, phase: 3.4, state: "dormant", width: 28 }
  ];
  const floorTiles = [
    { xRatio: 0.3, w: 72, state: "solid", timer: 2.0 },
    { xRatio: 0.54, w: 72, state: "solid", timer: 2.0 },
    { xRatio: 0.75, w: 72, state: "solid", timer: 2.0 }
  ];
  const debrisParticles = [];

  let width = 0;
  let height = 0;
  let mode = "ready";
  let currentLevel = 0;
  let soundEnabled = true;
  let audioCtx = null;
  let lastFrame = 0;
  let elapsed = 0;
  let collected = 0;
  let announceTimer = 0;

  function playTone(frequency, duration = 0.14, type = "sine", volume = 0.04) {
    if (!soundEnabled) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  }

  const current = { x: 26, y: 0, angle: 0, strength: 26 };
  const barge = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    tilt: 0,
    radius: 30,
    mass: 2.2,
    attachments: {
      bow: { x: 35, y: 3 },
      stern: { x: -37, y: 3 },
      deck: { x: -2, y: -15 }
    }
  };

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const prevWidth = width || bounds.width;
    const prevHeight = height || bounds.height;
    width = bounds.width;
    height = bounds.height;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    if (!barge.x) {
      barge.x = width * 0.23;
      barge.y = height * 0.53;
    } else {
      barge.x = Math.min(width - 55, Math.max(55, (barge.x / prevWidth) * width));
      barge.y = Math.min(height - 100, Math.max(90, (barge.y / prevHeight) * height));
    }

    capstans[0].x = width * 0.1;
    capstans[0].y = height * 0.81;
    capstans[1].x = width * 0.9;
    capstans[1].y = height * 0.81;

    if (spores.length === 0) {
      seedWorld();
    } else {
      const scaleX = width / prevWidth;
      const scaleY = height / prevHeight;
      for (const spore of spores) {
        spore.x *= scaleX;
        spore.y *= scaleY;
      }
      for (const coral of coralBeds) {
        coral.x *= scaleX;
        coral.height *= scaleY;
      }
    }
    draw();
  }

  function seedWorld() {
    particles.length = 0;
    bubbles.length = 0;
    seaPlants.length = 0;
    rocks.length = 0;
    spores.length = 0;
    coralBeds.length = 0;

    const particleCount = Math.max(34, Math.floor((width * height) / 8000));
    for (let i = 0; i < particleCount; i += 1) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: 0.5 + Math.random() * 1.8,
        speed: 5 + Math.random() * 15,
        drift: (Math.random() - 0.5) * 7,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.15 + Math.random() * 0.4
      });
    }

    const bubbleCount = Math.max(18, Math.floor(width / 52));
    for (let i = 0; i < bubbleCount; i += 1) {
      bubbles.push({
        x: Math.random() * width,
        y: height * (0.1 + Math.random() * 0.8),
        radius: 2 + Math.random() * 4.5,
        speed: 14 + Math.random() * 24,
        phase: Math.random() * Math.PI * 2
      });
    }

    for (let i = 0; i < 10; i += 1) {
      seaPlants.push({
        x: (i / 9) * width + (Math.random() - 0.5) * 40,
        height: height * (0.11 + Math.random() * 0.14),
        blades: 2 + (i % 3),
        phase: Math.random() * Math.PI * 2
      });
    }

    for (let i = 0; i < 12; i += 1) {
      rocks.push({
        x: (i / 11) * width + (Math.random() - 0.5) * 28,
        rx: 18 + Math.random() * 26,
        ry: 9 + Math.random() * 13,
        shade: 16 + (i % 4) * 4
      });
    }

    const level = levels[currentLevel];
    for (let i = 0; i < 13; i += 1) {
      const hue = i % 3 === 0 ? 196 + (i % 2) * 10 : level.hues[i % level.hues.length];
      coralBeds.push({
        x: (i / 12) * width + (Math.random() - 0.5) * 34,
        height: height * (0.13 + Math.random() * 0.16),
        width: 18 + Math.random() * 25,
        hue,
        phase: Math.random() * Math.PI * 2,
        type: i % 3
      });
    }

    for (let i = 0; i < level.spores; i += 1) {
      spores.push({
        x: width * (0.34 + Math.random() * 0.62),
        y: height * (0.2 + Math.random() * 0.51),
        phase: Math.random() * Math.PI * 2,
        size: 3 + Math.random() * 2,
        found: false
      });
    }
  }

  function drawBackground(time) {
    const gradient = context.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, "#125266");
    gradient.addColorStop(0.38, "#0b3b50");
    gradient.addColorStop(0.73, "#082b3c");
    gradient.addColorStop(1, "#071f30");
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);

    const glow = context.createRadialGradient(width * 0.48, height * 0.4, 8, width * 0.48, height * 0.4, width * 0.54);
    glow.addColorStop(0, "rgba(90, 211, 176, 0.15)");
    glow.addColorStop(1, "rgba(90, 211, 176, 0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    context.save();
    context.globalCompositeOperation = "screen";
    for (let i = 0; i < 5; i += 1) {
      const base = width * (0.12 + i * 0.2);
      const sway = Math.sin(time * 0.17 + i * 1.4) * width * 0.025;
      context.beginPath();
      context.moveTo(base + sway, 0);
      context.lineTo(base + width * 0.1 + sway, 0);
      context.lineTo(base + width * 0.34 + sway * 0.5, height * 0.8);
      context.lineTo(base + width * 0.02 + sway * 0.3, height * 0.8);
      context.closePath();
      const ray = context.createLinearGradient(0, 0, 0, height * 0.8);
      ray.addColorStop(0, "rgba(158, 255, 215, 0.095)");
      ray.addColorStop(1, "rgba(117, 244, 198, 0)");
      context.fillStyle = ray;
      context.fill();
    }
    context.restore();

    context.save();
    context.globalAlpha = 0.12;
    context.strokeStyle = "#9effd4";
    context.lineWidth = 1;
    for (let i = 0; i < 10; i += 1) {
      const y = height * (0.11 + i * 0.061);
      context.beginPath();
      context.moveTo(0, y);
      for (let x = 0; x <= width; x += 22) {
        context.lineTo(x, y + Math.sin(x * 0.018 + time * 0.65 + i) * 3);
      }
      context.stroke();
    }
    context.restore();
  }

  function drawWaterCurrents(time) {
    context.save();
    context.lineCap = "round";
    const flowDir = current.x >= 0 ? 1 : -1;
    for (let i = 0; i < 6; i += 1) {
      const y = height * (0.18 + i * 0.1);
      const speed = (28 + (i % 3) * 14 + Math.abs(current.x) * 0.8) * flowDir;
      const raw = (time * speed + i * 190) % (width + 260);
      const offset = (raw < 0 ? raw + width + 260 : raw) - 130;
      const grad = context.createLinearGradient(offset - 90, y, offset + 90, y);
      grad.addColorStop(0, "rgba(125, 228, 255, 0)");
      grad.addColorStop(0.5, "rgba(125, 228, 255, 0.18)");
      grad.addColorStop(1, "rgba(125, 228, 255, 0)");
      context.strokeStyle = grad;
      context.lineWidth = 1.5 + (i % 2);
      context.beginPath();
      context.moveTo(offset - 90, y);
      context.quadraticCurveTo(offset, y + Math.sin(time * 1.4 + i) * 9, offset + 90, y);
      context.stroke();
    }

    // Subtle current compass indicator (top-right)
    const cx = width - 48;
    const cy = 44;
    context.fillStyle = "rgba(4, 25, 34, 0.5)";
    context.strokeStyle = "rgba(154, 244, 197, 0.25)";
    context.lineWidth = 1;
    context.beginPath();
    context.arc(cx, cy, 20, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.save();
    context.translate(cx, cy);
    context.rotate(current.angle);
    context.strokeStyle = "#7de4ff";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-10, 0);
    context.lineTo(10, 0);
    context.lineTo(5, -4);
    context.moveTo(10, 0);
    context.lineTo(5, 4);
    context.stroke();
    context.restore();

    context.fillStyle = "rgba(164, 212, 218, 0.85)";
    context.font = "8px Consolas, monospace";
    context.textAlign = "center";
    context.fillText(`${(current.strength / 20).toFixed(1)} kt`, cx, cy + 31);
    context.restore();
  }

  function drawDistantReef() {
    const base = height * 0.83;
    context.save();
    context.fillStyle = "rgba(6, 30, 44, 0.65)";
    context.beginPath();
    context.moveTo(0, base);
    for (let x = 0; x <= width; x += 40) {
      const ridge = Math.sin(x * 0.008) * 28 + Math.cos(x * 0.019) * 14;
      context.lineTo(x, base - 38 - ridge);
    }
    context.lineTo(width, height);
    context.lineTo(0, height);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawRocks() {
    const floor = height * 0.835;
    context.save();
    for (const rock of rocks) {
      const grad = context.createRadialGradient(rock.x - rock.rx * 0.25, floor - rock.ry * 0.3, 2, rock.x, floor, rock.rx);
      grad.addColorStop(0, `hsl(188 26% ${rock.shade + 10}%)`);
      grad.addColorStop(1, `hsl(192 32% ${rock.shade - 5}%)`);
      context.fillStyle = grad;
      context.beginPath();
      context.ellipse(rock.x, floor + 4, rock.rx, rock.ry, 0, Math.PI, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawSeaPlants(time) {
    const floor = height * 0.84;
    context.save();
    context.lineCap = "round";
    for (const plant of seaPlants) {
      for (let b = 0; b < plant.blades; b += 1) {
        const offset = (b - (plant.blades - 1) / 2) * 7;
        const h = plant.height * (0.72 + b * 0.14);
        const sway = Math.sin(time * 1.15 + plant.phase + b * 0.8) * 12;
        context.strokeStyle = b % 2 === 0 ? "rgba(44, 178, 152, 0.7)" : "rgba(72, 206, 178, 0.55)";
        context.lineWidth = 2.4;
        context.beginPath();
        context.moveTo(plant.x + offset, floor + 4);
        context.quadraticCurveTo(plant.x + offset + sway * 0.5, floor - h * 0.5, plant.x + offset + sway, floor - h);
        context.stroke();
      }
    }
    context.restore();
  }

  function drawBubbles(time) {
    context.save();
    for (const b of bubbles) {
      const wobbleX = b.x + Math.sin(time * 1.8 + b.phase) * 5;
      context.strokeStyle = "rgba(176, 240, 255, 0.45)";
      context.lineWidth = 1;
      context.fillStyle = "rgba(140, 224, 255, 0.08)";
      context.beginPath();
      context.arc(wobbleX, b.y, b.radius, 0, Math.PI * 2);
      context.fill();
      context.stroke();

      context.fillStyle = "rgba(220, 252, 255, 0.72)";
      context.beginPath();
      context.arc(wobbleX - b.radius * 0.3, b.y - b.radius * 0.3, Math.max(0.8, b.radius * 0.24), 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawSeabed(time) {
    const floor = height * 0.82;
    context.beginPath();
    context.moveTo(0, floor);
    for (let x = 0; x <= width; x += 20) {
      context.lineTo(x, floor + Math.sin(x * 0.013 + time * 0.08) * 4 + Math.sin(x * 0.032) * 2);
    }
    context.lineTo(width, height);
    context.lineTo(0, height);
    context.closePath();
    const sand = context.createLinearGradient(0, floor, 0, height);
    sand.addColorStop(0, "#123b42");
    sand.addColorStop(0.48, "#0d3038");
    sand.addColorStop(1, "#08242e");
    context.fillStyle = sand;
    context.fill();

    context.save();
    context.globalAlpha = 0.23;
    for (let i = 0; i < 36; i += 1) {
      const x = (i / 36) * width;
      const y = floor + 12 + Math.sin(i * 5.2) * 11;
      context.fillStyle = i % 3 === 0 ? "#56b78e" : "#b4ad75";
      context.beginPath();
      context.ellipse(x, y, 4 + (i % 5), 1.2, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawCoral(coral, time) {
    const floor = height * 0.84;
    const stemHeight = coral.height;
    const sway = Math.sin(time * 0.75 + coral.phase) * 5;
    const stemX = coral.x;
    const baseY = floor + 3;
    const topY = baseY - stemHeight;
    const color = `hsl(${coral.hue} 77% 65%)`;

    context.save();
    context.lineCap = "round";
    context.lineJoin = "round";
    context.shadowColor = color;
    context.shadowBlur = 12;

    if (coral.type === 0) {
      context.strokeStyle = color;
      context.lineWidth = Math.max(3, coral.width * 0.19);
      for (let branch = -1; branch <= 1; branch += 1) {
        const offset = branch * coral.width * 0.32;
        const heightScale = branch === 0 ? 1 : 0.73;
        context.beginPath();
        context.moveTo(stemX + offset * 0.25, baseY);
        context.bezierCurveTo(stemX + offset * 0.2, baseY - stemHeight * 0.34, stemX + offset + sway, baseY - stemHeight * 0.56, stemX + offset * 0.6 + sway, baseY - stemHeight * heightScale);
        context.stroke();
        context.fillStyle = `hsla(${coral.hue} 90% 78% / 0.8)`;
        context.beginPath();
        context.arc(stemX + offset * 0.6 + sway, baseY - stemHeight * heightScale, coral.width * 0.17, 0, Math.PI * 2);
        context.fill();
      }
    } else if (coral.type === 1) {
      context.strokeStyle = color;
      context.lineWidth = Math.max(2, coral.width * 0.13);
      context.beginPath();
      context.moveTo(stemX, baseY);
      context.bezierCurveTo(stemX - sway, baseY - stemHeight * 0.35, stemX + sway, baseY - stemHeight * 0.7, stemX + sway * 0.4, topY);
      context.stroke();
      for (let branch = 0; branch < 5; branch += 1) {
        const t = 0.2 + branch * 0.13;
        const by = baseY - stemHeight * t;
        const direction = branch % 2 === 0 ? 1 : -1;
        context.beginPath();
        context.moveTo(stemX, by);
        context.quadraticCurveTo(stemX + direction * coral.width * 0.5, by - 3, stemX + direction * coral.width * 0.67, by - coral.width * 0.22);
        context.stroke();
      }
    } else {
      context.fillStyle = `hsla(${coral.hue} 68% 58% / 0.82)`;
      for (let cluster = 0; cluster < 5; cluster += 1) {
        const x = stemX + Math.sin(cluster * 2.4 + coral.phase) * coral.width * 0.5;
        const y = baseY - stemHeight * (0.24 + (cluster % 3) * 0.2);
        const radius = coral.width * (0.22 + (cluster % 2) * 0.07);
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = `hsla(${coral.hue + 10} 95% 77% / 0.72)`;
        context.beginPath();
        context.arc(x - radius * 0.17, y - radius * 0.2, radius * 0.34, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = `hsla(${coral.hue} 68% 58% / 0.82)`;
      }
    }

    context.restore();
  }

  function drawSpores(time) {
    for (const spore of spores) {
      if (spore.found) continue;
      const floatY = spore.y + Math.sin(time * 1.4 + spore.phase) * 7;
      const flicker = 0.72 + Math.sin(time * 2.3 + spore.phase) * 0.2;
      context.save();
      context.globalAlpha = flicker;
      context.shadowColor = "#b8ffd6";
      context.shadowBlur = 17;
      context.fillStyle = "#c3ffdc";
      context.beginPath();
      context.arc(spore.x, floatY, spore.size + 1, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "rgba(198, 255, 222, 0.4)";
      context.beginPath();
      context.arc(spore.x, floatY, spore.size * 2.4, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawParticles() {
    for (const particle of particles) {
      context.globalAlpha = particle.alpha * (0.7 + Math.sin(elapsed + particle.phase) * 0.2);
      context.fillStyle = "#d2ffe3";
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawBarge(time) {
    const bob = Math.sin(time * 1.9) * 2.4;
    const x = barge.x;
    const y = barge.y + bob;

    context.save();
    context.translate(x, y);
    context.rotate(barge.tilt);
    context.shadowColor = "rgba(93, 255, 211, 0.35)";
    context.shadowBlur = 16;

    // Propeller wash / engine glow
    const engine = context.createRadialGradient(-38, 7, 2, -38, 7, 30);
    engine.addColorStop(0, "rgba(133, 255, 204, 0.8)");
    engine.addColorStop(1, "rgba(71, 240, 199, 0)");
    context.fillStyle = engine;
    context.beginPath();
    context.ellipse(-40, 8, 30, 13, 0, 0, Math.PI * 2);
    context.fill();

    // Heavy wooden hull
    context.shadowBlur = 8;
    const hullGrad = context.createLinearGradient(0, 0, 0, 22);
    hullGrad.addColorStop(0, "#8c5a35");
    hullGrad.addColorStop(0.55, "#6b4225");
    hullGrad.addColorStop(1, "#442815");
    context.fillStyle = hullGrad;
    context.strokeStyle = "#b98456";
    context.lineWidth = 1.4;
    context.beginPath();
    context.moveTo(-42, 0);
    context.lineTo(39, 0);
    context.lineTo(31, 16);
    context.quadraticCurveTo(0, 23, -33, 15);
    context.closePath();
    context.fill();
    context.stroke();

    // Hull plank seams & iron rivets
    context.shadowBlur = 0;
    context.strokeStyle = "rgba(42, 22, 10, 0.55)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(-38, 6);
    context.lineTo(35, 6);
    context.moveTo(-34, 11);
    context.lineTo(31, 11);
    context.stroke();

    // Cargo crates tied on deck
    context.fillStyle = "#a57343";
    context.strokeStyle = "#56351c";
    context.fillRect(6, -12, 15, 12);
    context.strokeRect(6, -12, 15, 12);
    context.fillStyle = "#8a5c32";
    context.fillRect(10, -21, 11, 9);
    context.strokeRect(10, -21, 11, 9);

    // Rope cross-straps over cargo
    context.strokeStyle = "#dfd0a6";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(6, -12);
    context.lineTo(21, 0);
    context.moveTo(21, -12);
    context.lineTo(6, 0);
    context.stroke();

    // Cabin / wheelhouse
    context.fillStyle = "#364b49";
    context.fillRect(-24, -14, 26, 14);
    context.fillStyle = "#82e3ca";
    context.fillRect(-20, -11, 7, 7);
    context.fillRect(-10, -11, 8, 7);
    context.fillStyle = "#b88a5a";
    context.fillRect(-27, -17, 31, 3);
    context.fillStyle = "#ffe4a0";
    context.beginPath();
    context.arc(4, -15, 2.2, 0, Math.PI * 2);
    context.fill();

    // Hull label
    context.fillStyle = "rgba(240, 224, 188, 0.85)";
    context.font = "7px Consolas, monospace";
    context.fillText("CC—01", -16, 12);

    // Rope attachment points (brass rings)
    Object.values(barge.attachments).forEach((pt) => {
      context.fillStyle = "#f2cf84";
      context.strokeStyle = "#5e4318";
      context.lineWidth = 1.2;
      context.beginPath();
      context.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    });

    // Animated propeller
    context.strokeStyle = "rgba(154, 255, 222, 0.85)";
    context.lineWidth = 1.6;
    const propellerWobble = Math.sin(time * 22) * 5;
    context.beginPath();
    context.moveTo(-36, 9);
    context.lineTo(-45, 6 + propellerWobble);
    context.moveTo(-45, 6 + propellerWobble);
    context.lineTo(-49, 1 + propellerWobble);
    context.moveTo(-45, 6 + propellerWobble);
    context.lineTo(-49, 12 + propellerWobble);
    context.stroke();

    context.restore();
  }

  function drawCapstanNetwork() {
    const bob = Math.sin(elapsed * 1.9) * 2.4;
    const cosT = Math.cos(barge.tilt);
    const sinT = Math.sin(barge.tilt);

    const sternX = barge.x + barge.attachments.stern.x * cosT - barge.attachments.stern.y * sinT;
    const sternY = barge.y + bob + barge.attachments.stern.x * sinT + barge.attachments.stern.y * cosT;
    const bowX = barge.x + barge.attachments.bow.x * cosT - barge.attachments.bow.y * sinT;
    const bowY = barge.y + bob + barge.attachments.bow.x * sinT + barge.attachments.bow.y * cosT;

    const links = [
      { capstan: capstans[0], tx: sternX, ty: sternY, key: "Q" },
      { capstan: capstans[1], tx: bowX, ty: bowY, key: "E" }
    ];

    // Draw realistic interlocking anchor chains with tension feedback
    for (const link of links) {
      const c = link.capstan;
      const sx = c.x;
      const sy = c.y - 12;
      const dist = Math.hypot(link.tx - sx, link.ty - sy);
      const sag = Math.max(2, (1 - c.tension) * Math.min(48, dist * 0.16));
      const midX = (sx + link.tx) * 0.5;
      const midY = (sy + link.ty) * 0.5 + sag;

      const linkCount = Math.max(10, Math.floor(dist / 13));
      const color =
        c.tension > 0.78 ? "#9af4c5" :
        c.tension > 0.35 ? "#f2cf84" :
        "#8fa8a6";

      if (c.connected) {
        context.save();
        if (c.tension > 0.45) {
          context.shadowColor = color;
          context.shadowBlur = 4 + c.tension * 10;
        }
        for (let i = 0; i <= linkCount; i += 1) {
          const t = i / linkCount;
          const inv = 1 - t;
          const px = inv * inv * sx + 2 * inv * t * midX + t * t * link.tx;
          const py = inv * inv * sy + 2 * inv * t * midY + t * t * link.ty;
          const dx = 2 * inv * (midX - sx) + 2 * t * (link.tx - midX);
          const dy = 2 * inv * (midY - sy) + 2 * t * (link.ty - midY);
          const angle = Math.atan2(dy, dx);

          context.save();
          context.translate(px, py);
          context.rotate(angle);
          context.strokeStyle = color;
          context.lineWidth = i % 2 === 0 ? 1.9 : 1.4;
          context.beginPath();
          context.ellipse(0, 0, i % 2 === 0 ? 4.8 : 3.2, i % 2 === 0 ? 2.4 : 1.8, 0, 0, Math.PI * 2);
          context.stroke();
          context.restore();
        }
        context.restore();
      }

      // Draw capstan base & rotating wheel
      context.save();
      context.translate(c.x, c.y);

      // Selection highlight ring
      if (capstans[selectedCapstan] === c) {
        context.save();
        context.strokeStyle = "rgba(154, 244, 197, 0.45)";
        context.lineWidth = 1.5;
        context.beginPath();
        context.arc(0, -12, 19, 0, Math.PI * 2);
        context.stroke();
        context.restore();
      }

      // Tension gauge bar under capstan
      context.fillStyle = "rgba(8, 28, 36, 0.85)";
      context.fillRect(-16, 15, 32, 4);
      context.fillStyle = color;
      context.fillRect(-16, 15, 32 * Math.max(0.04, Math.min(1, c.tension)), 4);

      // Stone/iron anchor base
      context.fillStyle = "#2b434b";
      context.strokeStyle = "#5c858c";
      context.lineWidth = 1.4;
      context.beginPath();
      context.moveTo(-18, 12);
      context.lineTo(-13, -12);
      context.lineTo(13, -12);
      context.lineTo(18, 12);
      context.closePath();
      context.fill();
      context.stroke();

      // Rotating toothed ratchet capstan wheel
      context.save();
      context.translate(0, -12);
      context.rotate(c.angle);
      context.strokeStyle = c.active ? "#9af4c5" : "#d8be7d";
      context.lineWidth = 2;
      context.beginPath();
      for (let t = 0; t < RATCHET_TEETH; t += 1) {
        const a0 = t * RATCHET_STEP;
        const a1 = a0 + RATCHET_STEP * 0.65;
        const rInner = 10;
        const rOuter = 13.5;
        if (t === 0) context.moveTo(Math.cos(a0) * rInner, Math.sin(a0) * rInner);
        context.lineTo(Math.cos(a0) * rOuter, Math.sin(a0) * rOuter);
        context.lineTo(Math.cos(a1) * rInner, Math.sin(a1) * rInner);
      }
      context.closePath();
      context.stroke();
      for (let s = 0; s < 4; s += 1) {
        const a = (s * Math.PI) / 2;
        context.beginPath();
        context.moveTo(Math.cos(a) * -10, Math.sin(a) * -10);
        context.lineTo(Math.cos(a) * 10, Math.sin(a) * 10);
        context.stroke();
      }
      // Anchor hub
      context.fillStyle = c.lockedDist !== null ? "#b6ffd8" : "#f2cf84";
      context.beginPath();
      context.arc(0, 0, 3.6, 0, Math.PI * 2);
      context.fill();
      context.restore();

      // Ratchet locking pawl
      context.save();
      context.translate(0, -12);
      const pawlSide = c.id === "left" ? 1 : -1;
      context.fillStyle = c.lockedDist !== null ? "#9af4c5" : "#e3c57c";
      context.beginPath();
      context.moveTo(pawlSide * 15, -6);
      context.lineTo(pawlSide * 9, -2);
      context.lineTo(pawlSide * 15, 2);
      context.closePath();
      context.fill();
      context.restore();

      // Key badge
      context.fillStyle = c.active ? "#9af4c5" : "rgba(210, 232, 224, 0.75)";
      context.font = "9px Consolas, monospace";
      context.textAlign = "center";
      context.fillText(link.key, 0, -30);

      context.restore();
    }
  }

  function drawFloorTiles() {
    if (!levels[currentLevel].hazards) return;
    const tileY = height * 0.81;
    const tileH = 14;
    for (const tile of floorTiles) {
      if (tile.state === "gone") continue;
      const tx = width * tile.xRatio - tile.w * 0.5;
      context.save();
      if (tile.state === "cracking") {
        const shake = Math.sin(elapsed * 42) * 2;
        context.translate(shake, 0);
        const flash = 0.5 + Math.sin(elapsed * 18) * 0.35;
        context.fillStyle = `rgba(255, 165, 92, ${flash})`;
        context.strokeStyle = "#ffe2a6";
      } else {
        context.fillStyle = "#2b565e";
        context.strokeStyle = "#6ab4b0";
      }
      context.lineWidth = 1.4;
      context.beginPath();
      context.roundRect(tx, tileY, tile.w, tileH, 3);
      context.fill();
      context.stroke();

      if (tile.state === "cracking") {
        // Animated crack lines
        context.strokeStyle = "#2d1a10";
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(tx + tile.w * 0.25, tileY);
        context.lineTo(tx + tile.w * 0.35, tileY + tileH * 0.6);
        context.lineTo(tx + tile.w * 0.28, tileY + tileH);
        context.moveTo(tx + tile.w * 0.68, tileY);
        context.lineTo(tx + tile.w * 0.58, tileY + tileH * 0.55);
        context.lineTo(tx + tile.w * 0.72, tileY + tileH);
        context.stroke();

        // Countdown label
        context.fillStyle = "#ffe09a";
        context.font = "9px Consolas, monospace";
        context.textAlign = "center";
        context.fillText(`${tile.timer.toFixed(1)}s`, width * tile.xRatio, tileY - 6);
      }
      context.restore();
    }

    // Falling crumbled tile debris particles
    for (const d of debrisParticles) {
      context.save();
      context.globalAlpha = Math.max(0, d.life);
      context.fillStyle = "#b89678";
      context.fillRect(d.x, d.y, d.size, d.size);
      context.restore();
    }
  }

  function drawTideBarriers() {
    if (!levels[currentLevel].hazards) return;
    const topY = height * 0.14;
    const botY = height * 0.82;
    for (const b of tideBarriers) {
      const bx = width * b.xRatio;
      context.save();
      if (b.state === "dormant") {
        context.strokeStyle = "rgba(255, 160, 120, 0.22)";
        context.lineWidth = 2;
        context.setLineDash([6, 8]);
        context.strokeRect(bx - b.width * 0.5, topY, b.width, botY - topY);
        context.setLineDash([]);
      } else if (b.state === "warning") {
        const blink = 0.45 + Math.sin(elapsed * 14) * 0.35;
        context.fillStyle = `rgba(255, 184, 92, ${blink * 0.32})`;
        context.strokeStyle = `rgba(255, 200, 110, ${blink})`;
        context.lineWidth = 2;
        context.fillRect(bx - b.width * 0.5, topY, b.width, botY - topY);
        context.strokeRect(bx - b.width * 0.5, topY, b.width, botY - topY);
        context.fillStyle = "#ffe09a";
        context.font = "9px Consolas, monospace";
        context.textAlign = "center";
        context.fillText("⚠ TIDE", bx, topY - 6);
      } else {
        const grad = context.createLinearGradient(bx - b.width * 0.5, 0, bx + b.width * 0.5, 0);
        grad.addColorStop(0, "rgba(255, 110, 130, 0.35)");
        grad.addColorStop(0.5, "rgba(255, 200, 210, 0.85)");
        grad.addColorStop(1, "rgba(255, 110, 130, 0.35)");
        context.shadowColor = "rgba(255, 110, 130, 0.7)";
        context.shadowBlur = 16;
        context.fillStyle = grad;
        context.fillRect(bx - b.width * 0.5, topY, b.width, botY - topY);
      }
      context.restore();
    }
  }

  function drawDestinationAndObjectives() {
    if (mode !== "playing") return;
    const destX = width * 0.84;
    const destY = height * 0.52;
    const pulse = 0.5 + Math.sin(elapsed * 2.8) * 0.5;

    // Glowing destination beacon
    context.save();
    const grad = context.createRadialGradient(destX, destY, 6, destX, destY, 44 + pulse * 10);
    grad.addColorStop(0, destinationReached ? "rgba(154, 244, 197, 0.55)" : "rgba(154, 244, 197, 0.28)");
    grad.addColorStop(1, "rgba(154, 244, 197, 0)");
    context.fillStyle = grad;
    context.beginPath();
    context.arc(destX, destY, 44 + pulse * 10, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = destinationReached ? "#b6ffd8" : "rgba(154, 244, 197, 0.75)";
    context.lineWidth = 1.6;
    context.setLineDash([5, 4]);
    context.beginPath();
    context.arc(destX, destY, 28, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = "#b6ffd8";
    context.font = "9px Consolas, monospace";
    context.textAlign = "center";
    context.fillText("GOAL", destX, destY + 42);
    context.restore();

    // Compact objectives checklist card (bottom-right)
    const chainsOk = capstans[0].connected && capstans[1].connected;
    const rotateOk = ratchetTurns >= 3;
    const items = [
      { done: chainsOk, label: "Connect anchor chains" },
      { done: rotateOk, label: `Rotate capstan (${Math.min(ratchetTurns, 3)}/3)` },
      { done: foughtCurrent, label: "Overcome shifting current" },
      { done: destinationReached, label: "Haul barge to GOAL" }
    ];

    const cardW = 198;
    const cardH = 88;
    const cardX = width - cardW - 14;
    const cardY = height - cardH - 14;
    context.save();
    context.fillStyle = "rgba(4, 25, 34, 0.7)";
    context.strokeStyle = "rgba(154, 244, 197, 0.28)";
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(cardX, cardY, cardW, cardH, 5);
    context.fill();
    context.stroke();

    context.font = "9px Consolas, monospace";
    context.textAlign = "left";
    context.fillStyle = "#8bb0a9";
    context.fillText("OBJECTIVES", cardX + 10, cardY + 15);
    items.forEach((item, idx) => {
      const y = cardY + 32 + idx * 15;
      context.fillStyle = item.done ? "#9af4c5" : "#c8ded7";
      context.fillText(`${item.done ? "✓" : "○"} ${item.label}`, cardX + 10, y);
    });
    context.restore();

    // Completion banner
    if (levelComplete) {
      const bw = 260;
      const bh = 64;
      const bx = (width - bw) * 0.5;
      const by = height * 0.26;
      context.save();
      context.fillStyle = "rgba(6, 36, 44, 0.88)";
      context.strokeStyle = "#9af4c5";
      context.lineWidth = 1.6;
      context.beginPath();
      context.roundRect(bx, by, bw, bh, 8);
      context.fill();
      context.stroke();
      context.fillStyle = "#9af4c5";
      context.font = "bold 15px 'Segoe UI', sans-serif";
      context.textAlign = "center";
      context.fillText("LEVEL COMPLETE!", width * 0.5, by + 26);
      context.fillStyle = "#d9eee4";
      context.font = "10px Consolas, monospace";
      context.fillText("All objectives cleared · Great hauling!", width * 0.5, by + 46);
      context.restore();
    }
  }

  function drawTelemetryHUD() {
    if (mode !== "playing") return;
    const destX = width * 0.84;
    const startX = width * 0.23;
    const progress = Math.max(0, Math.min(100, Math.round(((barge.x - startX) / (destX - startX)) * 100)));
    const activeBarriers = levels[currentLevel].hazards ? tideBarriers.filter((b) => b.state === "active").length : 0;
    const cracking = levels[currentLevel].hazards ? floorTiles.filter((t) => t.state === "cracking") : [];
    const minTile = cracking.length ? `${Math.min(...cracking.map((t) => t.timer)).toFixed(1)}s` : "SAFE";
    const tL = Math.round(capstans[0].tension * 100);
    const tR = Math.round(capstans[1].tension * 100);

    const hudX = 14;
    const hudY = height - 86;
    const hudW = 228;
    const hudH = 72;
    context.save();
    context.fillStyle = "rgba(4, 25, 34, 0.72)";
    context.strokeStyle = "rgba(154, 244, 197, 0.28)";
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(hudX, hudY, hudW, hudH, 5);
    context.fill();
    context.stroke();

    context.font = "9px Consolas, monospace";
    context.textAlign = "left";
    context.fillStyle = "#8bb0a9";
    context.fillText(`${levels[currentLevel].label} · PROGRESS ${progress}%`, hudX + 10, hudY + 16);

    // Progress bar
    context.fillStyle = "rgba(154, 244, 197, 0.16)";
    context.fillRect(hudX + 10, hudY + 23, hudW - 20, 4);
    context.fillStyle = "#9af4c5";
    context.fillRect(hudX + 10, hudY + 23, (hudW - 20) * (progress / 100), 4);

    context.fillStyle = "#d4eee3";
    context.fillText(`TENSION  L:${tL}%  R:${tR}%`, hudX + 10, hudY + 42);
    context.fillStyle = activeBarriers > 0 ? "#ff9eab" : "#9af4c5";
    context.fillText(`BARRIERS: ${activeBarriers}/${levels[currentLevel].hazards ? tideBarriers.length : 0}`, hudX + 10, hudY + 57);
    context.fillStyle = cracking.length ? "#ffe09a" : "#9af4c5";
    context.fillText(`TILE: ${minTile}`, hudX + 128, hudY + 57);
    context.restore();
  }

  function drawTutorialHint() {
    if (mode !== "playing" || currentLevel !== 0 || tutorialStep >= 4) return;
    const prompts = [
      "STEP 1/4: Press [E] or click the RIGHT capstan to pull the barge",
      "STEP 2/4: Press [Q] or click the LEFT capstan to lock & balance",
      "STEP 3/4: Press [SPACE] to send a sonar pulse for glow spores",
      "STEP 4/4: Press [R] to release the ratchet pawls and drift free"
    ];
    const text = prompts[tutorialStep];
    context.save();
    context.font = "11px Consolas, monospace";
    const textWidth = context.measureText(text).width;
    const boxW = textWidth + 28;
    const boxH = 28;
    const boxX = (width - boxW) * 0.5;
    const boxY = 18;
    context.fillStyle = "rgba(4, 25, 34, 0.72)";
    context.strokeStyle = "rgba(154, 244, 197, 0.4)";
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(boxX, boxY, boxW, boxH, 4);
    context.fill();
    context.stroke();
    context.fillStyle = "#b6ffd8";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, width * 0.5, boxY + boxH * 0.5);
    context.restore();
  }

  function drawPulses() {
    for (let index = pulses.length - 1; index >= 0; index -= 1) {
      const pulse = pulses[index];
      const progress = pulse.age / 0.85;
      const radius = progress * Math.max(width, height) * 0.72;
      context.save();
      context.globalAlpha = (1 - progress) * 0.75;
      context.strokeStyle = "#a9ffd0";
      context.lineWidth = 2.5 * (1 - progress) + 0.5;
      context.shadowColor = "#8fffc6";
      context.shadowBlur = 15;
      context.beginPath();
      context.arc(pulse.x, pulse.y, radius, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }
  }

  function draw() {
    if (!width || !height) return;
    context.clearRect(0, 0, width, height);
    drawBackground(elapsed);
    drawDistantReef();
    drawWaterCurrents(elapsed);
    drawSeabed(elapsed);
    drawRocks();
    drawSeaPlants(elapsed);
    for (const coral of coralBeds) drawCoral(coral, elapsed);
    drawSpores(elapsed);
    drawParticles();
    drawBubbles(elapsed);
    drawCapstanNetwork();
    drawFloorTiles();
    drawTideBarriers();
    drawPulses();
    drawBarge(elapsed);
    drawDestinationAndObjectives();
    drawTelemetryHUD();
    drawTutorialHint();
  }

  function update(delta) {
    elapsed += delta;
    if (mode !== "playing") return;
    for (let index = pulses.length - 1; index >= 0; index -= 1) {
      pulses[index].age += delta;
      if (pulses[index].age >= 0.85) pulses.splice(index, 1);
    }

    let horizontal = 0;
    let vertical = 0;
    if (keysDown.has("ArrowLeft") || keysDown.has("a") || touchDown.has("left")) horizontal -= 1;
    if (keysDown.has("ArrowRight") || keysDown.has("d") || touchDown.has("right")) horizontal += 1;
    if (keysDown.has("ArrowUp") || keysDown.has("w") || touchDown.has("up")) vertical -= 1;
    if (keysDown.has("ArrowDown") || keysDown.has("s") || touchDown.has("down")) vertical += 1;

    const magnitude = Math.hypot(horizontal, vertical) || 1;
    const force = 740;
    const acceleration = force / barge.mass;
    const maxSpeed = 165;
    barge.vx += (horizontal / magnitude) * acceleration * delta;
    barge.vy += (vertical / magnitude) * acceleration * delta;

    // Shifting underwater ocean currents continuously push the barge
    const cs = levels[currentLevel].currentScale || 1;
    current.x = (Math.sin(elapsed * 0.22) * 58 + Math.cos(elapsed * 0.09) * 26) * cs;
    current.y = Math.cos(elapsed * 0.17) * 24 * cs;
    current.angle = Math.atan2(current.y, current.x);
    current.strength = Math.hypot(current.x, current.y);
    barge.vx += (current.x / barge.mass) * delta;
    barge.vy += (current.y / barge.mass) * delta;

    // Two-node ratchet capstan network (Q = left notch, E = right notch, R = release pawls)
    for (const c of capstans) {
      const targetTension = c.active || c.lockedDist !== null ? (c.active ? 1 : 0.65) : 0;
      c.tension += (targetTension - c.tension) * Math.min(1, delta * 5);
      c.angle += (c.targetAngle - c.angle) * Math.min(1, delta * 10);
      c.active = false;

      // Apply gradual chain tension force and anti-backdrive lock
      if (c.connected && c.lockedDist !== null) {
        const dx = barge.x - c.x;
        const dy = barge.y - (c.y - 40);
        const dist = Math.hypot(dx, dy) || 1;
        if (dist > c.lockedDist) {
          const stretch = dist - c.lockedDist;
          const springForce = Math.min(260, stretch * 9.5) / barge.mass;
          barge.vx -= (dx / dist) * springForce * delta;
          barge.vy -= (dy / dist) * springForce * delta;
          const vDot = (barge.vx * dx + barge.vy * dy) / dist;
          if (vDot > 0) {
            barge.vx -= (dx / dist) * vDot * Math.min(1, delta * 6);
            barge.vy -= (dy / dist) * vDot * Math.min(1, delta * 6);
          }
        }
      }
    }

    // Balanced dual-chain bonus: stabilizes barge against shifting currents
    if (capstans[0].connected && capstans[1].connected && Math.abs(capstans[0].tension - capstans[1].tension) < 0.25 && capstans[0].tension > 0.3) {
      barge.vx *= Math.pow(0.45, delta);
      barge.vy *= Math.pow(0.45, delta);
    }

    // Realistic quadratic underwater resistance + gentle linear damping
    const dragCoeff = 0.0045;
    barge.vx -= barge.vx * Math.abs(barge.vx) * dragCoeff * delta;
    barge.vy -= barge.vy * Math.abs(barge.vy) * dragCoeff * delta;
    barge.vx *= Math.pow(0.18, delta);
    barge.vy *= Math.pow(0.18, delta);
    barge.vx = Math.max(-maxSpeed, Math.min(maxSpeed, barge.vx));
    barge.vy = Math.max(-maxSpeed, Math.min(maxSpeed, barge.vy));
    barge.x += barge.vx * delta;
    barge.y += barge.vy * delta;

    // Smooth hull tilt based on horizontal velocity
    const targetTilt = (barge.vx / maxSpeed) * 0.08;
    barge.tilt += (targetTilt - barge.tilt) * Math.min(1, delta * 5);

    // Boundary collision
    barge.x = Math.max(53, Math.min(width - 52, barge.x));
    barge.y = Math.max(80, Math.min(height * 0.8 - 34, barge.y));

    // Collision detection against seabed rocks
    const floor = height * 0.835;
    for (const rock of rocks) {
      const dx = barge.x - rock.x;
      const dy = barge.y - (floor - rock.ry * 0.2);
      const minX = barge.radius + rock.rx * 0.72;
      const minY = barge.radius * 0.65 + rock.ry;
      if (Math.abs(dx) < minX && Math.abs(dy) < minY) {
        const pushY = minY - Math.abs(dy);
        if (barge.y < floor) {
          barge.y -= pushY * 0.6;
          if (barge.vy > 20) {
            playTone(110, 0.09, "triangle", 0.03);
          }
          barge.vy = Math.min(barge.vy, -18);
          barge.vx *= 0.82;
        }
      }
    }

    for (const particle of particles) {
      particle.y -= particle.speed * delta;
      particle.x += (particle.drift + Math.sin(elapsed + particle.phase) * 3) * delta;
      if (particle.y < -5) {
        particle.y = height + 5;
        particle.x = Math.random() * width;
      }
      if (particle.x < -5) particle.x = width + 5;
      if (particle.x > width + 5) particle.x = -5;
    }

    for (const b of bubbles) {
      b.y -= b.speed * delta;
      if (b.y < -b.radius * 2) {
        b.y = height * 0.85;
        b.x = Math.random() * width;
      }
    }

    let newlyFound = 0;
    for (const spore of spores) {
      if (spore.found) continue;
      const driftY = spore.y + Math.sin(elapsed * 1.4 + spore.phase) * 7;
      if (Math.hypot(spore.x - barge.x, driftY - barge.y) < barge.radius + spore.size + 7) {
        spore.found = true;
        newlyFound += 1;
      }
    }

    // Unstable floor tiles (active on Level 2+ only)
    if (levels[currentLevel].hazards) {
      for (const tile of floorTiles) {
        if (tile.state === "gone") {
          const gx = width * tile.xRatio;
          if (Math.abs(barge.x - gx) < tile.w * 0.42 && barge.y > height * 0.68) {
            playTone(110, 0.35, "sawtooth", 0.045);
            setMode("lost");
            return;
          }
          continue;
        }
        const tx = width * tile.xRatio;
        if (tile.state === "solid" && Math.abs(barge.x - tx) < tile.w * 0.55 && barge.y > height * 0.62) {
          tile.state = "cracking";
          playTone(210, 0.08, "triangle", 0.025);
        } else if (tile.state === "cracking") {
          tile.timer -= delta;
          if (tile.timer <= 0) {
            tile.state = "gone";
            playTone(120, 0.18, "sawtooth", 0.03);
            for (let i = 0; i < 14; i += 1) {
              debrisParticles.push({
                x: tx + (Math.random() - 0.5) * tile.w,
                y: height * 0.81 + Math.random() * 10,
                vx: (Math.random() - 0.5) * 40,
                vy: 15 + Math.random() * 55,
                size: 3 + Math.random() * 4,
                life: 1
              });
            }
          }
        }
      }
      for (let i = debrisParticles.length - 1; i >= 0; i -= 1) {
        const d = debrisParticles[i];
        d.x += d.vx * delta;
        d.y += d.vy * delta;
        d.vy += 90 * delta;
        d.life -= delta * 0.9;
        if (d.life <= 0) debrisParticles.splice(i, 1);
      }
    }

    // Calcifying tide barriers (active on Level 2+ only)
    if (levels[currentLevel].hazards) {
      for (const b of tideBarriers) {
        const cycle = (elapsed + b.phase) % 9;
        b.state = cycle < 4.5 ? "dormant" : cycle < 6.3 ? "warning" : "active";
        if (b.state === "active") {
          const bx = width * b.xRatio;
          const dx = barge.x - bx;
          const minSep = barge.radius + b.width * 0.5;
          if (Math.abs(dx) < minSep) {
            const dir = dx >= 0 ? 1 : -1;
            barge.x = bx + dir * minSep;
            barge.vx = dir * Math.max(40, Math.abs(barge.vx) * 0.6);
            playTone(140, 0.08, "sawtooth", 0.02);
          }
        }
      }
    }

    // Check objectives progress
    const destX = width * 0.84;
    const destY = height * 0.52;
    if (!destinationReached && Math.hypot(barge.x - destX, barge.y - destY) < 55) {
      destinationReached = true;
      playTone(740, 0.25, "sine", 0.05);
    }
    if (!levelComplete && capstans[0].connected && capstans[1].connected && ratchetTurns >= 3 && foughtCurrent && destinationReached) {
      levelComplete = true;
      playVictoryFanfare();
      nextLevelButton.textContent = currentLevel < levels.length - 1 ? "NEXT LEVEL ↗" : "PLAY AGAIN ↗";
      setMode("won");
    }

    if (newlyFound) {
      collected += newlyFound;
      sporeCount.textContent = String(collected).padStart(2, "0");
      playTone(620 + Math.min(collected * 18, 220), 0.18, "sine", 0.045);
      announcement.textContent = newlyFound === 1 ? "Glow spore collected." : `${newlyFound} glow spores collected.`;
      if (announceTimer) window.clearTimeout(announceTimer);
      announceTimer = window.setTimeout(() => {
        announcement.textContent = "";
      }, 1800);
    }

    depthValue.textContent = String(Math.max(8, Math.round(levels[currentLevel].baseDepth + (barge.y / height - 0.53) * 34))).padStart(3, "0");
  }

  function frame(timestamp) {
    const delta = Math.min((timestamp - (lastFrame || timestamp)) / 1000, 0.04);
    lastFrame = timestamp;
    update(delta);
    draw();
    window.requestAnimationFrame(frame);
  }

  function setMode(nextMode) {
    mode = nextMode;
    const isPlaying = mode === "playing";
    startOverlay.classList.toggle("is-hidden", mode !== "ready");
    pauseOverlay.classList.toggle("is-hidden", mode !== "paused");
    winOverlay.classList.toggle("is-hidden", mode !== "won");
    loseOverlay.classList.toggle("is-hidden", mode !== "lost");
    pauseButton.disabled = mode === "ready" || mode === "won" || mode === "lost";
    pauseButton.querySelector(".pause-label").textContent = isPlaying ? "PAUSE" : "RESUME";
    pauseButton.setAttribute("aria-label", isPlaying ? "Pause game" : "Resume game");
    statusText.textContent =
      mode === "playing" ? "DIVE IN PROGRESS" :
      mode === "paused" ? "DIVE PAUSED" :
      mode === "won" ? "STAGE CLEARED" :
      mode === "lost" ? "HULL COMPROMISED" :
      "READY TO DIVE";
    if (mode !== "playing") {
      keysDown.clear();
      touchDown.clear();
    }
  }

  function showMenuPanel(panel) {
    mainMenuPanel.classList.toggle("is-hidden", panel !== "main");
    levelsPanel.classList.toggle("is-hidden", panel !== "levels");
    instructionsPanel.classList.toggle("is-hidden", panel !== "instructions");
  }

  function applyLevel(index) {
    currentLevel = index;
    const level = levels[currentLevel];
    barge.mass = level.mass || 2.2;
    zoneLabel.textContent = level.name;
    levelLabel.textContent = level.label;
    selectedLevelMeta.textContent = level.code;
    depthValue.textContent = String(level.baseDepth).padStart(3, "0");
    levelOptions.forEach((button) => {
      button.classList.toggle("is-active", Number(button.dataset.level) === currentLevel);
    });
    // Reset stage state & hazards
    tutorialStep = currentLevel === 0 ? 0 : 4;
    ratchetTurns = 0;
    foughtCurrent = false;
    destinationReached = false;
    levelComplete = false;
    debrisParticles.length = 0;
    for (const tile of floorTiles) {
      tile.state = "solid";
      tile.timer = 2.0;
    }
    for (const b of tideBarriers) {
      b.state = "dormant";
    }
    for (const c of capstans) {
      c.lockedDist = null;
      c.active = false;
      c.connected = true;
      c.tension = 0;
    }
    seedWorld();
  }

  function startGame() {
    playTone(520, 0.16, "triangle", 0.04);
    setMode("playing");
    canvas.focus({ preventScroll: true });
  }

  function restartGame() {
    collected = 0;
    pulses.length = 0;
    sporeCount.textContent = "00";
    barge.x = width * 0.23;
    barge.y = height * 0.53;
    barge.vx = 0;
    barge.vy = 0;
    applyLevel(currentLevel);
    showMenuPanel("main");
    playTone(440, 0.16, "triangle", 0.04);
    setMode("playing");
    canvas.focus({ preventScroll: true });
  }

  function pauseGame() {
    setMode(mode === "playing" ? "paused" : "playing");
  }

  function playVictoryFanfare() {
    if (!soundEnabled) return;
    [523, 659, 784, 1046].forEach((freq, i) => {
      window.setTimeout(() => playTone(freq, 0.28, "triangle", 0.045), i * 110);
    });
  }

  function sendSonar() {
    if (mode !== "playing") return;
    if (currentLevel === 0 && tutorialStep === 2) tutorialStep = 3;
    playTone(320, 0.28, "sine", 0.045);
    pulses.push({ x: barge.x, y: barge.y, age: 0 });
    for (const spore of spores) {
      if (!spore.found && Math.hypot(spore.x - barge.x, spore.y - barge.y) < Math.min(width, height) * 0.32) {
        spore.found = true;
        collected += 1;
        sporeCount.textContent = String(collected).padStart(2, "0");
        playTone(680, 0.18, "sine", 0.04);
        announcement.textContent = "Sonar found a nearby glow spore.";
        if (announceTimer) window.clearTimeout(announceTimer);
        announceTimer = window.setTimeout(() => {
          announcement.textContent = "";
        }, 1800);
      }
    }
  }

  startButton.addEventListener("click", startGame);
  resumeButton.addEventListener("click", () => setMode("playing"));
  pauseButton.addEventListener("click", pauseGame);
  sonarButton.addEventListener("click", sendSonar);
  touchSonarButton.addEventListener("click", sendSonar);
  levelsButton.addEventListener("click", () => {
    playTone(480, 0.1, "sine", 0.03);
    showMenuPanel("levels");
  });
  instructionsButton.addEventListener("click", () => {
    playTone(480, 0.1, "sine", 0.03);
    showMenuPanel("instructions");
  });
  levelsBackButton.addEventListener("click", () => showMenuPanel("main"));
  instructionsBackButton.addEventListener("click", () => showMenuPanel("main"));
  soundButton.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundState.textContent = soundEnabled ? "ON" : "OFF";
    soundButton.setAttribute("aria-pressed", String(soundEnabled));
    if (soundEnabled) playTone(560, 0.12, "sine", 0.04);
  });
  restartMenuButton.addEventListener("click", restartGame);
  pauseRestartButton.addEventListener("click", restartGame);
  mainMenuButton.addEventListener("click", () => {
    showMenuPanel("main");
    setMode("ready");
  });
  nextLevelButton.addEventListener("click", () => {
    currentLevel = currentLevel < levels.length - 1 ? currentLevel + 1 : 0;
    restartGame();
  });
  winRetryButton.addEventListener("click", restartGame);
  loseRetryButton.addEventListener("click", restartGame);
  winMenuButton.addEventListener("click", () => {
    showMenuPanel("main");
    setMode("ready");
  });
  loseMenuButton.addEventListener("click", () => {
    showMenuPanel("main");
    setMode("ready");
  });
  levelOptions.forEach((button) => {
    button.addEventListener("click", () => {
      applyLevel(Number(button.dataset.level));
      playTone(540, 0.12, "triangle", 0.035);
      showMenuPanel("main");
    });
  });

  function ratchetCapstan(index) {
    if (mode !== "playing") return;
    selectedCapstan = index;
    const c = capstans[index];
    if (!c.connected) {
      playTone(150, 0.08, "sawtooth", 0.02);
      return;
    }
    c.active = true;
    c.notch += 1;
    c.targetAngle += (c.id === "left" ? -1 : 1) * RATCHET_STEP;
    const dx = c.x - barge.x;
    const dy = c.y - 40 - barge.y;
    const dist = Math.hypot(dx, dy) || 1;
    const impulse = 54 / barge.mass;
    barge.vx += (dx / dist) * impulse;
    barge.vy += (dy / dist) * impulse;
    c.lockedDist = Math.max(60, dist - 16);
    ratchetTurns += 1;
    if (Math.hypot(current.x, current.y) > 12) foughtCurrent = true;
    if (currentLevel === 0 && tutorialStep === 0 && index === 1) tutorialStep = 1;
    if (currentLevel === 0 && tutorialStep === 1 && index === 0) tutorialStep = 2;
    playTone(c.id === "left" ? 260 : 300, 0.055, "square", 0.025);
  }

  function toggleChain(index = selectedCapstan) {
    const c = capstans[index];
    c.connected = !c.connected;
    if (!c.connected) {
      c.lockedDist = null;
      c.active = false;
      c.tension = 0;
    }
    playTone(c.connected ? 420 : 180, 0.1, "triangle", 0.03);
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (mode !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    capstans.forEach((c, index) => {
      if (Math.hypot(mx - c.x, my - (c.y - 12)) < 28) {
        selectedCapstan = index;
        if (event.shiftKey) {
          toggleChain(index);
        } else {
          ratchetCapstan(index);
        }
      }
    });
  });

  function releaseRatchets() {
    if (currentLevel === 0 && tutorialStep === 3) tutorialStep = 4;
    for (const c of capstans) {
      c.lockedDist = null;
      c.active = false;
    }
    playTone(190, 0.1, "triangle", 0.03);
  }

  window.addEventListener("keydown", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(event.key)) event.preventDefault();
    if (key === " " && !event.repeat) {
      sendSonar();
      return;
    }
    if (key === "q" && mode === "playing") {
      ratchetCapstan(0);
      return;
    }
    if (key === "e" && mode === "playing") {
      ratchetCapstan(1);
      return;
    }
    if (key === "r" && !event.repeat && mode === "playing") {
      releaseRatchets();
      return;
    }
    if (key === "c" && !event.repeat && mode === "playing") {
      toggleChain(selectedCapstan);
      return;
    }
    if ((key === "p" || key === "Escape") && !event.repeat && mode !== "ready") {
      pauseGame();
      return;
    }
    keysDown.add(key);
  });

  window.addEventListener("keyup", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    keysDown.delete(key);
  });

  window.addEventListener("blur", () => {
    keysDown.clear();
    touchDown.clear();
  });

  controlButtons.forEach((button) => {
    const control = button.dataset.control;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      touchDown.add(control);
    });
    const release = () => touchDown.delete(control);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  });

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  window.requestAnimationFrame(frame);
})();
