// 3D-visning af en ædelsten: rigtig facetteret mesh, der drejer af sig selv
// og kan snurres med fingeren. three.js hentes først når det skal bruges,
// så spillet starter lige hurtigt – og fejler CDN/WebGL, beholdes SVG'en.

let threeMod = null;

async function loadThree() {
    if (!threeMod) {
        const [THREE, room] = await Promise.all([
            import('three'),
            import('three/addons/environments/RoomEnvironment.js'),
        ]);
        threeMod = { THREE, RoomEnvironment: room.RoomEnvironment };
    }
    return threeMod;
}

function hslColor(THREE, c, lScale = 1) {
    // HSL-værdierne er sRGB (som i SVG'erne); uden eksplicit farverum
    // tolker three.js dem som lineære, og alle sten bliver blegvaskede.
    // lScale < 1 kompenserer for at belysningen lysner stenen.
    return new THREE.Color().setHSL(
        c.h / 360,
        Math.min(1, (c.s / 100) * 1.1),
        Math.min(1, (c.l / 100) * lScale),
        THREE.SRGBColorSpace,
    );
}

// Slibninger som lathe-profiler: (radius, højde)-punkter fra kulet til tavle.
// segments = antal facet-søjler; scale strækker formen (oval, smaragd osv.).
const CUTS = {
    brilliant: {
        segments: 8,
        scale: [1, 1, 1],
        profile: [[0, -0.85], [0.72, -0.35], [1.0, 0], [0.97, 0.12], [0.52, 0.4], [0, 0.44]],
    },
    oval: {
        segments: 8,
        scale: [1.28, 1, 0.92],
        profile: [[0, -0.85], [0.72, -0.35], [1.0, 0], [0.97, 0.12], [0.52, 0.4], [0, 0.44]],
    },
    cushion: {
        segments: 4,
        rotate: Math.PI / 4,
        scale: [1.15, 1, 1.15],
        profile: [[0, -0.75], [0.78, -0.3], [1.0, 0], [0.97, 0.14], [0.6, 0.42], [0, 0.48]],
    },
    emerald: {
        segments: 8,
        scale: [1.32, 0.95, 0.9],
        profile: [[0, -0.5], [0.62, -0.4], [0.88, -0.2], [1.0, 0], [1.0, 0.12], [0.78, 0.26], [0.55, 0.32], [0, 0.32]],
    },
    pear: {
        segments: 8,
        scale: [0.95, 1.05, 0.95],
        profile: [[0, -0.72], [0.86, -0.34], [1.0, -0.04], [0.55, 0.45], [0.2, 0.82], [0, 0.98]],
    },
};

function buildGeometry(THREE, gem) {
    const cut = CUTS[gem.cut] || CUTS.brilliant;
    const points = cut.profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(points, cut.segments);
    if (cut.rotate) geo.rotateY(cut.rotate);
    geo.scale(cut.scale[0], cut.scale[1], cut.scale[2]);
    geo.center();
    return geo;
}

// Opal: hver facet får sin egen farveplet (opalens farvespil).
function applyOpalFacets(THREE, geo, dark) {
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let f = 0; f < pos.count; f += 3) {
        // Deterministisk pseudotilfældig pr. facet, så stenen ser ens ud hver gang.
        const r1 = Math.abs(Math.sin(f * 12.9898) * 43758.5453) % 1;
        const r2 = Math.abs(Math.sin(f * 78.233) * 12543.123) % 1;
        if (!dark && r2 < 0.35) {
            c.setHSL(0.6, 0.1, 0.88, THREE.SRGBColorSpace); // mælkehvide felter
        } else {
            c.setHSL(r1, 0.75, dark ? 0.4 : 0.68, THREE.SRGBColorSpace);
        }
        for (let v = 0; v < 3; v++) {
            colors[(f + v) * 3] = c.r;
            colors[(f + v) * 3 + 1] = c.g;
            colors[(f + v) * 3 + 2] = c.b;
        }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// Tofarvede sten: farven glider fra bund til top via vertex-farver.
function applyVertexGradient(THREE, geo, gradient) {
    const top = hslColor(THREE, gradient[0], 0.65);
    const bottom = hslColor(THREE, gradient[1], 0.65);
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox;
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
        const t = (pos.getY(i) - min.y) / (max.y - min.y || 1);
        c.copy(bottom).lerp(top, t);
        colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function buildMaterial(THREE, gem, geo) {
    const params = {
        metalness: 0.05,
        roughness: 0.22,
        clearcoat: 0.35,
        clearcoatRoughness: 0.15,
        flatShading: true,
        envMapIntensity: 0.3,
    };
    const c = gem.color;
    if (c.opal) {
        applyOpalFacets(THREE, geo, c.opal === 'dark');
        params.vertexColors = true;
        params.color = new THREE.Color('#ffffff');
        params.roughness = 0.3;
        params.clearcoat = 0.8; // våd, glaseret opal-overflade
    } else if (c.gradient) {
        applyVertexGradient(THREE, geo, c.gradient);
        params.vertexColors = true;
        params.color = new THREE.Color('#ffffff');
    } else {
        params.color = hslColor(THREE, c, 0.65);
        if (c.l >= 80) {
            params.color = hslColor(THREE, c);
            // Lyse sten (kvarts, diamant, månesten) får en mere glasagtig look.
            params.transparent = true;
            params.opacity = 0.93;
            params.roughness = 0.05;
        }
    }
    return new THREE.MeshPhysicalMaterial(params);
}

export async function mountGem3D(container, gem) {
    const { THREE, RoomEnvironment } = await loadThree();

    const size = Math.min(container.clientWidth, container.clientHeight) || 300;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 20);
    camera.position.set(0, 0.3, 3.4);
    camera.lookAt(0, 0, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    scene.add(new THREE.AmbientLight(0xffffff, 0.08));
    const key = new THREE.DirectionalLight(0xffffff, 0.6);
    key.position.set(2, 3, 2);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x8be9fd, 0.35);
    rim.position.set(-2, -1, -2);
    scene.add(rim);

    // Opaler farves pr. facet, så hver flade skal have sine egne vertices.
    let geo = buildGeometry(THREE, gem);
    if (gem.color.opal) geo = geo.toNonIndexed();
    const mat = buildMaterial(THREE, gem, geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = 0.15;
    scene.add(mesh);

    // SVG-pladsholderen erstattes først nu, hvor alt er klar.
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Autorotation + træk-for-at-dreje med lidt svung.
    const BASE_SPIN = 0.55; // rad/s
    let spinV = BASE_SPIN;
    let dragging = false;
    let lastX = 0, lastY = 0, lastT = 0;

    const onDown = (ev) => {
        dragging = true;
        lastX = ev.clientX; lastY = ev.clientY; lastT = performance.now();
        renderer.domElement.setPointerCapture(ev.pointerId);
    };
    const onMove = (ev) => {
        if (!dragging) return;
        const now = performance.now();
        const dx = ev.clientX - lastX;
        const dy = ev.clientY - lastY;
        mesh.rotation.y += dx * 0.012;
        mesh.rotation.x = Math.max(-0.9, Math.min(0.9, mesh.rotation.x + dy * 0.008));
        const dt = Math.max(8, now - lastT) / 1000;
        spinV = (dx * 0.012) / dt;
        lastX = ev.clientX; lastY = ev.clientY; lastT = now;
    };
    const onUp = () => { dragging = false; };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointercancel', onUp);

    let raf = 0;
    let prev = performance.now();
    const loop = (now) => {
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.05, (now - prev) / 1000);
        prev = now;
        if (!dragging) {
            // Glid fra fingerens fart tilbage mod den rolige grundrotation.
            spinV += (Math.sign(spinV || 1) * BASE_SPIN - spinV) * Math.min(1, dt * 1.2);
            mesh.rotation.y += spinV * dt;
            mesh.rotation.x += (0.15 - mesh.rotation.x) * Math.min(1, dt * 2);
        }
        renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    return {
        dispose() {
            cancelAnimationFrame(raf);
            renderer.domElement.removeEventListener('pointerdown', onDown);
            renderer.domElement.removeEventListener('pointermove', onMove);
            renderer.domElement.removeEventListener('pointerup', onUp);
            renderer.domElement.removeEventListener('pointercancel', onUp);
            geo.dispose();
            mat.dispose();
            envTex.dispose();
            pmrem.dispose();
            renderer.dispose();
            renderer.domElement.remove();
        },
    };
}
