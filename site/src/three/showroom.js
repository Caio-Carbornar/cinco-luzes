import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { createCar } from "./car.js";
import { paint, release } from "./shapes.js";
import { lights, mountStage, reducedMotion } from "./stage.js";

const REST = -0.62; // três quartos de frente
const easeOut = (t) => 1 - (1 - t) ** 4;

/** Piso de estúdio: reflexo desfocado, que some com a distância. */
const MIRROR = {
  name: "PisoPolido",
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vAt;
    void main() { vUv = textureMatrix * vec4(position, 1.0); vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec4 vUv; varying vec2 vAt;
    void main() {
      vec2 uv = vUv.xy / vUv.w; vec4 sum = vec4(0.0);
      for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) sum += texture2D(tDiffuse, uv + vec2(float(i) * 0.0016, float(j) * 0.005));
      sum /= 25.0;
      gl_FragColor = vec4(sum.rgb / max(sum.a, 0.001), sum.a * 0.34 * smoothstep(6.5, 1.5, length(vAt)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

/** Vitrine: um carro por vez. Arrastar gira; trocar de piloto faz um carro sair e o outro chegar. */
export async function mountShowroom(host) {
  await document.fonts.load('700 20px "Albert Sans"', "12").catch(() => {});
  const stage = mountStage(host, { fov: 24 });
  const { scene, camera } = stage;
  lights(scene, 4.5);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.55 }));
  floor.receiveShadow = true;
  const glow = new THREE.Mesh(new THREE.CircleGeometry(7, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.5,
    map: paint(256, 256, (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(255,255,255,.55)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }) }));
  glow.position.y = -0.006;
  const mirror = new Reflector(new THREE.CircleGeometry(6.5, 48), { shader: MIRROR, textureWidth: 1024, textureHeight: 512 });
  mirror.material.transparent = true;
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = -0.003;
  glow.renderOrder = -3;
  mirror.renderOrder = -2;
  floor.renderOrder = -1;
  scene.add(glow, mirror, floor);

  const turn = new THREE.Group(); // gira com o arraste
  scene.add(turn);
  let current = null; // { car, from, t }
  let leaving = null;
  let yaw = REST;
  let speed = 0; // giro por inércia
  let dragging = null;
  let idle = 0;
  const still = reducedMotion();

  const place = (item, x) => { item.car.position.x = x; item.car.userData.spin(x / item.car.userData.wheelRadius); };
  const drop = (item) => { turn.remove(item.car); release(item.car); };

  stage.frame = (dt) => {
    if (leaving) {
      leaving.t += dt / 0.55;
      place(leaving, leaving.from + 16 * leaving.t ** 2);
      if (leaving.t >= 1) { drop(leaving); leaving = null; }
    }
    if (current && current.t < 1) {
      current.t = Math.min(1, current.t + dt / 1.25);
      place(current, -15 * (1 - easeOut(current.t)));
    }
    if (!dragging) {
      yaw += speed * dt;
      speed *= Math.exp(-dt * 2.6);
      idle += dt;
      if (!still && idle > 1.5) yaw += 0.16 * dt * Math.min(1, (idle - 1.5) / 1.5); // volta a girar devagar
    }
    turn.rotation.y = yaw;
    return !still || dragging || Math.abs(speed) > 0.01;
  };

  stage.resized = (w, h) => {
    const wide = w > 640; // no computador o texto ocupa a esquerda
    const part = wide ? 0.62 : 1;
    const t = 2 * Math.tan((camera.fov * Math.PI) / 360);
    // no celular o carro usa a cena inteira: precisa de folga para bico e rodas não saírem do quadro ao girar
    const [tall, long] = wide ? [2.5, 6.1] : [2.9, 6.7];
    const d = Math.max(tall / t, long / (t * (w / h) * part));
    camera.position.set(0, d * 0.2, d * 0.98);
    camera.lookAt(0, 0.42, 0);
    if (wide) camera.setViewOffset(w, h, -w * 0.17, 0, w, h); else camera.clearViewOffset();
  };
  stage.resized(host.clientWidth, host.clientHeight);

  const el = stage.renderer.domElement;
  el.style.touchAction = "pan-y";
  const down = (e) => {
    if (dragging || e.button) return;
    dragging = { id: e.pointerId, x: e.clientX, at: e.timeStamp };
    speed = 0;
    el.setPointerCapture(e.pointerId);
    stage.wake();
  };
  const move = (e) => {
    if (e.pointerId !== dragging?.id) return;
    const step = (e.clientX - dragging.x) * 0.009;
    yaw += step;
    speed = speed * 0.6 + (step / Math.max(0.008, (e.timeStamp - dragging.at) / 1000)) * 0.4;
    Object.assign(dragging, { x: e.clientX, at: e.timeStamp });
  };
  const up = (e) => {
    if (e.pointerId !== dragging?.id) return;
    speed = still || e.timeStamp - dragging.at > 80 ? 0 : Math.max(-8, Math.min(8, speed));
    dragging = null;
    idle = 0;
  };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);

  let first = true;
  return {
    show(driver, compound) {
      if (leaving) drop(leaving);
      leaving = null;
      if (current) {
        if (still) drop(current); else leaving = { car: current.car, from: current.car.position.x, t: 0 };
      }
      current = { car: createCar(driver, { compound }), t: still ? 1 : 0 };
      turn.add(current.car);
      place(current, still ? 0 : -15);
      glow.material.color.set(driver.color);
      if (first) stage.start(); else stage.wake();
      first = false;
    },
    dispose() {
      [current, leaving].filter(Boolean).forEach(drop);
      release(scene);
      mirror.dispose();
      stage.dispose();
    },
  };
}
