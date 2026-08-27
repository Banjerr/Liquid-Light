// === STATE ===
const State = {
    isInit: false,
    bassSensitivity: 0.5,
    midSensitivity: 0.3,
    timeSpeed: 1.0,
    baseColor: new THREE.Color('#00ffff'),
    renderer: null,
    mesh: null,
    scene: null,
    camera: null,
    clock: null
};

// === SETUP CANVAS AND APPEND TO DOM ===
function setupCanvasAndRenderer() {
    const canvas = document.createElement('canvas');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';
    canvas.style.display = 'block';
    
    const container = document.getElementById('canvas-container');
    if (!container) {
        console.error('❌ Canvas container not found! Creating fallback.');
        return null;
    }
    
    container.appendChild(canvas);
    console.log('✅ Canvas created:', canvas.width, 'x', canvas.height);
    
    const renderer = new THREE.WebGLRenderer({ 
        canvas: canvas,
        antialias: true,
        preserveDrawingBuffer: false
    });
    
    renderer.setSize(canvas.width, canvas.height);
    console.log('✅ WebGL renderer created');
    
    return renderer;
}

// === SETUP SCENE AND CAMERA ===
function setupSceneAndCamera(renderer) {
    if (!renderer) return null;
    
    State.scene = new THREE.Scene();
    State.scene.background = new THREE.Color('#000');
    console.log('✅ Scene created with black background');
    
    const aspectRatio = renderer.domElement.width / renderer.domElement.height;
    State.camera = new THREE.PerspectiveCamera(75, aspectRatio, 0.1, 1000);
    State.camera.position.z = 5; // Critical: Move camera back to see mesh
    console.log('✅ Camera created at position Z=5');
    
    return State.camera;
}

// === SETUP MESH ===
function setupMesh(renderer, scene) {
    if (!renderer || !scene) return null;
    
    const geometry = new THREE.PlaneGeometry(20, 20);
    const material = new THREE.MeshBasicMaterial({ 
        color: State.baseColor,
        side: THREE.DoubleSide,
        depthWrite: false // Important for additive blending
    });
    
    State.mesh = new THREE.Mesh(geometry, material);
    scene.add(State.mesh);
    
    State.mesh.rotation.x = Math.PI / 2; // Face camera correctly
    console.log('✅ Mesh created, added to scene, and rotated');
    
    return State.mesh;
}

// === SETUP UI LISTENERS ===
function setupInputs() {
    const bassInput = document.getElementById('bass-sens');
    if (bassInput) {
        bassInput.addEventListener('input', (e) => {
            State.bassSensitivity = parseFloat(e.target.value);
            console.log('Bass slider changed:', State.bassSensitivity);
        });
    }

    const midInput = document.getElementById('mid-sens');
    if (midInput) {
        midInput.addEventListener('input', (e) => {
            State.midSensitivity = parseFloat(e.target.value);
            console.log('Mid slider changed:', State.midSensitivity);
        });
    }

    const timeInput = document.getElementById('time-speed');
    if (timeInput) {
        timeInput.addEventListener('input', (e) => {
            State.timeSpeed = parseFloat(e.target.value);
            console.log('Time slider changed:', State.timeSpeed);
        });
    }

    // Reset button
    const resetBtn = document.getElementById('reset-visuals');
    if (resetBtn && State.mesh) {
        resetBtn.addEventListener('click', () => {
            State.bassSensitivity = 0.5;
            State.midSensitivity = 0.3;
            State.timeSpeed = 1.0;
            State.material.color.setHex(0x00ffff);
            console.log('🔄 Visuals reset');
        });
    }

    // Toggle UI button
    const toggleBtn = document.getElementById('toggle-ui');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            const uiLayer = document.getElementById('ui-layer');
            if (uiLayer) {
                uiLayer.style.display = uiLayer.style.display === 'none' ? 'block' : 'none';
                console.log(uiLayer.style.display === 'none' ? 'UI shown' : 'UI hidden');
            }
        });
    }
}

// === INIT FUNCTION (ALL Three.js Setup Here) ===
function init() {
    console.log('🚀 Initializing Three.js...');
    
    try {
        // Step 1: Create canvas element and append to DOM
        const renderer = setupCanvasAndRenderer();
        if (!renderer) {
            throw new Error('Failed to create WebGL renderer');
        }
        
        State.renderer = renderer;
        
        // Step 2: Setup scene and camera
        const camera = setupSceneAndCamera(renderer);
        if (!camera) {
            throw new Error('Failed to create scene/camera');
        }
        
        // Step 3: Create and add mesh
        const mesh = setupMesh(renderer, State.scene);
        if (!mesh) {
            throw new Error('Failed to create mesh');
        }
        
        // Step 4: Setup UI listeners
        setupInputs();
        
        // Step 5: Hide overlays
        const loader = document.getElementById('loader');
        if (loader) loader.style.display = 'none';
        
        const startScreen = document.getElementById('start-screen');
        if (startScreen) startScreen.style.display = 'none';
        
        console.log('✅ All Three.js objects created successfully!');
        
        // Step 6: Start animation loop
        State.clock = new THREE.Clock();
        
        function animate() {
            requestAnimationFrame(animate);
            
            const elapsedTime = State.clock.getElapsedTime();
            
            if (State.mesh) {
                State.mesh.rotation.x += 0.01 * State.timeSpeed;
                State.mesh.rotation.y += 0.01 * State.timeSpeed;
            }
            
            State.renderer.render(State.scene, State.camera);
        }
        
        animate();
        
        // Step 7: Initialize audio context (after user gesture)
        initAudio();
        
        console.log('🎨 Initialization complete - visuals should now be visible!');
    } catch (err) {
        console.error('❌ Initialization failed:', err.message);
        document.getElementById('loader').style.display = 'none';
    }
}

// === WINDOW RESIZE HANDLER ===
window.addEventListener('resize', () => {
    if (!State.renderer || !State.camera) return;
    
    const width = window.innerWidth;
    const height = window.innerHeight;
    
    State.camera.aspect = width / height;
    State.camera.updateProjectionMatrix();
    
    const canvas = State.renderer.domElement;
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';
    
    State.renderer.setSize(width, height);
    console.log('📐 Window resized to:', width, 'x', height);
});

// === AUDIO CONTEXT ===
function initAudio() {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (State.audioCtx) return; // Already initialized
        
        State.audioCtx = new AudioContext();
        console.log('✅ Audio Context initialized');
        
        // Resume if suspended (some browsers autoplay policy)
        if (State.audioCtx.state === 'suspended') {
            State.audioCtx.resume().catch(err => 
                console.error('Audio resume failed:', err)
            );
        }
    } catch (err) {
        console.error('❌ Audio initialization failed:', err);
    }
}

// === START BUTTON HANDLER ===
document.getElementById('start-btn').addEventListener('click', () => {
    console.log('👆 Start button clicked! Calling init()...');
    
    // Prevent re-initialization
    if (State.isInit) {
        console.log('System already initialized');
        return;
    }
    
    State.isInit = true;
    init();
});

// === DEBUG LOGS ===
console.log('🚀 Liquid Light System ready - click "Start" to initialize');
