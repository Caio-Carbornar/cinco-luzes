import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Reflexos de estúdio, gerados na hora. */
export function studio(renderer, scene, intensity = 0.42) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const target = pmrem.fromScene(room, 0.03);
  scene.environment = target.texture;
  scene.environmentIntensity = intensity;
  room.dispose();
  pmrem.dispose();
  return () => target.dispose();
}

export function createRenderer(options) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance", ...options });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  return renderer;
}

/**
 * Cena dentro de um elemento. `frame(dt)` é chamado a cada quadro enquanto devolver true;
 * `wake()` retoma. `start()` prepara os materiais em segundo plano e libera o primeiro quadro. Nada é desenhado com a cena fora da tela ou a aba escondida.
 */
export function mountStage(host, { fov = 28, shadows = true } = {}) {
  const renderer = createRenderer();
  renderer.shadowMap.enabled = shadows;
  renderer.domElement.className = "gl";
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 1000);
  const freeStudio = studio(renderer, scene);

  const stage = { renderer, scene, camera, frame: () => false, resized: () => {}, wake, start, dispose };
  let started = false;
  let disposed = false;
  let visible = true;
  let request = 0;
  let last = 0;

  function tick(now) {
    request = 0;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016); // depois de uma pausa, não dá salto
    last = now;
    const again = stage.frame(dt);
    renderer.render(scene, camera);
    if (again) wake(); else last = 0;
  }
  function wake() {
    if (!request && started && visible && !document.hidden) request = requestAnimationFrame(tick);
  }
  async function start() {
    await renderer.compileAsync(scene, camera);
    if (disposed) return; // a página mudou durante a espera
    started = true;
    wake();
  }
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    stage.resized(w, h);
    camera.updateProjectionMatrix();
    wake();
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  const views = new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = 0; wake(); });
  views.observe(host);
  const shown = () => { last = 0; wake(); };
  document.addEventListener("visibilitychange", shown);

  function dispose() {
    cancelAnimationFrame(request);
    started = false;
    disposed = true;
    sizes.disconnect();
    views.disconnect();
    document.removeEventListener("visibilitychange", shown);
    freeStudio();
    renderer.dispose();
    renderer.forceContextLoss(); // o navegador limita quantas cenas ficam abertas
    renderer.domElement.remove();
  }
  resize();
  return stage;
}

/** Luz principal com sombra e duas de contorno. */
export function lights(scene, size = 4) {
  const key = new THREE.DirectionalLight("#FFFFFF", 2);
  key.position.set(size * 0.6, size * 1.6, size);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.1, far: size * 5 });
  const back = new THREE.DirectionalLight("#C9D8FF", 1.1);
  back.position.set(-size, size * 0.7, -size);
  scene.add(key, back);
  return { key, back };
}
