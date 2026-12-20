// Retratos dos capacetes: uma única cena desenha todos, e cada um é copiado para o seu canvas.
import * as THREE from "three";
import { createHelmet } from "./helmet.js";
import { release } from "./shapes.js";
import { createRenderer, lights, studio } from "./stage.js";

const SIZE = 224;
const models = new Map(); // os capacetes já pintados, para não refazer a cada troca de página
let set = null;

function studioSet() {
  const renderer = createRenderer({ powerPreference: "default" });
  renderer.setSize(SIZE, SIZE, false);
  const scene = new THREE.Scene();
  studio(renderer, scene);
  lights(scene, 4).key.castShadow = false;
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 50);
  camera.position.set(0, 0.7, 6.6);
  camera.lookAt(0, 0.03, 0);
  return { renderer, scene, camera };
}

/** Devolve a função que desenha o capacete do piloto no canvas, no ângulo pedido. */
export async function portrait(canvas, driver) {
  await document.fonts.load('700 20px "Albert Sans"', "12").catch(() => {});
  if (!set || set.renderer.getContext().isContextLost()) set = studioSet();
  const key = `${driver.number}/${driver.acronym}/${driver.color}/${driver.second}`;
  if (!models.has(key)) {
    models.set(key, createHelmet(driver, 0.8));
    if (models.size > 24) { // solta o mais antigo
      const [oldest, model] = models.entries().next().value;
      models.delete(oldest);
      release(model);
    }
  }
  const pen = canvas.getContext("2d");
  return (yaw) => {
    const model = models.get(key) ?? createHelmet(driver, 0.8);
    models.set(key, model);
    set.scene.add(model);
    model.rotation.y = yaw;
    set.renderer.render(set.scene, set.camera);
    set.scene.remove(model);
    if (canvas.width !== SIZE) canvas.width = canvas.height = SIZE; // aqui, porque mudar o tamanho apaga o desenho
    pen.clearRect(0, 0, SIZE, SIZE);
    pen.drawImage(set.renderer.domElement, 0, 0);
  };
}
