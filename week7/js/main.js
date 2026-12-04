(() => {
    const canvas = document.getElementById("renderCanvas");
    const soundButton = document.getElementById("soundToggle");
    if (!canvas || typeof BABYLON === "undefined") return;

    const engine = new BABYLON.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
    const scene = new BABYLON.Scene(engine);
    scene.clearColor = new BABYLON.Color4(0.55, 0.76, 0.9, 1);

    const camera = new BABYLON.ArcRotateCamera("camera", -Math.PI / 2.2, 1.05, 48, new BABYLON.Vector3(0, 3, 0), scene);
    camera.attachControl(canvas, true);
    camera.lowerRadiusLimit = 16;
    camera.upperRadiusLimit = 80;
    camera.lowerBetaLimit = 0.25;
    camera.upperBetaLimit = 1.48;

    const light = new BABYLON.HemisphericLight("daylight", new BABYLON.Vector3(0, 1, 0), scene);
    light.intensity = 0.95;
    const sun = new BABYLON.DirectionalLight("sun", new BABYLON.Vector3(-0.5, -1, 0.3), scene);
    sun.position = new BABYLON.Vector3(30, 50, -30);
    sun.intensity = 0.7;

    const sky = BABYLON.MeshBuilder.CreateBox("skybox", { size: 900 }, scene);
    const skyMaterial = new BABYLON.StandardMaterial("skybox material", scene);
    skyMaterial.backFaceCulling = false;
    skyMaterial.disableLighting = true;
    skyMaterial.reflectionTexture = BABYLON.CubeTexture.CreateFromImages([
        "assets/assets/textures/skybox/skybox_px.jpg",
        "assets/assets/textures/skybox/skybox_py.jpg",
        "assets/assets/textures/skybox/skybox_pz.jpg",
        "assets/assets/textures/skybox/skybox_nx.jpg",
        "assets/assets/textures/skybox/skybox_ny.jpg",
        "assets/assets/textures/skybox/skybox_nz.jpg"
    ], scene);
    skyMaterial.reflectionTexture.coordinatesMode = BABYLON.Texture.SKYBOX_MODE;
    skyMaterial.disableLighting = true;
    sky.material = skyMaterial;
    sky.infiniteDistance = true;
    sky.isPickable = false;

    const terrain = BABYLON.MeshBuilder.CreateGroundFromHeightMap(
        "village terrain",
        "assets/assets/environments/villageheightmap.png",
        {
            width: 120, height: 120, subdivisions: 100, minHeight: 0, maxHeight: 12,
            onReady: (ground) => {
                ground.computeWorldMatrix(true);
                scatterTrees(ground);
                addVillageHouses(ground);
            }
        },
        scene
    );
    const grass = new BABYLON.StandardMaterial("valley grass", scene);
    grass.diffuseTexture = new BABYLON.Texture("assets/assets/environments/valleygrass.png", scene);
    grass.diffuseTexture.uScale = 16;
    grass.diffuseTexture.vScale = 16;
    grass.specularColor = new BABYLON.Color3(0.08, 0.1, 0.06);
    terrain.material = grass;
    terrain.receiveShadows = true;

    const shadowGenerator = new BABYLON.ShadowGenerator(1024, sun);
    shadowGenerator.useBlurExponentialShadowMap = true;
    shadowGenerator.blurKernel = 20;

    function scatterTrees(ground) {
        const sprites = [];
        const fallbackTrees = [];
        const treeTexture = new BABYLON.Texture(
            "assets/assets/sprites/tree.png", scene, false, true, BABYLON.Texture.TRILINEAR_SAMPLINGMODE,
            () => {
                sprites.forEach(tree => tree.setEnabled(true));
                fallbackTrees.forEach(tree => tree.setEnabled(false));
            },
            () => {
                sprites.forEach(tree => tree.setEnabled(false));
                fallbackTrees.forEach(tree => tree.setEnabled(true));
            }
        );
        treeTexture.hasAlpha = true;
        const spriteMaterial = new BABYLON.StandardMaterial("tree sprite material", scene);
        spriteMaterial.diffuseTexture = treeTexture;
        spriteMaterial.useAlphaFromDiffuseTexture = true;
        spriteMaterial.backFaceCulling = false;
        spriteMaterial.disableLighting = true;

        let spriteTemplate = null;
        const clearings = [[-15, -8], [0, -18], [15, -8], [-14, 10], [14, 10]];
        const bark = new BABYLON.StandardMaterial("tree bark", scene);
        bark.diffuseColor = new BABYLON.Color3(0.27, 0.16, 0.09);
        const leaves = new BABYLON.StandardMaterial("tree leaves", scene);
        leaves.diffuseColor = new BABYLON.Color3(0.16, 0.36, 0.12);

        for (let i = 0; i < 34; i++) {
            const x = Math.sin(i * 9.37) * 51;
            const z = Math.cos(i * 4.21) * 51;
            if ((Math.abs(x) < 9 && Math.abs(z) < 9) || clearings.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 7)) continue;
            const y = ground.getHeightAtCoordinates(x, z);

            const sprite = spriteTemplate
                ? spriteTemplate.clone("tree sprite " + i)
                : BABYLON.MeshBuilder.CreatePlane("tree sprite " + i, { width: 5, height: 8 }, scene);
            if (!spriteTemplate) spriteTemplate = sprite;
            sprite.position.set(x, y + 3.8, z);
            sprite.billboardMode = BABYLON.Mesh.BILLBOARDMODE_Y;
            sprite.material = spriteMaterial;
            sprite.isPickable = false;
            sprites.push(sprite);

            const fallback = new BABYLON.TransformNode("tree fallback " + i, scene);
            fallback.position.set(x, y, z);
            fallback.setEnabled(false);
            const trunk = BABYLON.MeshBuilder.CreateCylinder("tree trunk " + i, { height: 4.2, diameterTop: 0.42, diameterBottom: 0.7, tessellation: 8 }, scene);
            trunk.parent = fallback;
            trunk.position.y = 2.1;
            trunk.material = bark;
            const canopySpecs = [
                { y: 4.1, diameter: 3.2, height: 3.2 },
                { y: 5.4, diameter: 2.7, height: 3 },
                { y: 6.6, diameter: 1.8, height: 2.7 }
            ];
            canopySpecs.forEach((spec, tier) => {
                const canopy = BABYLON.MeshBuilder.CreateSphere("tree canopy " + i + " " + tier, { diameter: spec.diameter, segments: 8 }, scene);
                canopy.parent = fallback;
                canopy.position.y = spec.y;
                canopy.scaling.y = spec.height / spec.diameter;
                canopy.material = leaves;
            });
            fallbackTrees.push(fallback);
        }

    }

    function addVillageHouses(ground) {
        const houses = [
            { x: -15, z: -8, scale: 1.05, color: new BABYLON.Color3(0.82, 0.68, 0.48) },
            { x: 0, z: -18, scale: 0.9, color: new BABYLON.Color3(0.77, 0.57, 0.4) },
            { x: 15, z: -8, scale: 1.12, color: new BABYLON.Color3(0.84, 0.75, 0.58) },
            { x: -14, z: 10, scale: 0.9, color: new BABYLON.Color3(0.72, 0.62, 0.48) },
            { x: 14, z: 10, scale: 1.0, color: new BABYLON.Color3(0.82, 0.67, 0.48) }
        ];
        const stoneMaterial = new BABYLON.StandardMaterial("village stone", scene);
        stoneMaterial.diffuseTexture = new BABYLON.Texture("assets/assets/textures/floor.png", scene);
        stoneMaterial.diffuseTexture.uScale = 2;
        stoneMaterial.diffuseTexture.vScale = 2;
        const roofMaterial = new BABYLON.StandardMaterial("terracotta roof", scene);
        roofMaterial.diffuseTexture = new BABYLON.Texture("assets/assets/textures/roof.jpg", scene);
        roofMaterial.diffuseTexture.uScale = 2;
        roofMaterial.diffuseTexture.vScale = 2;
        const windowFrame = new BABYLON.StandardMaterial("window frames", scene);
        windowFrame.diffuseColor = new BABYLON.Color3(0.2, 0.15, 0.11);
        const windowGlass = new BABYLON.StandardMaterial("window glass", scene);
        windowGlass.diffuseColor = new BABYLON.Color3(0.55, 0.82, 0.9);
        windowGlass.emissiveColor = new BABYLON.Color3(0.12, 0.2, 0.22);
        const doorMaterial = new BABYLON.StandardMaterial("wooden doors", scene);
        doorMaterial.diffuseColor = new BABYLON.Color3(0.27, 0.15, 0.08);
        const chimneyMaterial = new BABYLON.StandardMaterial("chimneys", scene);
        chimneyMaterial.diffuseColor = new BABYLON.Color3(0.45, 0.24, 0.17);

        houses.forEach((house, index) => {
            const root = new BABYLON.TransformNode("village house " + (index + 1), scene);
            const groundY = ground.getHeightAtCoordinates(house.x, house.z);
            root.position.set(house.x, groundY, house.z);
            root.rotation.y = Math.atan2(-house.x, -house.z);
            root.scaling.setAll(house.scale);

            const bodyMaterial = new BABYLON.StandardMaterial("house walls " + index, scene);
            bodyMaterial.diffuseColor = house.color;
            const body = BABYLON.MeshBuilder.CreateBox("cottage walls " + index, { width: 4.8, height: 3.1, depth: 4 }, scene);
            body.parent = root;
            body.position.y = 1.55;
            body.material = bodyMaterial;
            shadowGenerator.addShadowCaster(body);

            for (const side of [-1, 1]) {
                const roof = BABYLON.MeshBuilder.CreateBox("roof slope " + index + " " + side, { width: 2.8, height: 0.22, depth: 4.5 }, scene);
                roof.parent = root;
                roof.position.set(side * 0.72, 3.25, 0);
                roof.rotation.z = side * -0.62;
                roof.material = roofMaterial;
                shadowGenerator.addShadowCaster(roof);

                const frame = BABYLON.MeshBuilder.CreateBox("window frame " + index + " " + side, { width: 0.92, height: 1.05, depth: 0.16 }, scene);
                frame.parent = root;
                frame.position.set(side * 1.25, 2.05, 2.05);
                frame.material = windowFrame;
                const glass = BABYLON.MeshBuilder.CreateBox("window glass " + index + " " + side, { width: 0.68, height: 0.8, depth: 0.08 }, scene);
                glass.parent = root;
                glass.position.set(side * 1.25, 2.05, 2.15);
                glass.material = windowGlass;
            }

            const door = BABYLON.MeshBuilder.CreateBox("front door " + index, { width: 0.9, height: 1.9, depth: 0.18 }, scene);
            door.parent = root;
            door.position.set(0, 0.95, 2.08);
            door.material = doorMaterial;
            const chimney = BABYLON.MeshBuilder.CreateBox("chimney " + index, { width: 0.55, height: 1.5, depth: 0.55 }, scene);
            chimney.parent = root;
            chimney.position.set(-1.3, 4.1, -0.6);
            chimney.material = chimneyMaterial;
            shadowGenerator.addShadowCaster(chimney);

            const yaw = root.rotation.y;
            const lanePieces = [];
            const startX = house.x + Math.sin(yaw) * 2.3 * house.scale;
            const startZ = house.z + Math.cos(yaw) * 2.3 * house.scale;
            for (let step = 0; step < 4; step++) {
                const t = (step + 0.5) / 4;
                const x = BABYLON.Scalar.Lerp(startX, 0, t);
                const z = BABYLON.Scalar.Lerp(startZ, 0, t);
                const path = BABYLON.MeshBuilder.CreateBox("village lane " + index + " " + step, { width: 2.1, height: 0.12, depth: 1.15 }, scene);
                path.position.set(x, ground.getHeightAtCoordinates(x, z) + 0.06, z);
                path.rotation.y = yaw;
                path.material = stoneMaterial;
                lanePieces.push(path);
            }
            BABYLON.Mesh.MergeMeshes(lanePieces, true, true);
        });

        const green = BABYLON.MeshBuilder.CreateCylinder("village green", { diameter: 7, height: 0.12, tessellation: 40 }, scene);
        green.position.y = ground.getHeightAtCoordinates(0, 0) + 0.06;
        green.material = stoneMaterial;
    }

    let birds = null;
    soundButton?.addEventListener("click", async () => {
        if (!birds) {
            birds = new Audio(new URL("assets/assets/audio/AMBBird.wav", document.baseURI));
            birds.loop = true;
            birds.volume = 0.35;
            birds.preload = "none";
        }

        if (!birds.paused) {
            birds.pause();
            birds.currentTime = 0;
            soundButton.setAttribute("aria-pressed", "false");
            soundButton.textContent = "Birdsong: off";
            return;
        }

        soundButton.textContent = "Loading birdsong…";
        try {
            await birds.play();
            soundButton.setAttribute("aria-pressed", "true");
            soundButton.textContent = "Birdsong: on";
        } catch (error) {
            console.error("Birdsong could not be played:", error);
            soundButton.setAttribute("aria-pressed", "false");
            soundButton.textContent = "Birdsong unavailable";
        }
    });

    engine.runRenderLoop(() => scene.render());
    window.addEventListener("resize", () => engine.resize());
})();
