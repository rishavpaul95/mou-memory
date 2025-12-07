import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import gsap from 'gsap';

// ============================================================================
// STORY - Nonchalant, "Just miss her"
// ============================================================================
const STORY = [
    "Hey.",
    "Just driving.",
    "Got a bit drunk today.",
    "Nothing serious.",
    "But, you know, ghum ashche na.",
    "Kinda miss you though.",
    "Just a little.",
    "Maybe more than a little.",
    "Oi arki.",
    "See you Monday.."
];

// ============================================================================
// GAME CONFIG
// ============================================================================
const CONFIG = {
    lanes: [-3.5, 0, 3.5],
    baseSpeed: 1.0,
    maxSpeed: 3.5,
    spawnRate: 4500, // ms between spawns
    obstacleChance: 0.4,
};

// ============================================================================
// GAME STATE
// ============================================================================
const game = {
    state: 'intro',
    speed: 0,
    targetSpeed: CONFIG.baseSpeed,
    lane: 1,
    score: 0,
    combo: 0,
    maxCombo: 0,
    memoriesCollected: 0,
    storyIndex: 0,
    distance: 0,
    isInvincible: false,
    shake: 0
};

// ============================================================================
// THREE.JS SETUP
// ============================================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050505);
scene.fog = new THREE.FogExp2(0x050505, 0.02);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 3, 8);
camera.lookAt(0, 0, -10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

// Post-processing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85);
bloom.threshold = 0.1;
bloom.strength = 1.5;
bloom.radius = 0.5;
composer.addPass(bloom);

// ============================================================================
// LIGHTING
// ============================================================================
scene.add(new THREE.AmbientLight(0x222222, 0.5));

const moonLight = new THREE.DirectionalLight(0x8888ff, 0.5);
moonLight.position.set(10, 20, 10);
scene.add(moonLight);

// ============================================================================
// ROAD & ENVIRONMENT
// ============================================================================

// Road surface
const roadGeom = new THREE.PlaneGeometry(12, 600);
const roadMat = new THREE.MeshStandardMaterial({ 
    color: 0x111111, 
    roughness: 0.8,
    metalness: 0.2 
});
const road = new THREE.Mesh(roadGeom, roadMat);
road.rotation.x = -Math.PI / 2;
road.position.z = -200;
scene.add(road);

// Lane dividers
const dividerGeom = new THREE.PlaneGeometry(0.15, 4);
const dividerMat = new THREE.MeshBasicMaterial({ color: 0x444444 });
const dividers = [];

for (let z = 0; z > -300; z -= 15) {
    [-1.75, 1.75].forEach(x => {
        const div = new THREE.Mesh(dividerGeom, dividerMat);
        div.rotation.x = -Math.PI / 2;
        div.position.set(x, 0.01, z);
        scene.add(div);
        dividers.push(div);
    });
}

// Streetlights
const streetlights = [];
for (let i = 0; i < 25; i++) {
    const group = new THREE.Group();
    
    // Pole
    const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 7),
        new THREE.MeshStandardMaterial({ color: 0x222222 })
    );
    pole.position.y = 3.5;
    group.add(pole);

    // Arm
    const arm = new THREE.Mesh(
        new THREE.BoxGeometry(2, 0.1, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x222222 })
    );
    arm.position.set(1, 7, 0);
    group.add(arm);
    
    // Bulb
    const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.25),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    bulb.position.set(2, 6.8, 0);
    group.add(bulb);
    
    // Light
    const light = new THREE.PointLight(0xffffff, 2, 30);
    light.position.set(2, 6.8, 0);
    group.add(light);
    
    const side = i % 2 === 0 ? -6.5 : 6.5;
    group.position.set(side, 0, -i * 20);
    if (side > 0) group.scale.x = -1;
    
    scene.add(group);
    streetlights.push(group);
}

// ============================================================================
// RIGHT SIDE ROAD (VISUAL ONLY)
// ============================================================================
const rightRoad = new THREE.Mesh(roadGeom, roadMat);
rightRoad.rotation.x = -Math.PI / 2;
rightRoad.position.set(13, -0.1, -200); // Offset to the right
scene.add(rightRoad);

// Right side dividers
const rightDividers = [];
for (let z = 0; z > -300; z -= 15) {
    [-1.75, 1.75].forEach(x => {
        const div = new THREE.Mesh(dividerGeom, dividerMat);
        div.rotation.x = -Math.PI / 2;
        div.position.set(13 + x, 0.01, z);
        scene.add(div);
        rightDividers.push(div);
    });
}

// Ambient cars on right side
const ambientCars = [];
const ambientCarGeom = new THREE.BoxGeometry(1.8, 0.6, 4);
const ambientCarMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
const headlightMatAmbient = new THREE.MeshBasicMaterial({ color: 0xffffee });

function spawnAmbientCar() {
    const group = new THREE.Group();
    const body = new THREE.Mesh(ambientCarGeom, ambientCarMat);
    body.position.y = 0.5;
    group.add(body);

    // Headlights facing player (since they come towards us)
    const hL = new THREE.Mesh(new THREE.SphereGeometry(0.15), headlightMatAmbient);
    hL.position.set(0.6, 0.4, 2); // Front is +z for them
    group.add(hL);
    
    const hR = new THREE.Mesh(new THREE.SphereGeometry(0.15), headlightMatAmbient);
    hR.position.set(-0.6, 0.4, 2);
    group.add(hR);

    // Beams
    const beam = new THREE.SpotLight(0xffffee, 5, 40, 0.5, 0.5);
    beam.position.set(0, 0.4, 2);
    beam.target.position.set(0, 0, 20);
    group.add(beam);
    group.add(beam.target);

    // Random lane on right road
    const laneOffset = (Math.floor(Math.random() * 3) - 1) * 3.5;
    group.position.set(13 + laneOffset, 0, -300);
    
    scene.add(group);
    ambientCars.push({ mesh: group, speed: 30 + Math.random() * 20 });
}

// Spawn ambient cars periodically
setInterval(spawnAmbientCar, 2000);

// ============================================================================
// PLAYER CAR
// ============================================================================
const playerCar = new THREE.Group();
scene.add(playerCar);

// Car body
const carBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.6, 4),
    new THREE.MeshStandardMaterial({ color: 0x1a1a2e, metalness: 0.8, roughness: 0.2 })
);
carBody.position.y = 0.5;
playerCar.add(carBody);

// Car roof
const carRoof = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.5, 2),
    new THREE.MeshStandardMaterial({ color: 0x1a1a2e, metalness: 0.8, roughness: 0.2 })
);
carRoof.position.set(0, 1, -0.3);
playerCar.add(carRoof);

// Headlights
const headlightGeom = new THREE.SphereGeometry(0.15);
const headlightMat = new THREE.MeshBasicMaterial({ color: 0xffffee });

const headlightL = new THREE.Mesh(headlightGeom, headlightMat);
headlightL.position.set(-0.6, 0.4, -2);
playerCar.add(headlightL);

const headlightR = new THREE.Mesh(headlightGeom, headlightMat);
headlightR.position.set(0.6, 0.4, -2);
playerCar.add(headlightR);

// Headlight beams
const beamL = new THREE.SpotLight(0xffffee, 8, 80, 0.4, 0.5);
beamL.position.set(-0.6, 0.4, -2);
beamL.target.position.set(-0.6, 0, -40);
playerCar.add(beamL);
playerCar.add(beamL.target);

const beamR = new THREE.SpotLight(0xffffee, 8, 80, 0.4, 0.5);
beamR.position.set(0.6, 0.4, -2);
beamR.target.position.set(0.6, 0, -40);
playerCar.add(beamR);
playerCar.add(beamR.target);

// Taillights
const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff3333 });
const taillightL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.05), taillightMat);
taillightL.position.set(-0.7, 0.4, 2);
playerCar.add(taillightL);

const taillightR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.05), taillightMat);
taillightR.position.set(0.7, 0.4, 2);
playerCar.add(taillightR);

// ============================================================================
// SPAWNABLE OBJECTS
// ============================================================================
const objects = []; // { mesh, type: 'memory' | 'obstacle', lane }

// Memory orb material
const memoryMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });

// Obstacle (other cars) material
const obstacleMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.5, roughness: 0.3 });

function createMemory(lane) {
    const group = new THREE.Group();
    
    // Core
    const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.35, 16, 16),
        memoryMat
    );
    group.add(core);
    
    // Ring
    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.5, 0.05, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0x00ffff })
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    
    group.position.set(CONFIG.lanes[lane], 0.8, -150);
    group.userData = { type: 'memory', lane };
    
    scene.add(group);
    objects.push(group);
}

function createObstacle(lane) {
    const group = new THREE.Group();
    
    // Simple car shape
    const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.5, 3.5),
        obstacleMat
    );
    body.position.y = 0.4;
    group.add(body);
    
    const roof = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 0.4, 1.5),
        obstacleMat
    );
    roof.position.set(0, 0.85, 0);
    group.add(roof);
    
    // Red taillights
    const tailL = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.1, 0.05),
        new THREE.MeshBasicMaterial({ color: 0xff0000 })
    );
    tailL.position.set(-0.6, 0.35, 1.76);
    group.add(tailL);
    
    const tailR = tailL.clone();
    tailR.position.x = 0.6;
    group.add(tailR);
    
    group.position.set(CONFIG.lanes[lane], 0, -150);
    group.userData = { type: 'obstacle', lane };
    
    scene.add(group);
    objects.push(group);
}

function spawnObject() {
    if (game.state !== 'drive') return;
    
    const lane = Math.floor(Math.random() * 3);
    
    // Don't spawn on top of existing objects in same lane
    const blocked = objects.some(o => o.position.z < -100 && o.userData.lane === lane);
    if (blocked) return;
    
    if (Math.random() < CONFIG.obstacleChance) {
        createObstacle(lane);
    } else {
        createMemory(lane);
    }
}

// ============================================================================
// UI
// ============================================================================
const ui = {
    intro: document.getElementById('screen-intro'),
    drive: document.getElementById('screen-drive'),
    end: document.getElementById('screen-end'),
    storyText: document.getElementById('story-text'),
    progressFill: document.getElementById('progress-fill'),
    score: null,
    combo: null
};

// Create score/combo UI
function createGameUI() {
    const scoreDiv = document.createElement('div');
    scoreDiv.id = 'score-display';
    scoreDiv.style.cssText = `
        position: absolute;
        top: 60px;
        right: 20px;
        font-family: 'Inter', sans-serif;
        font-size: 1.2rem;
        color: #ffaa44;
        text-shadow: 0 0 10px rgba(255,170,68,0.5);
    `;
    scoreDiv.textContent = '0';
    ui.drive.appendChild(scoreDiv);
    ui.score = scoreDiv;
    
    const comboDiv = document.createElement('div');
    comboDiv.id = 'combo-display';
    comboDiv.style.cssText = `
        position: absolute;
        top: 90px;
        right: 20px;
        font-family: 'Inter', sans-serif;
        font-size: 0.9rem;
        color: #00ffff;
        opacity: 0;
        transition: opacity 0.3s;
    `;
    ui.drive.appendChild(comboDiv);
    ui.combo = comboDiv;
    
    const speedDiv = document.createElement('div');
    speedDiv.id = 'speed-display';
    speedDiv.style.cssText = `
        position: absolute;
        bottom: 80px;
        left: 20px;
        font-family: 'Inter', monospace;
        font-size: 2rem;
        color: rgba(255,255,255,0.3);
    `;
    ui.drive.appendChild(speedDiv);
    ui.speedDisplay = speedDiv;
}

// ============================================================================
// AUDIO
// ============================================================================
let audioCtx = null;

function initAudio() {
    if (audioCtx) return;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    
    // Engine drone
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    gain.gain.value = 0.03;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    
    // Store for later modulation
    window.engineOsc = osc;
    window.engineGain = gain;
}

function playCollectSound() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    
    // Higher pitch for higher combo
    const baseFreq = 600 + game.combo * 50;
    osc.frequency.setValueAtTime(baseFreq, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 2, audioCtx.currentTime + 0.1);
    
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.5);
}

function playHitSound() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(100, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(30, audioCtx.currentTime + 0.3);
    
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);
}

// ============================================================================
// GAME FUNCTIONS
// ============================================================================

function startGame() {
    console.log('Starting game');
    
    try { initAudio(); } catch(e) { console.warn('Audio failed', e); }
    
    createGameUI();
    
    game.state = 'drive';
    game.speed = 0;
    game.targetSpeed = CONFIG.baseSpeed;
    
    ui.intro.classList.remove('active');
    ui.drive.classList.add('active');
    
    gsap.to(game, { speed: CONFIG.baseSpeed, duration: 2 });
    
    // Start spawning
    setInterval(spawnObject, CONFIG.spawnRate);
}

function changeLane(dir) {
    if (game.state !== 'drive') return;
    if (game.isInvincible) return; // Prevent lane change during hit recovery
    
    const newLane = Math.max(0, Math.min(2, game.lane + dir));
    if (newLane === game.lane) return;
    
    game.lane = newLane;
    
    // Smooth lane change with tilt
    gsap.to(playerCar.position, {
        x: CONFIG.lanes[game.lane],
        duration: 0.25,
        ease: 'power2.out'
    });
    
    gsap.to(playerCar.rotation, {
        z: -dir * 0.15,
        duration: 0.15,
        ease: 'power2.out',
        onComplete: () => {
            gsap.to(playerCar.rotation, { z: 0, duration: 0.2 });
        }
    });
}

function collectMemory() {
    playCollectSound();
    
    game.memoriesCollected++;
    game.combo++;
    game.maxCombo = Math.max(game.maxCombo, game.combo);
    
    // Score with combo multiplier
    const points = 100 * game.combo;
    game.score += points;
    
    // Update UI
    ui.score.textContent = game.score.toLocaleString();
    
    if (game.combo > 1) {
        ui.combo.textContent = `${game.combo}x COMBO`;
        ui.combo.style.opacity = '1';
        gsap.fromTo(ui.combo, { scale: 1.3 }, { scale: 1, duration: 0.2 });
    }
    
    // Speed up slightly
    game.targetSpeed = Math.min(CONFIG.maxSpeed, game.targetSpeed + 0.05);
    
    // Show story text
    if (game.storyIndex < STORY.length) {
        const text = STORY[game.storyIndex];
        ui.storyText.textContent = '"' + text + '"';
        
        // Ensure visibility
        ui.storyText.style.opacity = '1';
        ui.storyText.style.transform = 'translateY(0)';
        
        gsap.fromTo(ui.storyText, 
            { opacity: 0, y: 20 }, 
            { opacity: 1, y: 0, duration: 0.5 }
        );
        
        gsap.to(ui.storyText, { 
            opacity: 0, 
            delay: 5, 
            duration: 1 
        });
        
        game.storyIndex++;
    }
    
    // Update progress
    const progress = Math.min(game.memoriesCollected / STORY.length, 1);
    ui.progressFill.style.width = (progress * 100) + '%';
    
    // Check for ending
    if (game.memoriesCollected >= STORY.length) {
        setTimeout(transitionToEnd, 3000);
    }
}

function hitObstacle() {
    if (game.isInvincible) return;
    
    playHitSound();
    
    game.isInvincible = true;
    game.combo = 0;
    game.shake = 1;
    
    ui.combo.style.opacity = '0';
    
    // Slow down
    game.targetSpeed = Math.max(CONFIG.baseSpeed, game.targetSpeed - 0.5);
    gsap.to(game, { speed: game.targetSpeed * 0.5, duration: 0.2 });
    
    // Visual feedback - flash red
    gsap.to(carBody.material.color, { r: 1, g: 0, b: 0, duration: 0.1 });
    gsap.to(carBody.material.color, { r: 0.1, g: 0.1, b: 0.18, duration: 0.5, delay: 0.1 });
    
    // Recovery
    setTimeout(() => {
        game.isInvincible = false;
        gsap.to(game, { speed: game.targetSpeed, duration: 1 });
    }, 1000);
}

function transitionToEnd() {
    game.state = 'end';
    ui.drive.classList.remove('active');
    ui.end.classList.add('active');
    
    gsap.to(game, { speed: 0, duration: 3 });
    gsap.to(camera.position, { y: 10, z: 0, duration: 3 });
    gsap.to(camera.rotation, { x: -Math.PI/2, duration: 3 });
}

// ============================================================================
// INPUT
// ============================================================================

document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') changeLane(-1);
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') changeLane(1);
});

let touchStartX = 0;
document.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
}, { passive: false });

document.addEventListener('touchmove', (e) => {
    // Prevent scrolling
    e.preventDefault();
}, { passive: false });

document.addEventListener('touchend', (e) => {
    const diff = e.changedTouches[0].clientX - touchStartX;
    // Lower threshold for swipe
    if (diff < -20) changeLane(-1);
    if (diff > 20) changeLane(1);
}, { passive: false });

// Buttons
document.getElementById('btn-start').onclick = function(e) {
    e.preventDefault();
    startGame();
    return false;
};

document.getElementById('btn-replay').onclick = function(e) {
    e.preventDefault();
    location.reload();
    return false;
};

// ============================================================================
// ANIMATION LOOP
// ============================================================================
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();
    const time = clock.getElapsedTime();
    
    if (game.state === 'drive' || game.state === 'end') {
        const moveSpeed = game.speed * 40 * delta;
        
        // Gradually adjust speed
        game.speed += (game.targetSpeed - game.speed) * delta * 2;
        
        // Update engine sound
        if (window.engineOsc) {
            window.engineOsc.frequency.value = 55 + game.speed * 20;
        }
        
        // Move dividers
        dividers.forEach(d => {
            d.position.z += moveSpeed;
            if (d.position.z > 20) d.position.z -= 320;
        });
        
        // Move streetlights
        streetlights.forEach(light => {
            light.position.z += moveSpeed;
            if (light.position.z > 30) light.position.z -= 500;
        });

        // Move right road dividers
        rightDividers.forEach(d => {
            d.position.z += moveSpeed;
            if (d.position.z > 20) d.position.z -= 320;
        });

        // Move ambient cars
        for (let i = ambientCars.length - 1; i >= 0; i--) {
            const car = ambientCars[i];
            // They move towards us, so z increases by their speed + our speed (relative motion)
            car.mesh.position.z += (moveSpeed + car.speed * delta);
            
            if (car.mesh.position.z > 50) {
                scene.remove(car.mesh);
                ambientCars.splice(i, 1);
            }
        }
        
        // Move and check objects
        for (let i = objects.length - 1; i >= 0; i--) {
            const obj = objects[i];
            obj.position.z += moveSpeed;
            
            // Animate memories
            if (obj.userData.type === 'memory') {
                obj.rotation.y += delta * 2;
                obj.children[0].scale.setScalar(1 + Math.sin(time * 5) * 0.15);
            }
            
            // Collision check
            const dx = Math.abs(obj.position.x - playerCar.position.x);
            const dz = obj.position.z;
            
            if (dx < 1.5 && dz > -1 && dz < 3) {
                if (obj.userData.type === 'memory') {
                    scene.remove(obj);
                    objects.splice(i, 1);
                    collectMemory();
                } else if (obj.userData.type === 'obstacle') {
                    hitObstacle();
                    // Push obstacle aside
                    gsap.to(obj.position, { x: obj.position.x + (Math.random() > 0.5 ? 5 : -5), duration: 0.5 });
                    gsap.to(obj.rotation, { y: Math.random() * 2, duration: 0.5 });
                }
            }
            
            // Remove if passed
            if (obj.position.z > 20) {
                scene.remove(obj);
                objects.splice(i, 1);
            }
        }
        
        // Camera follow with shake
        const shakeX = game.shake * (Math.random() - 0.5) * 0.3;
        const shakeY = game.shake * (Math.random() - 0.5) * 0.2;
        camera.position.x = playerCar.position.x * 0.3 + shakeX;
        camera.position.y = 3 + shakeY;
        game.shake *= 0.9; // Decay shake
        
        // Speed display
        if (ui.speedDisplay) {
            const kmh = Math.round(game.speed * 60);
            ui.speedDisplay.textContent = kmh + ' km/h';
        }
        
        // Track distance
        game.distance += moveSpeed;
    }
    
    composer.render();
}

// ============================================================================
// RESIZE
// ============================================================================
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});

// ============================================================================
// START
// ============================================================================
console.log('Game initialized');
animate();
