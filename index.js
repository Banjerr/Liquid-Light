const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

const fragmentShader = `
  precision highp float;
  varying vec2 vUv;
  uniform float u_time;
  uniform float u_flowRate;
  uniform float u_flowDir;
  uniform float u_frameSize;
  uniform float u_aspect;
  uniform float u_chaosLevel;
  uniform float u_stir;
  uniform vec2 u_pointer;
  uniform vec3 u_bgColor;
  uniform vec3 u_blobColor;
  uniform vec4 u_drops[12];

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float sum = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 4; i++) {
      sum += noise(p) * amplitude;
      p = mat2(1.62, 1.18, -1.18, 1.62) * p;
      amplitude *= 0.5;
    }
    return sum;
  }

  vec2 flowSpace(vec2 point, float t, float stirAmount) {
    vec2 pointer = vec2((u_pointer.x - 0.5) * 2.0 * u_aspect, (u_pointer.y - 0.5) * 2.0);
    vec2 fromPointer = point - pointer;
    float pointerRadius = length(fromPointer);
    float influence = exp(-pointerRadius * 4.0) * stirAmount;
    float ripple = sin(pointerRadius * 17.0 - u_time * 5.5) * influence * 0.12;
    point += fromPointer / (pointerRadius + 0.01) * ripple;
    point += vec2(-fromPointer.y, fromPointer.x) * influence * 0.18;

    float rotation = t * 0.36;
    float cs = cos(rotation);
    float sn = sin(rotation);
    point = mat2(cs, -sn, sn, cs) * point;
    return point + vec2(t * 0.26, -t * 0.17);
  }

  void main() {
    vec2 screen = vUv * 2.0 - 1.0;
    vec2 p = vec2(screen.x * u_aspect, screen.y);
    float motion = 0.035 + u_flowRate * 0.17;
    float t = u_time * motion * u_flowDir;
    vec2 flowPosition = flowSpace(p, t, u_stir);
    float dropInk = 0.0;
    float dropRim = 0.0;

    for (int i = 0; i < 12; i++) {
      vec4 drop = u_drops[i];
      float dropEnabled = step(0.0001, drop.w);
      float age = max(u_time - drop.z, 0.0);
      float fade = exp(-age * 0.045) * dropEnabled;
      vec2 dropPosition = vec2((drop.x - 0.5) * 2.0 * u_aspect, (drop.y - 0.5) * 2.0);
      float birthFlow = drop.z * motion * u_flowDir;
      vec2 center = flowSpace(dropPosition, birthFlow, 0.0);
      vec2 fromDrop = flowPosition - center;
      float distanceToDrop = length(fromDrop);
      float dropRadius = drop.w * (1.0 + age * 0.025);
      float seed = float(i) * 5.17;
      float edgeNoise = noise(fromDrop * 18.0 + vec2(t * 0.24 + seed, -t * 0.17 - seed));
      float edgeDetail = noise(fromDrop * 31.0 + vec2(-t * 0.13 + seed, t * 0.19 + seed));
      float irregularity = ((edgeNoise - 0.5) * 0.72 + (edgeDetail - 0.5) * 0.34) * dropRadius;
      float warpedDistance = distanceToDrop + irregularity;
      float body = (1.0 - smoothstep(dropRadius * 0.54, dropRadius * 1.22, warpedDistance)) * fade;
      float rim = exp(-pow((warpedDistance - dropRadius) * 32.0, 2.0)) * fade;
      dropInk = 1.0 - (1.0 - dropInk) * (1.0 - body * 0.88);
      dropRim = max(dropRim, rim);
      flowPosition += fromDrop / (distanceToDrop + 0.01) * body * 0.035;
    }

    vec2 drift = vec2(t * 0.26, -t * 0.17);
    vec2 warp = vec2(
      fbm(flowPosition * 1.25 + drift),
      fbm(flowPosition * 1.25 + vec2(5.2, 1.3) - drift)
    ) - 0.5;
    float scale = 1.1 + u_chaosLevel * 0.45;
    float field = fbm(flowPosition * scale + warp * (1.3 + u_chaosLevel * 0.65) + drift);
    float secondField = fbm(flowPosition * (1.55 + u_chaosLevel * 0.8) - warp * 1.2 - drift * 0.7);
    float dye = smoothstep(0.39, 0.66, field + (secondField - 0.5) * 0.12);
    float meniscus = 1.0 - smoothstep(0.012, 0.055, abs(field - 0.515));

    vec3 color = mix(u_bgColor, u_blobColor, dye);
    vec3 pearly = mix(u_blobColor, vec3(0.88, 0.98, 0.91), 0.36);
    color = mix(color, pearly, meniscus * 0.52);
    color += u_blobColor * (1.0 - smoothstep(0.0, 0.22, abs(field - 0.515))) * 0.08;
    color = mix(color, u_blobColor, clamp(dropInk * 0.84, 0.0, 0.84));
    color = mix(color, pearly, clamp(dropRim * 0.68, 0.0, 0.68));

    float distanceToEdge = length(vec2(screen.x, screen.y));
    float frame = 1.0 - smoothstep(0.96 * u_frameSize, 1.075 * u_frameSize, distanceToEdge);
    float edgeGlow = exp(-pow((distanceToEdge - 0.94 * u_frameSize) * 21.0, 2.0)) * 0.18;
    color += u_blobColor * edgeGlow;
    color *= frame;

    gl_FragColor = vec4(color, 1.0);
  }
`;

const DEFAULTS = {
  flowRate: 0.7,
  frameSize: 1.2,
  chaosLevel: 1.0,
  direction: 1,
  preset: 'midnight',
  bgColor: '#071c35',
  blobColor: '#22d6bd'
};

const PRESETS = {
  midnight: { bgColor: '#071c35', blobColor: '#22d6bd' },
  ultraviolet: { bgColor: '#170c36', blobColor: '#dd56d7' },
  heatwave: { bgColor: '#35121d', blobColor: '#ffb347' }
};

const DROP_LIMIT = 12;

const State = {
  renderer: null,
  scene: null,
  camera: null,
  material: null,
  clock: null,
  isInit: false,
  pointerDown: false,
  pointer: { x: -10, y: -10 },
  gesture: null,
  drops: [],
  stir: 0,
  settings: { ...DEFAULTS }
};

function restoreSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem('liqlight-settings') || '{}');
    State.settings = { ...DEFAULTS, ...saved };
    if (!PRESETS[State.settings.preset] && State.settings.preset !== 'custom') {
      State.settings = { ...DEFAULTS };
    }
  } catch {
    State.settings = { ...DEFAULTS };
  }
}

function persistSettings() {
  try {
    localStorage.setItem('liqlight-settings', JSON.stringify(State.settings));
  } catch {
    // Private browsing or storage restrictions should not interrupt the show.
  }
}

function updateUniforms() {
  if (!State.material) return;
  const { flowRate, frameSize, chaosLevel, direction, bgColor, blobColor } = State.settings;
  const uniforms = State.material.uniforms;
  uniforms.u_flowRate.value = Number(flowRate);
  uniforms.u_frameSize.value = Number(frameSize);
  uniforms.u_chaosLevel.value = Number(chaosLevel);
  uniforms.u_flowDir.value = Number(direction);
  uniforms.u_bgColor.value.set(bgColor);
  uniforms.u_blobColor.value.set(blobColor);
}

function syncControls() {
  const { flowRate, frameSize, chaosLevel, direction, preset, bgColor, blobColor } = State.settings;
  document.getElementById('flow-rate').value = flowRate;
  document.getElementById('vignette-size').value = frameSize;
  document.getElementById('chaos-level').value = chaosLevel;
  document.getElementById('chaos-value').value = Number(chaosLevel).toFixed(1);
  document.getElementById('preset-select').value = preset;
  document.getElementById('color-bg').value = bgColor;
  document.getElementById('color-blob').value = blobColor;
  document.getElementById('flow-value').value = Number(flowRate).toFixed(1);
  document.getElementById('frame-value').value = `${Number(frameSize).toFixed(1)}×`;
  const directionButton = document.getElementById('direction-btn');
  directionButton.innerHTML = `${direction === 1 ? '↻' : '↺'} <span>${direction === 1 ? 'Clockwise' : 'Counter-clockwise'}</span>`;
  directionButton.setAttribute('aria-label', `Change flow direction. Current: ${direction === 1 ? 'clockwise' : 'counter-clockwise'}`);
}

function setupRenderer() {
  const host = document.getElementById('canvas-container');
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor('#05070d', 1);
  host.replaceChildren(renderer.domElement);
  State.renderer = renderer;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      u_time: { value: 0 },
      u_flowRate: { value: Number(State.settings.flowRate) },
      u_flowDir: { value: Number(State.settings.direction) },
      u_frameSize: { value: Number(State.settings.frameSize) },
      u_aspect: { value: window.innerWidth / window.innerHeight },
      u_chaosLevel: { value: Number(State.settings.chaosLevel) },
      u_stir: { value: 0 },
      u_pointer: { value: new THREE.Vector2(-10, -10) },
      u_drops: { value: Array.from({ length: DROP_LIMIT }, () => new THREE.Vector4(-10, -10, 0, 0)) },
      u_bgColor: { value: new THREE.Color(State.settings.bgColor) },
      u_blobColor: { value: new THREE.Color(State.settings.blobColor) }
    },
    vertexShader,
    fragmentShader,
    depthWrite: false,
    depthTest: false
  });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  State.scene = scene;
  State.camera = camera;
  State.material = material;
  State.clock = new THREE.Clock();
  syncControls();
  updateUniforms();
  attachPointerControls(renderer.domElement);
}

function syncDropUniforms() {
  if (!State.material) return;
  const uniforms = State.material.uniforms.u_drops.value;
  for (let i = 0; i < DROP_LIMIT; i += 1) {
    const drop = State.drops[i];
    uniforms[i].set(drop ? drop.x : -10, drop ? drop.y : -10, drop ? drop.born : 0, drop ? drop.radius : 0);
  }
  State.material.uniformsNeedUpdate = true;
}

function spawnDrop(x, y) {
  const now = State.material.uniforms.u_time.value;
  State.drops = State.drops.filter((drop) => now - drop.born < 55);
  if (State.drops.length >= DROP_LIMIT) State.drops.shift();
  State.drops.push({ x, y, born: now, radius: 0.04 + Math.random() * 0.025 });
  syncDropUniforms();
}

function attachPointerControls(canvas) {
  canvas.addEventListener('pointerdown', (event) => {
    State.pointerDown = true;
    State.gesture = {
      startedAt: performance.now(),
      startX: event.clientX,
      startY: event.clientY,
      maxMovement: 0
    };
    State.stir = 1;
    if (State.material) State.material.uniforms.u_stir.value = 1;
    canvas.setPointerCapture(event.pointerId);
    updatePointer(event);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!State.pointerDown || !State.gesture) return;
    const movement = Math.hypot(event.clientX - State.gesture.startX, event.clientY - State.gesture.startY);
    State.gesture.maxMovement = Math.max(State.gesture.maxMovement, movement);
    updatePointer(event);
  });
  canvas.addEventListener('pointerup', (event) => {
    const gesture = State.gesture;
    State.pointerDown = false;
    State.gesture = null;
    if (!gesture) return;
    updatePointer(event);
    const movement = Math.max(gesture.maxMovement, Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY));
    if (shouldCreateDrop(performance.now() - gesture.startedAt, movement)) {
      spawnDrop(State.pointer.x, State.pointer.y);
    }
  });
  const cancel = () => {
    State.pointerDown = false;
    State.gesture = null;
  };
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);
}

function updatePointer(event) {
  const rect = State.renderer.domElement.getBoundingClientRect();
  State.pointer.x = (event.clientX - rect.left) / rect.width;
  State.pointer.y = 1 - (event.clientY - rect.top) / rect.height;
  if (State.material) State.material.uniforms.u_pointer.value.set(State.pointer.x, State.pointer.y);
  State.stir = Math.max(State.stir, 0.72);
}

function setPanelVisible(visible) {
  document.getElementById('ui-layer').hidden = !visible;
  document.getElementById('show-ui').hidden = visible;
}

function setupInputs() {
  const flowInput = document.getElementById('flow-rate');
  const frameInput = document.getElementById('vignette-size');
  const presetInput = document.getElementById('preset-select');
  const bgInput = document.getElementById('color-bg');
  const blobInput = document.getElementById('color-blob');

  flowInput.addEventListener('input', () => {
    State.settings.flowRate = Number(flowInput.value);
    document.getElementById('flow-value').value = Number(flowInput.value).toFixed(1);
    updateUniforms();
    persistSettings();
  });
  frameInput.addEventListener('input', () => {
    State.settings.frameSize = Number(frameInput.value);
    document.getElementById('frame-value').value = `${Number(frameInput.value).toFixed(1)}×`;
    updateUniforms();
    persistSettings();
  });
  const chaosInput = document.getElementById('chaos-level');
  chaosInput.addEventListener('input', () => {
    State.settings.chaosLevel = Number(chaosInput.value);
    document.getElementById('chaos-value').value = Number(chaosInput.value).toFixed(1);
    updateUniforms();
    persistSettings();
  });
  presetInput.addEventListener('change', () => {
    const colors = PRESETS[presetInput.value];
    State.settings.preset = presetInput.value;
    if (colors) Object.assign(State.settings, colors);
    syncControls();
    updateUniforms();
    persistSettings();
  });
  for (const input of [bgInput, blobInput]) {
    input.addEventListener('input', () => {
      State.settings.preset = 'custom';
      State.settings.bgColor = bgInput.value;
      State.settings.blobColor = blobInput.value;
      presetInput.value = 'custom';
      updateUniforms();
      persistSettings();
    });
  }
  document.getElementById('direction-btn').addEventListener('click', () => {
    State.settings.direction *= -1;
    syncControls();
    updateUniforms();
    persistSettings();
  });
  document.getElementById('reset-visuals').addEventListener('click', () => {
    State.settings = { ...DEFAULTS };
    syncControls();
    updateUniforms();
    persistSettings();
  });
  document.getElementById('toggle-ui').addEventListener('click', () => setPanelVisible(false));
  document.getElementById('show-ui').addEventListener('click', () => setPanelVisible(true));
  document.getElementById('start-btn').addEventListener('click', startShow);
  window.addEventListener('resize', handleResize);
  window.addEventListener('keydown', (event) => {
    if (event.repeat || event.target.matches('input, select, textarea, button')) return;
    if (event.key.toLowerCase() === 'h') setPanelVisible(document.getElementById('ui-layer').hidden);
    if (event.key.toLowerCase() === 'f') toggleFullscreen();
  });
  document.getElementById('stage').addEventListener('pointerdown', () => {
    document.getElementById('stir-hint').classList.add('fade');
  }, { once: true });
}

function handleResize() {
  if (!State.renderer || !State.camera || !State.material) return;
  State.renderer.setSize(window.innerWidth, window.innerHeight);
  State.material.uniforms.u_aspect.value = window.innerWidth / window.innerHeight;
}

function animate() {
  requestAnimationFrame(animate);
  if (!State.material) return;
  const uniforms = State.material.uniforms;
  uniforms.u_time.value = State.clock.getElapsedTime();
  uniforms.u_stir.value = THREE.MathUtils.damp(uniforms.u_stir.value, State.pointerDown ? 1 : 0, 4.5, 1 / 60);
  if (State.scene && State.camera && State.renderer) {
    State.renderer.render(State.scene, State.camera);
  }
}

function startShow() {
  if (State.isInit) return;
  try {
    if (!window.THREE) throw new Error('Three.js could not be loaded. Check your connection and reload the page.');
    setupRenderer();
    State.isInit = true;
    animate();
    document.getElementById('start-screen').classList.add('leaving');
    document.getElementById('ui-layer').hidden = false;
    window.setTimeout(() => {
      document.getElementById('start-screen').hidden = true;
    }, 850);
    window.setTimeout(() => document.getElementById('stir-hint').classList.add('fade'), 6500);
  } catch (error) {
    const message = document.getElementById('error-message');
    message.textContent = error.message || 'Unable to start the visualizer.';
    message.hidden = false;
    console.error('Liquid Light initialization failed:', error);
  }
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  restoreSettings();
  syncControls();
  setupInputs();
});
