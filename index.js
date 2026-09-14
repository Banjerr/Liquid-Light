// ✅ Vertex Shader: Standard pass-through
const vertexShader = `
    varying vec2 vUv;
    void main() {
        gl_Position = vec4(position, 1.0);
        vUv = uv;
    }
`;

// ✅ Fragment Shader: Direction fixed!
const fragmentShader = `
    precision highp float;

    varying vec2 vUv;
    
    uniform float u_time;
    uniform float u_bassSpeed;
    uniform float u_vignetteSize; 
    uniform int u_flowDir; // 1 for CW, -1 for CCW

    void main() {
        // Center UV coordinates around 0,0
        vec2 uv = vUv * 2.0 - 1.0;
        
        // --- VIGNETTE LOGIC (The Frame) ---
        float dist = length(uv);
        // Fade out logic based on vignette size slider
        float vignetteFade = smoothstep(1.5 / u_vignetteSize, 2.0 / u_vignetteSize + 0.8, dist); 
        
        // --- ROTATION LOGIC (The Spin) ---
        // FIXED: Now multiplies angle by flowDirection
        float angle = u_time * u_bassSpeed * 0.2 * float(u_flowDir); 
        
        float s = sin(angle);
        float c = cos(angle);
        
        // Rotate UVs based on bass speed and direction
        vec2 rotatedUV = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y) / u_vignetteSize; 
        
        // --- ORGANIC PATTERN GENERATION (Trigonometry-based blobs) ---
        // Create multiple layers of sine waves for organic blob-like shapes
        
        float layer1 = sin(rotatedUV.x * 3.0 + rotatedUV.y * 2.0 + u_time * 0.5);
        float layer2 = sin(rotatedUV.x * 4.0 - rotatedUV.y * 3.0 + u_time * 0.3);
        float layer3 = sin(rotatedUV.x * 2.0 + rotatedUV.y * 4.0 + u_time * 0.8);
        
        // Combine layers to create organic shapes
        float blobPattern = layer1 + layer2 + layer3;
        
        // Add some noise-like randomness
        float hash = fract(sin(dot(rotatedUV.xy, vec2(12.9898,78.233))) * 43758.5453);
        float blobPatternNoisy = blobPattern + hash * 0.3;
        
        // Threshold to create distinct shapes
        float shapeMask = step(0.0, blobPatternNoisy);
        
        // Add smooth transitions
        float shapeSmooth = smoothstep(-0.5, 0.5, blobPatternNoisy) * 0.8 + 0.2;
        
        // --- COLOR GENERATION (The Blobs) ---
        
        // Combine colors: Dark background -> Cyan Liquid -> Bright Highlights
        vec3 baseColor = vec3(0.05, 0.6, 0.8); // Teal liquid center
        vec3 darkColor = vec3(0.02, 0.1, 0.2); // Black outer edges
        
        // Mix colors based on shape and vignette
        vec3 finalColor = mix(darkColor, baseColor, shapeSmooth * (1.0 - vignetteFade) + vignetteFade * 0.4);
        
        // Add glow effect
        finalColor += vignetteFade * vec3(0.0, 0.2, 0.5) * 0.3;
        
        gl_FragColor = vec4(finalColor, 1.0);
    }
`;

const State = {
    isInit: false,
    bassSensitivity: 2.0, // Starting at 2 for subtle movement
    timeSpeed: 1.0,
    vignetteSize: 2.0,
    audioCtx: null,
    renderer: null,
    scene: null,
    camera: null,
    mesh: null,
    material: null,
    clock: null,
    flowDirection: 1 // Default Clockwise
};

function setupRenderer() {
    const canvas = document.createElement('canvas');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const container = document.getElementById('canvas-container');
    if (!container) return null;
    container.appendChild(canvas);

    State.renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: false,
        preserveDrawingBuffer: false
    });

    State.renderer.setClearColor(0x000000);
    State.renderer.setSize(canvas.width, canvas.height);
    return State.renderer;
}

function setupCameraAndMesh(renderer) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const aspect = width / height;
    const frustumSize = 2.0;

    State.camera = new THREE.OrthographicCamera(
        -frustumSize * aspect, frustumSize * aspect, frustumSize, -frustumSize, 0.1, 1000.0
    );

    State.camera.position.z = 2.0;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#000000');

    // Plane Geometry that fills the orthographic view
    const geometry = new THREE.PlaneGeometry(4 * frustumSize, 2 * frustumSize);

    State.material = new THREE.ShaderMaterial({
        uniforms: {
            u_time: { value: 0.0 },
            u_bassSpeed: { value: 0.0 },
            u_vignetteSize: { value: State.vignetteSize },
            u_flowDir: { value: State.flowDirection }
        },
        vertexShader: vertexShader,
        fragmentShader: fragmentShader,
        side: THREE.DoubleSide,
        depthWrite: false,
        transparent: false
    });

    State.mesh = new THREE.Mesh(geometry, State.material);
    State.scene = scene;
    State.scene.add(State.mesh);

    return { scene: State.scene, camera: State.camera };
}

function setupInputs() {
    // 1. Vignette Slider
    const vignetteSizeInput = document.getElementById('vignette-size');
    if (vignetteSizeInput) {
        vignetteSizeInput.addEventListener('input', (e) => {
            State.vignetteSize = parseFloat(e.target.value);
            if (State.material) {
                State.material.uniforms.u_vignetteSize.value = State.vignetteSize;
            }
        });
    }

    // 2. Bass/Speed Slider (Controls Blob Movement)
    const bassInput = document.getElementById('bass-sens');
    if (bassInput) {
        bassInput.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            State.bassSensitivity = val;
            console.log('Bass/Speed changed:', val);
            // Pass this directly to the shader
            if (State.material) {
                State.material.uniforms.u_bassSpeed.value = val * 0.15;
            }
        });
    }

    // 3. Flow Direction Buttons (FIXED TO WORK NOW)
    const dir1Btn = document.getElementById('dir-1');
    if (dir1Btn) {
        dir1Btn.addEventListener('click', () => {
            State.flowDirection = 1;
            console.log('Flow: Clockwise');
            if (State.material) State.material.uniforms.u_flowDir.value = 1;
        });
    }

    const dir2Btn = document.getElementById('dir-2');
    if (dir2Btn) {
        dir2Btn.addEventListener('click', () => {
            State.flowDirection = -1;
            console.log('Flow: Counter-Clockwise');
            if (State.material) State.material.uniforms.u_flowDir.value = -1;
        });
    }

    // 4. UI Controls (Fixed variable declaration here)
    const toggleBtn = document.getElementById('toggle-ui');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            const uiLayer = document.getElementById('ui-layer');
            uiLayer.style.display = uiLayer.style.display === 'none' ? 'block' : 'none';
        });
    }

    const resetBtn = document.getElementById('reset-visuals');
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            State.bassSensitivity = 2.0;
            State.vignetteSize = 2.0;
            vignetteSizeInput.value = 2.0;
            bassInput.value = 2;
            if (State.material) {
                State.material.uniforms.u_bassSpeed.value = 0.3;
                State.material.uniforms.u_vignetteSize.value = 2.0;
            }
        });
    }
}

function handleResize() {
    if (!State.camera || !State.renderer) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const aspect = width / height;
    const frustumSize = 2.0;

    State.camera.left = -frustumSize * aspect;
    State.camera.right = frustumSize * aspect;
    State.camera.top = frustumSize;
    State.camera.bottom = -frustumSize;
    State.camera.updateProjectionMatrix();
    State.renderer.setSize(width, height);
}

function initClock() {
    State.clock = new THREE.Clock();
}

// Animation Loop
function animate() {
    requestAnimationFrame(animate);

    const elapsedTime = State.clock.getElapsedTime();

    // Update Shader Time
    if (State.material) {
        State.material.uniforms.u_time.value = elapsedTime;
    }

    if (State.scene && State.camera && State.renderer) {
        State.renderer.render(State.scene, State.camera);
    }
}

function init() {
    try {
        console.log('🚀 Starting Phase 2 Initialization...');
        const renderer = setupRenderer();
        const { scene, camera } = setupCameraAndMesh(renderer);

        State.scene = scene;
        State.camera = camera;

        const uiLayer = document.getElementById('ui-layer');
        if (uiLayer) {
            setupInputs(); // Only called once
        }

        initClock();
        animate();

        // Remove Loading Screens
        const loader = document.getElementById('loader');
        if (loader) loader.style.display = 'none';

        const startScreen = document.getElementById('start-screen');
        if (startScreen) startScreen.style.display = 'none';

        uiLayer.style.display = 'block';

    } catch (err) {
        console.error('❌ Initialization failed:', err);
    }
}

window.addEventListener('resize', handleResize);

document.getElementById('start-btn').addEventListener('click', () => {
    if (!State.isInit) {
        State.isInit = true;
        init();

        // Audio Context Setup
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (window.AudioContext && !State.audioCtx) {
                State.audioCtx = new AudioContext();
            }
        } catch (err) { console.log("Audio not supported"); }
    }
});