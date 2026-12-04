(() => {
    const canvas = document.getElementById("theCanvas");
    if (!canvas || typeof BABYLON === "undefined") return;

    const engine = new BABYLON.Engine(canvas, true, { stencil: true });
    const scene = new BABYLON.Scene(engine);
    scene.clearColor = new BABYLON.Color4(0.025, 0.045, 0.09, 1);

    const camera = new BABYLON.ArcRotateCamera(
        "camera", -Math.PI / 2.4, Math.PI / 2.7, 10,
        new BABYLON.Vector3(0, 1.1, 0), scene
    );
    camera.attachControl(canvas, true);
    camera.lowerRadiusLimit = 5;
    camera.upperRadiusLimit = 18;
    camera.wheelDeltaPercentage = 0.01;

    const hemiLight = new BABYLON.HemisphericLight(
        "sky light", new BABYLON.Vector3(0, 1, 0), scene
    );
    hemiLight.intensity = 0.55;

    const keyLight = new BABYLON.DirectionalLight(
        "sun light", new BABYLON.Vector3(-0.6, -1, 0.4), scene
    );
    keyLight.position = new BABYLON.Vector3(4, 8, -5);
    keyLight.intensity = 1.25;

    const ground = BABYLON.MeshBuilder.CreateGround(
        "ground", { width: 14, height: 10 }, scene
    );
    ground.receiveShadows = true;

    const shadowGenerator = new BABYLON.ShadowGenerator(1024, keyLight);
    shadowGenerator.useBlurExponentialShadowMap = true;
    shadowGenerator.blurKernel = 24;

    const sphere = BABYLON.MeshBuilder.CreateSphere(
        "textured sphere", { diameter: 1.8, segments: 32 }, scene
    );
    sphere.position.set(-2.1, 1.2, 0);
    const sphereMaterial = new BABYLON.StandardMaterial("sphere material", scene);
    sphereMaterial.diffuseTexture = new BABYLON.Texture(
        "./assets/earth.jpeg", scene
    );
    sphere.material = sphereMaterial;
    shadowGenerator.addShadowCaster(sphere);

    const box = BABYLON.MeshBuilder.CreateBox("box", { size: 1.6 }, scene);
    box.position.set(0, 1, 0);
    const boxMaterial = new BABYLON.StandardMaterial("box material", scene);
    boxMaterial.diffuseColor = new BABYLON.Color3(0.12, 0.62, 0.86);
    boxMaterial.specularColor = new BABYLON.Color3(0.7, 0.85, 1);
    box.material = boxMaterial;
    shadowGenerator.addShadowCaster(box);

    const torus = BABYLON.MeshBuilder.CreateTorus(
        "torus", { diameter: 1.8, thickness: 0.28, tessellation: 48 }, scene
    );
    torus.position.set(2.1, 1.2, 0);
    torus.rotation.x = Math.PI / 2.5;
    const torusMaterial = new BABYLON.StandardMaterial("torus material", scene);
    torusMaterial.diffuseColor = new BABYLON.Color3(0.95, 0.48, 0.16);
    torus.material = torusMaterial;
    shadowGenerator.addShadowCaster(torus);

    const groundGrid = new BABYLON.GridMaterial("grid material", scene);
    groundGrid.majorUnitFrequency = 5;
    groundGrid.minorUnitVisibility = 0.35;
    groundGrid.gridRatio = 1;
    groundGrid.backFaceCulling = false;
    groundGrid.mainColor = new BABYLON.Color3(0.12, 0.19, 0.29);
    groundGrid.lineColor = new BABYLON.Color3(0.18, 0.34, 0.48);
    ground.material = groundGrid;

    scene.onBeforeRenderObservable.add(() => {
        box.rotation.y += engine.getDeltaTime() * 0.00045;
        torus.rotation.z += engine.getDeltaTime() * 0.00035;
        sphere.rotation.y += engine.getDeltaTime() * 0.0002;
    });

    engine.runRenderLoop(() => scene.render());
    window.addEventListener("resize", () => engine.resize());
})();
