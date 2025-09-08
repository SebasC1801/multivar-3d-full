// Importar Three.js y OrbitControls desde node_modules
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Escena
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf0f0f0);

// Cámara (más cerca del origen)
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(10, 10, 10);

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Controles
const controls = new OrbitControls(camera, renderer.domElement);
controls.update();
controls.enableDamping = true; // suaviza movimientos
controls.dampingFactor = 0.05;
controls.minDistance = 2; // mínimo zoom
controls.maxDistance = 50; // máximo zoom
controls.target.set(0, 0, 0); // mirar al centro
controls.update();

// Luces
const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
directionalLight.position.set(10, 20, 10);
scene.add(directionalLight);
const ambientLight = new THREE.AmbientLight(0x404040, 0.25);
scene.add(ambientLight);
scene.add(new THREE.AxesHelper(5));

// Tema
function getSystemTheme() {
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
}

function applyTheme(theme) {
    const resolved = theme === 'system' ? getSystemTheme() : theme;
    document.documentElement.setAttribute('data-theme', resolved === 'dark' ? 'dark' : 'light');
    scene.background = new THREE.Color(resolved === 'dark' ? 0x0b1020 : 0xf0f0f0);
    directionalLight.intensity = resolved === 'dark' ? 1.1 : 1.0;
    ambientLight.intensity = resolved === 'dark' ? 0.35 : 0.25;
}

// Variables para gráficos actuales
let surfaceMesh = null;
let wireframeMesh = null;
let pointsObj = null;

// Función para crear superficie como malla
function createSurfaceFromData(X, Y, Z) {
    const geometry = new THREE.BufferGeometry();
    const vertices = [];
    const indices = [];
    const colors = [];

    const zMin = Math.min(...Z.flat());
    const zMax = Math.max(...Z.flat());

    const rows = Y.length;
    const cols = X.length;

    // Vertices y colores
    for (let i = 0; i < rows; i++) {
        for (let j = 0; j < cols; j++) {
            const x = X[j];
            const y = Y[i];
            const z = Z[i][j];
            vertices.push(x, y, z);
            colors.push(
                (x - X[0]) / (X[X.length - 1] - X[0]),
                (y - Y[0]) / (Y[Y.length - 1] - Y[0]),
                (z - zMin) / (zMax - zMin)
            );
        }
    }

    // Índices para formar triángulos
    for (let i = 0; i < rows - 1; i++) {
        for (let j = 0; j < cols - 1; j++) {
            const a = i * cols + j;
            const b = i * cols + j + 1;
            const c = (i + 1) * cols + j;
            const d = (i + 1) * cols + j + 1;

            indices.push(a, b, d);
            indices.push(a, d, c);
        }
    }

    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        flatShading: false,
    });

    return new THREE.Mesh(geometry, material);
}

function createWireframeFromData(X, Y, Z) {
    const rows = Y.length;
    const cols = X.length;
    const geometry = new THREE.BufferGeometry();
    const positions = [];

    for (let i = 0; i < rows; i++) {
        for (let j = 0; j < cols - 1; j++) {
            const a = { x: X[j], y: Y[i], z: Z[i][j] };
            const b = { x: X[j + 1], y: Y[i], z: Z[i][j + 1] };
            positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
    }
    for (let j = 0; j < cols; j++) {
        for (let i = 0; i < rows - 1; i++) {
            const a = { x: X[j], y: Y[i], z: Z[i][j] };
            const b = { x: X[j], y: Y[i + 1], z: Z[i + 1][j] };
            positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const material = new THREE.LineBasicMaterial({ color: 0x3b82f6, linewidth: 1 });
    return new THREE.LineSegments(geometry, material);
}

function createPointsFromData(X, Y, Z) {
    const rows = Y.length;
    const cols = X.length;
    const positions = [];
    const colors = [];

    const zMin = Math.min(...Z.flat());
    const zMax = Math.max(...Z.flat());

    for (let i = 0; i < rows; i++) {
        for (let j = 0; j < cols; j++) {
            const x = X[j];
            const y = Y[i];
            const z = Z[i][j];
            positions.push(x, y, z);
            colors.push(
                (x - X[0]) / (X[X.length - 1] - X[0]),
                (y - Y[0]) / (Y[Y.length - 1] - Y[0]),
                (z - zMin) / (zMax - zMin)
            );
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({ size: 0.05, vertexColors: true });
    return new THREE.Points(geometry, material);
}

// Función que llama al endpoint Django
async function calcular() {
    const expr = document.getElementById("expr").value || "x^2+y^2";
    const op = document.getElementById("op").value;

    try {
        const res = await fetch(`/api/calcular/?expr=${encodeURIComponent(expr)}&op=${op}`);
        const data = await res.json();
        const resultadoDiv = document.getElementById("resultado");

        if (data.error) {
            resultadoDiv.textContent = "Error: " + data.error;
            return;
        }

        if (op === "superficie") {
            const chartType = document.getElementById('chartType')?.value || 'surface';
            if (surfaceMesh) { scene.remove(surfaceMesh); surfaceMesh.geometry.dispose(); surfaceMesh.material.dispose(); surfaceMesh = null; }
            if (wireframeMesh) { scene.remove(wireframeMesh); wireframeMesh.geometry.dispose(); wireframeMesh.material.dispose(); wireframeMesh = null; }
            if (pointsObj) { scene.remove(pointsObj); pointsObj.geometry.dispose(); pointsObj.material.dispose(); pointsObj = null; }

            if (chartType === 'surface') {
                surfaceMesh = createSurfaceFromData(data.x, data.y, data.z);
                scene.add(surfaceMesh);
            } else if (chartType === 'wireframe') {
                wireframeMesh = createWireframeFromData(data.x, data.y, data.z);
                scene.add(wireframeMesh);
            } else if (chartType === 'points') {
                pointsObj = createPointsFromData(data.x, data.y, data.z);
                scene.add(pointsObj);
            }
            resultadoDiv.textContent = "";
        } else if (op === "derivada_x") {
            resultadoDiv.textContent = "Derivada respecto a x: " + data.derivada;
        } else if (op === "derivada_y") {
            resultadoDiv.textContent = "Derivada respecto a y: " + data.derivada;
        } else if (op === "integral_doble") {
            resultadoDiv.textContent = "Integral doble: " + data.integral;
        }
    } catch (err) {
        console.error(err);
    }
}

// Asociar la función al botón
document.getElementById("btnCalcular").addEventListener("click", calcular);

// Inicialización de tema y selectores
const themeSelect = document.getElementById('themeSelect');
const savedTheme = localStorage.getItem('theme') || 'system';
if (themeSelect) {
    themeSelect.value = savedTheme;
    applyTheme(savedTheme);
    themeSelect.addEventListener('change', () => {
        const value = themeSelect.value;
        localStorage.setItem('theme', value);
        applyTheme(value);
    });
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq && mq.addEventListener) {
        mq.addEventListener('change', () => {
            const current = localStorage.getItem('theme') || 'system';
            if (current === 'system') applyTheme('system');
        });
    }
}

const chartTypeSelect = document.getElementById('chartType');
if (chartTypeSelect) {
    chartTypeSelect.addEventListener('change', () => {
        const op = document.getElementById('op').value;
        if (op === 'superficie') {
            calcular();
        }
    });
}

// Render loop
function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}
animate();

// Ajustar tamaño al cambiar la ventana
window.addEventListener("resize", () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
});
