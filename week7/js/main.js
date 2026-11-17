const canvas = document.getElementById("renderCanvas");
const engine = new BABYLON.Engine(canvas, true);
const scene = new BABYLON.Scene(engine);

const camera = new BABYLON.ArcRotateCamera(
    "camera", -Math.PI / 2, Math.PI / 2.5, 6, BABYLON.Vector3.Zero(), scene
);
camera.attachControl(canvas, true);

new BABYLON.HemisphericLight("light", new BABYLON.Vector3(0, 1, 0), scene);

BABYLON.MeshBuilder.CreateSphere("sphere", { diameter: 2 }, scene);

cube = BABYLON.MeshBuilder.CreateBox("box", { size: 1.5 }, scene);

cube.position.x = 1;

engine.runRenderLoop(() => scene.render());
window.addEventListener("resize", () => engine.resize());