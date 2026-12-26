
import * as three from "three";
import {
  directionalPad,
  leftEyeSlider,
  mouthSlider,
  rightEyeSlider
} from "../Interface/InteractionMenu";
import { GLTFLoader } from "three/examples/jsm/Addons.js";

export let scene: three.Scene | null = null;
export let camera: three.PerspectiveCamera | null = null;
export let renderer: three.WebGLRenderer | null = null;
export let canvasHolder: HTMLDivElement | null = null;
export let canvas: HTMLCanvasElement | null = null;
export let cube: three.Mesh | null = null;

// Keep the original export for compatibility.
export let faceMesh: three.Mesh | null = null;

// Riya has facial morph targets on multiple meshes.
export const faceMeshes: three.Mesh[] = [];

export let neckBone: three.Bone | null = null;
export let headBone: three.Bone | null = null;
export let leftEyeBone: three.Bone | null = null;
export let rightEyeBone: three.Bone | null = null;

export function initThree() {
  scene = new three.Scene();

  camera = new three.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );

  camera.position.set(0, -0.01, 0.5);

  canvasHolder = (
    document.getElementById("canvas-holder") ??
    (() => { throw new Error("cannot get canvas holder"); })()
  ) as HTMLDivElement;

  canvas = (
    document.getElementById("canvas") ??
    (() => { throw new Error("cannot get canvas"); })()
  ) as HTMLCanvasElement;

  renderer = new three.WebGLRenderer({
    antialias: true,
    canvas,
    alpha: true
  });

  renderer.setClearColor(0x000000, 0);

  const resizeObserver = new ResizeObserver(() => resizeCanvas(true));
  resizeObserver.observe(canvasHolder);

  loadScene();
  resizeCanvas();
}

export function resizeCanvas(doRender = true) {
  if (!camera || !canvasHolder || !renderer || !scene) return;

  const width = canvasHolder.clientWidth;
  const height = canvasHolder.clientHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

  if (doRender) renderFrame();
}

export function loadScene() {
  if (!camera || !canvasHolder || !renderer || !scene) {
    throw new Error("cannot load scene without loaded values");
  }

  const light1 = new three.DirectionalLight(0xffffff, 2);
  light1.position.set(2, 2, 3);
  scene.add(light1);

  const light2 = new three.DirectionalLight(0xffffff, 1);
  light2.position.set(-1, 3, 0);
  scene.add(light2);

  const light3 = new three.DirectionalLight(0xffffff, 0.5);
  light3.position.set(-1, 0, 3);
  scene.add(light3);

  const loader = new GLTFLoader();

  loader.load(
    "/assets/model.glb",
    (gltf) => {
      scene!.add(gltf.scene);

      faceMeshes.length = 0;
      faceMesh = null;
      neckBone = null;
      headBone = null;
      leftEyeBone = null;
      rightEyeBone = null;

      gltf.scene.traverse((obj) => {
        if ((obj as three.Mesh).isMesh) {
          const mesh = obj as three.Mesh;

          if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
            faceMeshes.push(mesh);

            if (mesh.name === "CC_Base_Body") {
              faceMesh = mesh;
            }
          }
        }

        if ((obj as three.Bone).isBone) {
          const bone = obj as three.Bone;

          if (bone.name === "neck.x") {
            neckBone = bone;
          }

          if (bone.name === "head.x") {
            headBone = bone;
          }
        }
      });

      // Fallback in case the main mesh has a different name.
      if (!faceMesh && faceMeshes.length > 0) {
        faceMesh = faceMeshes[0];
      }

      console.log("Riya model loaded");
      console.log("Facial meshes:", faceMeshes.map(m => m.name));
      console.log("Head bone:", headBone?.name);
      console.log("Neck bone:", neckBone?.name);

      updateModel();
    },
    undefined,
    (error) => {
      console.error("Could not load Riya model:", error);
    }
  );
}

function setMorph(name: string, value: number) {
  const amount = Math.max(0, Math.min(1, value));

  for (const mesh of faceMeshes) {
    const index = mesh.morphTargetDictionary?.[name];

    if (
      index !== undefined &&
      mesh.morphTargetInfluences
    ) {
      mesh.morphTargetInfluences[index] = amount;
    }
  }
}

function renderFrame() {
  if (!camera || !renderer || !scene) return;

  renderer.render(scene, camera);
}

export function updateModel(doRender = true) {
  if (!camera || !renderer || !scene) return;

  const pitch = directionalPad?.pitch ?? 0;
  const yaw = directionalPad?.yaw ?? 0;

  // Eye blinking.
  const blinkLeft =
    (rightEyeSlider?.value ?? 0) -
    0.5 * Math.max(-1, Math.min(1, 2 * pitch)) *
    (1 - (rightEyeSlider?.value ?? 0));

  const blinkRight =
    (leftEyeSlider?.value ?? 0) -
    0.5 * Math.max(-1, Math.min(1, 2 * pitch)) *
    (1 - (leftEyeSlider?.value ?? 0));

  setMorph("eyeBlinkLeft", blinkLeft);
  setMorph("eyeBlinkRight", blinkRight);

  // Eyebrow movement.
  const browAmount = Math.max(0, Math.min(1, 2 * pitch));

  setMorph("browOuterUpLeft", browAmount);
  setMorph("browOuterUpRight", browAmount);

  // Mouth opening.
  setMorph("jawOpen", mouthSlider?.value ?? 0);

  // Head movement.
  if (headBone) {
    headBone.rotation.order = "YXZ";
    headBone.rotation.x = 0.5 * pitch;
    headBone.rotation.y = 0.5 * yaw;
  }

  // Neck movement.
  if (neckBone) {
    neckBone.rotation.order = "YXZ";
    neckBone.rotation.x = 0.5 * pitch;
    neckBone.rotation.y = 0.5 * yaw;
  }

  if (doRender) renderFrame();
}
