const canvas = document.getElementById("renderCanvas");
const engine = new BABYLON.Engine(canvas, true);
const scene = new BABYLON.Scene(engine);
scene.clearColor = new BABYLON.Color4(0.025, 0.045, 0.085, 1);

const camera = new BABYLON.ArcRotateCamera(
    "camera", -Math.PI / 2.2, Math.PI / 2.6, 8,
    new BABYLON.Vector3(0, 1, 0), scene
);
camera.attachControl(canvas, true);

const skyLight = new BABYLON.HemisphericLight(
    "sky light", new BABYLON.Vector3(0, 1, 0), scene
);
skyLight.intensity = 0.8;
const sunLight = new BABYLON.DirectionalLight(
    "sun light", new BABYLON.Vector3(-0.5, -1, 0.4), scene
);
sunLight.position = new BABYLON.Vector3(4, 8, -5);

const ground = BABYLON.MeshBuilder.CreateGround(
    "ground", { width: 10, height: 10 }, scene
);
const groundMaterial = new BABYLON.StandardMaterial("ground material", scene);
groundMaterial.diffuseColor = new BABYLON.Color3(0.13, 0.2, 0.3);
ground.material = groundMaterial;

const sphere = BABYLON.MeshBuilder.CreateSphere(
    "sphere", { diameter: 1.8, segments: 24 }, scene
);
sphere.position.set(-1.3, 1, 0);
const sphereMaterial = new BABYLON.StandardMaterial("sphere material", scene);
sphereMaterial.diffuseColor = new BABYLON.Color3(0.18, 0.65, 0.82);
sphere.material = sphereMaterial;

const box = BABYLON.MeshBuilder.CreateBox("box", { size: 1.5 }, scene);
box.position.set(1.2, 0.8, 0);
const boxMaterial = new BABYLON.StandardMaterial("box material", scene);
boxMaterial.diffuseColor = new BABYLON.Color3(0.94, 0.47, 0.2);
box.material = boxMaterial;

engine.runRenderLoop(() => {
    box.rotation.y += engine.getDeltaTime() * 0.00035;
    scene.render();
});
window.addEventListener("resize", () => engine.resize());
