import {
    AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, Mesh,
    PerspectiveCamera, Points, Scene, ShaderMaterial, TorusGeometry, TorusKnotGeometry,
    Vector2, WebGLRenderer
} from "three";

const surfaceVertex = `
    varying vec3 positionLocal;
    varying vec3 normalView;
    varying vec3 view;
    void main() {
        positionLocal = position;
        normalView = normalize(normalMatrix * normal);
        vec4 point = modelViewMatrix * vec4(position, 1.0);
        view = normalize(-point.xyz);
        gl_Position = projectionMatrix * point;
    }
`;

const surfaceFragment = `
    uniform float time;
    varying vec3 positionLocal;
    varying vec3 normalView;
    varying vec3 view;
    void main() {
        vec3 n = normalize(normalView);
        vec3 v = normalize(view);
        vec3 reflected = reflect(-v, n);
        float fresnel = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.4);
        float softbox = pow(max(dot(reflected, normalize(vec3(-0.45, 0.72, 0.35))), 0.0), 8.0);
        float reflection = 0.5 + 0.5 * sin(reflected.y * 9.0 + reflected.x * 3.0);
        float interference = 0.5 + 0.5 * sin(positionLocal.z * 6.2 + positionLocal.x * 1.7 - time * 0.7);
        vec3 violet = vec3(0.30, 0.13, 0.82);
        vec3 ice = vec3(0.15, 0.74, 0.98);
        vec3 iridescence = mix(violet, ice, interference);
        vec3 color = vec3(0.025, 0.034, 0.10)
          + iridescence * (reflection * 0.37 + fresnel * 0.64)
          + vec3(0.78, 0.81, 0.98) * softbox * 0.71;
        gl_FragColor = vec4(color, 1.0);
    }
`;

const pointVertex = `
    uniform float time;
    uniform float pixelScale;
    uniform vec2 cursor;
    attribute float phase;
    varying float glow;
    void main() {
        vec3 p = position;
        p.xy += 0.11 * vec2(sin(phase + time * 0.8), cos(phase + time * 0.6));
        vec2 delta = cursor - p.xy;
        p.xy += delta * (0.45 / (1.1 + dot(delta, delta) * 3.8));
        vec4 point = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * point;
        glow = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(phase + time), 2.0);
        gl_PointSize = clamp(pixelScale * (1.0 + glow) * 10.0 / -point.z, 1.0, 5.0);
    }
`;

const pointFragment = `
    varying float glow;
    void main() {
        float distanceFromCenter = length(gl_PointCoord - vec2(0.5));
        float falloff = 1.0 - smoothstep(0.0, 0.5, distanceFromCenter);
        gl_FragColor = vec4(0.55, 0.76, 1.0, glow * falloff * 0.8);
    }
`;

function createParticles(count) {
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
        const angle = i * 2.39996;
        const radius = 1.52 + Math.sqrt((i + 1) / count) * 2.9;
        positions.set([Math.cos(angle) * radius, Math.sin(angle) * radius, Math.sin(i * 4.7) * 2], i * 3);
        phases[i] = i * 0.618;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("phase", new Float32BufferAttribute(phases, 1));
    const material = new ShaderMaterial({
        uniforms: { time: { value: 0 }, pixelScale: { value: 1 }, cursor: { value: new Vector2() } },
        vertexShader: pointVertex,
        fragmentShader: pointFragment,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false
    });
    return new Points(geometry, material);
}

export function mountScene(hero, finePointer) {
    const canvas = hero.querySelector(".hero-canvas");
    const stage = hero.querySelector(".hero-visual");
    const context = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
    if (!context) return;
    const renderer = new WebGLRenderer({ canvas, context });

    const scene = new Scene();
    const camera = new PerspectiveCamera(39, 1, 0.1, 55);
    camera.position.z = 6.7;
    const desktop = finePointer.matches;
    const knot = new Mesh(
        new TorusKnotGeometry(0.99, 0.27, desktop ? 180 : 106, desktop ? 23 : 14, 2, 3),
        new ShaderMaterial({
            uniforms: { time: { value: 0 } },
            vertexShader: surfaceVertex,
            fragmentShader: surfaceFragment
        })
    );
    const group = new Group();
    group.add(knot);
    const particles = createParticles(desktop ? 540 : 196);
    const orbits = [1.86, 2.12].map((radius, index) => {
        const ring = new Mesh(new TorusGeometry(radius, 0.006, 4, 92), new ShaderMaterial({
            uniforms: { tint: { value: new Color(index ? "#8d6cf5" : "#43ccea") } },
            vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
            fragmentShader: `uniform vec3 tint; void main() { gl_FragColor = vec4(tint, 0.43); }`,
            transparent: true,
            depthWrite: false
        }));
        ring.rotation.set(1.0 + index * 0.34, -0.33, index * 0.55);
        return ring;
    });
    group.add(...orbits);
    scene.add(group, particles);
    const pointer = new Vector2();
    const eased = new Vector2();
    let visible = false;
    let lost = false;
    let frame;
    let previous = 0;
    let elapsed = 0;
    let scroll = 0;

    function resize() {
        const { clientWidth: width, clientHeight: height } = stage;
        if (!width || !height) return;
        const ratio = Math.min(devicePixelRatio || 1, desktop ? 1.65 : 1.2);
        renderer.setPixelRatio(ratio);
        particles.material.uniforms.pixelScale.value = ratio;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.position.z = 6.7 * Math.max(1, 0.88 / camera.aspect);
        camera.updateProjectionMatrix();
    }

    function move(event) {
        if (!finePointer.matches || event.pointerType === "touch") return;
        const bounds = stage.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        pointer.set(
            Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1)),
            Math.max(-1, Math.min(1, 1 - (event.clientY - bounds.top) / bounds.height * 2))
        );
    }

    const reset = () => pointer.set(0, 0);
    const onScroll = () => { scroll = Math.min(1, window.scrollY / Math.max(hero.offsetHeight, 1)); };

    function draw(now) {
        const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 0;
        previous = now;
        elapsed += dt;
        eased.lerp(pointer, 1 - Math.exp(-dt * 6));
        knot.rotation.set(0.4 + eased.y * 0.45 + scroll * 0.7, elapsed * 0.24 + eased.x * 0.56, -0.28 + elapsed * 0.12);
        group.position.y = scroll * -0.3;
        knot.material.uniforms.time.value = elapsed;
        particles.material.uniforms.time.value = elapsed;
        particles.material.uniforms.cursor.value.set(eased.x * 3, eased.y * 2.25);
        renderer.render(scene, camera);
        frame = requestAnimationFrame(draw);
    }

    function sync() {
        cancelAnimationFrame(frame);
        previous = 0;
        if (visible && !lost && !document.hidden) frame = requestAnimationFrame(draw);
    }

    const onLoss = (event) => {
        event.preventDefault();
        lost = true;
        stage.classList.remove("has-scene");
        sync();
    };
    const onRestore = () => {
        lost = false;
        resize();
        stage.classList.add("has-scene");
        sync();
    };
    const visibility = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        sync();
    });
    const size = new ResizeObserver(resize);
    size.observe(stage);
    visibility.observe(stage);
    resize();
    renderer.render(scene, camera);
    stage.classList.add("has-scene");
    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", reset);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", sync);
    canvas.addEventListener("webglcontextlost", onLoss);
    canvas.addEventListener("webglcontextrestored", onRestore);
    onScroll();

    return () => {
        visible = false;
        sync();
        size.disconnect();
        visibility.disconnect();
        hero.removeEventListener("pointermove", move);
        hero.removeEventListener("pointerleave", reset);
        window.removeEventListener("scroll", onScroll);
        document.removeEventListener("visibilitychange", sync);
        canvas.removeEventListener("webglcontextlost", onLoss);
        canvas.removeEventListener("webglcontextrestored", onRestore);
        for (const object of [knot, particles, ...orbits]) {
            object.geometry.dispose();
            object.material.dispose();
        }
        renderer.dispose();
        stage.classList.remove("has-scene");
    };
}
