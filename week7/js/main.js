(() => {
    const canvas = document.getElementById("renderCanvas");
    const soundButton = document.getElementById("soundToggle");
    if (!canvas || typeof BABYLON === "undefined") return;

    const engine = new BABYLON.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
    const scene = new BABYLON.Scene(engine);
    const assetUrl = (file) => new URL("assets/assets/" + file, document.baseURI).href;
    scene.clearColor = new BABYLON.Color4(0.55, 0.76, 0.9, 1);

    const camera = new BABYLON.ArcRotateCamera("camera", -Math.PI / 2.2, 1.05, 60, new BABYLON.Vector3(0, 3, 0), scene);
    camera.attachControl(canvas, true);
    camera.lowerRadiusLimit = 16;
    camera.upperRadiusLimit = 105;
    camera.lowerBetaLimit = 0.25;
    camera.upperBetaLimit = 1.48;

    const light = new BABYLON.HemisphericLight("daylight", new BABYLON.Vector3(0, 1, 0), scene);
    light.intensity = 0.95;
    const sun = new BABYLON.DirectionalLight("sun", new BABYLON.Vector3(-0.5, -1, 0.3), scene);
    sun.position = new BABYLON.Vector3(30, 50, -30);
    sun.intensity = 0.7;

    const houseLayout = [
        { style: 1, rotation: -Math.PI / 16, x: -6.8, z: 2.5 },
        { style: 2, rotation: -Math.PI / 16, x: -4.5, z: 3 },
        { style: 2, rotation: -Math.PI / 16, x: -1.5, z: 4 },
        { style: 2, rotation: -Math.PI / 3, x: 1.5, z: 6 },
        { style: 2, rotation: 15 * Math.PI / 16, x: -6.4, z: -1.5 },
        { style: 1, rotation: 15 * Math.PI / 16, x: -4.1, z: -1 },
        { style: 2, rotation: 15 * Math.PI / 16, x: -2.1, z: -0.5 },
        { style: 1, rotation: 5 * Math.PI / 4, x: 0, z: -1 },
        { style: 1, rotation: Math.PI + Math.PI / 2.5, x: 0.5, z: -3 },
        { style: 2, rotation: Math.PI + Math.PI / 2.1, x: 0.75, z: -5 },
        { style: 1, rotation: Math.PI + Math.PI / 2.25, x: 0.75, z: -7 },
        { style: 2, rotation: Math.PI / 1.9, x: 4.75, z: -1 },
        { style: 1, rotation: Math.PI / 1.95, x: 4.5, z: -3 },
        { style: 2, rotation: Math.PI / 1.9, x: 4.75, z: -5 },
        { style: 1, rotation: Math.PI / 1.9, x: 4.75, z: -7 },
        { style: 2, rotation: -Math.PI / 3, x: 5.25, z: 2 },
        { style: 1, rotation: -Math.PI / 3, x: 6, z: 4 }
    ];

    const sky = BABYLON.MeshBuilder.CreateBox("skybox", { size: 900 }, scene);
    const skyMaterial = new BABYLON.StandardMaterial("skybox material", scene);
    skyMaterial.backFaceCulling = false;
    skyMaterial.disableLighting = true;
    skyMaterial.reflectionTexture = BABYLON.CubeTexture.CreateFromImages([
        assetUrl("textures/skybox/skybox_px.jpg"),
        assetUrl("textures/skybox/skybox_py.jpg"),
        assetUrl("textures/skybox/skybox_pz.jpg"),
        assetUrl("textures/skybox/skybox_nx.jpg"),
        assetUrl("textures/skybox/skybox_ny.jpg"),
        assetUrl("textures/skybox/skybox_nz.jpg")
    ], scene);
    skyMaterial.reflectionTexture.coordinatesMode = BABYLON.Texture.SKYBOX_MODE;
    skyMaterial.disableLighting = true;
    sky.material = skyMaterial;
    sky.infiniteDistance = true;
    sky.isPickable = false;

    const terrain = BABYLON.MeshBuilder.CreateGroundFromHeightMap(
        "village terrain",
        assetUrl("environments/villageheightmap.png"),
        {
            width: 160, height: 160, subdivisions: 120, minHeight: 0, maxHeight: 12,
            onReady: (ground) => {
                ground.computeWorldMatrix(true);
                scatterTrees(ground);
                addVillageHouses(ground);
            }
        },
        scene
    );
    const grass = new BABYLON.StandardMaterial("valley grass", scene);
    grass.diffuseTexture = new BABYLON.Texture(assetUrl("environments/valleygrass.png"), scene);
    grass.diffuseTexture.uScale = 20;
    grass.diffuseTexture.vScale = 20;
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
            assetUrl("sprites/tree.png"), scene, false, true, BABYLON.Texture.TRILINEAR_SAMPLINGMODE,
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
        treeTexture.level = 2.2;
        const spriteMaterial = new BABYLON.StandardMaterial("tree sprite material", scene);
        spriteMaterial.diffuseTexture = treeTexture;
        spriteMaterial.useAlphaFromDiffuseTexture = true;
        spriteMaterial.backFaceCulling = false;
        spriteMaterial.disableLighting = true;
        spriteMaterial.emissiveColor = new BABYLON.Color3(0.36, 0.42, 0.22);

        let spriteTemplate = null;
        const clearings = houseLayout.map(({ x, z }) => [x * 3, z * 3]);
        const villagePathSegments = [
            [[7, -29], [7, 29]],
            [[-29, -1], [7, 9]],
            [[7, 9], [24, 29]],
            [[-29, 1], [7, -9]],
            [[7, -9], [24, -29]]
        ];
        function distanceToSegment(x, z, start, end) {
            const dx = end[0] - start[0];
            const dz = end[1] - start[1];
            const lengthSquared = dx * dx + dz * dz;
            const projection = BABYLON.Scalar.Clamp(
                ((x - start[0]) * dx + (z - start[1]) * dz) / lengthSquared,
                0, 1
            );
            return Math.hypot(x - (start[0] + projection * dx), z - (start[1] + projection * dz));
        }
        const bark = new BABYLON.StandardMaterial("tree bark", scene);
        bark.diffuseColor = new BABYLON.Color3(0.48, 0.32, 0.18);
        bark.emissiveColor = new BABYLON.Color3(0.1, 0.06, 0.025);
        const leaves = new BABYLON.StandardMaterial("tree leaves", scene);
        leaves.diffuseColor = new BABYLON.Color3(0.42, 0.68, 0.25);
        leaves.emissiveColor = new BABYLON.Color3(0.16, 0.22, 0.07);

        for (let i = 0; i < 180; i++) {
            const x = Math.sin(i * 9.37) * 68;
            const z = Math.cos(i * 4.21) * 68;
            const onVillagePath = villagePathSegments.some(([start, end]) =>
                distanceToSegment(x, z, start, end) < 5
            );
            if (
                (Math.abs(x) < 9 && Math.abs(z) < 9) ||
                clearings.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 9) ||
                onVillagePath
            ) continue;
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
        const green = BABYLON.MeshBuilder.CreateGround(
            "village green", { width: 58, height: 58 }, scene
        );
        const greenY = ground.getHeightAtCoordinates(0, 0) + 0.08;
        green.position.y = greenY;
        const greenMaterial = new BABYLON.StandardMaterial("village green texture", scene);
        greenMaterial.diffuseTexture = new BABYLON.Texture(
            assetUrl("environments/villagegreen.png"), scene
        );
        greenMaterial.diffuseTexture.hasAlpha = true;
        greenMaterial.useAlphaFromDiffuseTexture = true;
        greenMaterial.backFaceCulling = false;
        greenMaterial.specularColor = new BABYLON.Color3(0.08, 0.1, 0.06);
        green.material = greenMaterial;

        const roofMaterial = new BABYLON.StandardMaterial("terracotta roof", scene);
        roofMaterial.diffuseTexture = new BABYLON.Texture(
            assetUrl("textures/roof.jpg"), scene
        );
        const houseTemplates = new Map();
        [1, 2].forEach((style) => {
            const faceUV = [];
            let houseTexture;
            if (style === 1) {
                houseTexture = new BABYLON.Texture(assetUrl("textures/cubehouse.png"), scene);
                faceUV[0] = new BABYLON.Vector4(0.5, 0, 0.75, 1);
                faceUV[1] = new BABYLON.Vector4(0, 0, 0.25, 1);
                faceUV[2] = new BABYLON.Vector4(0.25, 0, 0.5, 1);
                faceUV[3] = new BABYLON.Vector4(0.75, 0, 1, 1);
            } else {
                houseTexture = new BABYLON.Texture(assetUrl("textures/semihouse.png"), scene);
                faceUV[0] = new BABYLON.Vector4(0.6, 0, 1, 1);
                faceUV[1] = new BABYLON.Vector4(0, 0, 0.4, 1);
                faceUV[2] = new BABYLON.Vector4(0.4, 0, 0.6, 1);
                faceUV[3] = new BABYLON.Vector4(0.4, 0, 0.6, 1);
            }

            const wallMaterial = new BABYLON.StandardMaterial("house walls style " + style, scene);
            wallMaterial.diffuseTexture = houseTexture;
            const body = BABYLON.MeshBuilder.CreateBox(
                "cottage walls style " + style,
                { width: style, height: 1, faceUV, wrap: true }, scene
            );
            body.position.y = 0.5;
            body.material = wallMaterial;

            const roof = BABYLON.MeshBuilder.CreateCylinder(
                "triangle roof style " + style,
                { diameter: 1.3, height: 1.2, tessellation: 3 }, scene
            );
            roof.scaling.x = 0.75;
            roof.scaling.y = style * 0.85;
            roof.rotation.z = Math.PI / 2;
            roof.position.y = 1.22;
            roof.material = roofMaterial;

            const houseMesh = BABYLON.Mesh.MergeMeshes(
                [body, roof], true, true, undefined, false, true
            );
            if (houseMesh) houseTemplates.set(style, houseMesh);
        });

        houseLayout.forEach((house, index) => {
            const template = houseTemplates.get(house.style);
            if (!template) return;
            const houseMesh = index < 2
                ? template
                : template.createInstance("village house " + (index + 1));
            houseMesh.position.set(house.x * 3, greenY, house.z * 3);
            houseMesh.rotation.y = house.rotation;
            houseMesh.scaling.setAll(3.2);
            shadowGenerator.addShadowCaster(houseMesh);
        });
    }

    let birds = null;
    soundButton?.addEventListener("click", async () => {
        if (!birds) {
            birds = new Audio(assetUrl("audio/AMBBird.wav"));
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
