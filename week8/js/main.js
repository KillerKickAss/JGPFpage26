(() => {
    const canvas = document.getElementById("renderCanvas");
    const status = document.getElementById("sceneStatus");
    if (!canvas || typeof BABYLON === "undefined") return;

    const engine = new BABYLON.Engine(canvas, true, { stencil: true });
    const scene = new BABYLON.Scene(engine);
    scene.collisionsEnabled = true;
    scene.clearColor = new BABYLON.Color4(0.55, 0.76, 0.9, 1);

    const camera = new BABYLON.ArcRotateCamera("camera", -Math.PI / 2.75, 1.06, 32, new BABYLON.Vector3(0, 1.5, 0), scene);
    camera.keysUp = [];
    camera.keysDown = [];
    camera.keysLeft = [];
    camera.keysRight = [];
    camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput");
    camera.attachControl(canvas, true);
    camera.lowerRadiusLimit = 12;
    camera.upperRadiusLimit = 95;
    camera.lowerBetaLimit = 0.35;
    camera.upperBetaLimit = 1.48;

    const light = new BABYLON.HemisphericLight("daylight", new BABYLON.Vector3(0, 1, 0), scene);
    light.intensity = 0.95;
    const sun = new BABYLON.DirectionalLight("sun", new BABYLON.Vector3(-0.5, -1, 0.2), scene);
    sun.position = new BABYLON.Vector3(15, 30, -10);
    sun.intensity = 0.8;

    const platform = BABYLON.MeshBuilder.CreateBox(
        "raised height-map platform base", { width: 90, height: 4, depth: 90 }, scene
    );
    platform.position.y = -2;
    platform.checkCollisions = true;
    const platformMaterial = new BABYLON.StandardMaterial("platform stone sides", scene);
    platformMaterial.diffuseColor = new BABYLON.Color3(0.2, 0.22, 0.25);
    platformMaterial.specularColor = new BABYLON.Color3(0.08, 0.09, 0.1);
    platform.material = platformMaterial;

    let terrain;
    let terrainReady = false;
    let resolveTerrainReady;
    const terrainReadyPromise = new Promise((resolve) => {
        resolveTerrainReady = resolve;
    });
    terrain = BABYLON.MeshBuilder.CreateGroundFromHeightMap(
        "raised height-map hillside",
        "../week7/assets/assets/environments/villageheightmap.png",
        {
            width: 90,
            height: 90,
            subdivisions: 100,
            minHeight: 0,
            maxHeight: 7,
            onReady: (ground) => {
                ground.computeWorldMatrix(true);
                terrainReady = true;
                resolveTerrainReady();
                if (characterReady && status) {
                    status.textContent = "Ready — explore the hills and push the crates.";
                }
            }
        },
        scene
    );
    const groundMaterial = new BABYLON.StandardMaterial("hillside grass", scene);
    groundMaterial.diffuseTexture = new BABYLON.Texture(
        "../week7/assets/assets/environments/valleygrass.png", scene
    );
    groundMaterial.diffuseTexture.uScale = 18;
    groundMaterial.diffuseTexture.vScale = 18;
    terrain.material = groundMaterial;
    terrain.checkCollisions = true;

    function getGroundHeight(x, z) {
        if (!terrainReady) return 0;
        return terrain.getHeightAtCoordinates(x, z) || 0;
    }

    const boundaryMaterial = new BABYLON.StandardMaterial("forest boundary material", scene);
    boundaryMaterial.diffuseColor = new BABYLON.Color3(0.2, 0.29, 0.25);
    boundaryMaterial.specularColor = new BABYLON.Color3(0.08, 0.1, 0.08);
    const boundaries = [
        ["north", 90, 12, 1, 0, 44.5],
        ["south", 90, 12, 1, 0, -44.5],
        ["east", 1, 12, 90, 44.5, 0],
        ["west", 1, 12, 90, -44.5, 0]
    ];
    boundaries.forEach(([name, width, height, depth, x, z]) => {
        const wall = BABYLON.MeshBuilder.CreateBox(
            "forest boundary wall " + name,
            { width, height, depth }, scene
        );
        wall.position.set(x, 2, z);
        wall.checkCollisions = true;
        wall.material = boundaryMaterial;
    });

    const keys = new Set();
    const blockedKeys = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "]);
    window.addEventListener("keydown", event => {
        if (blockedKeys.has(event.key)) event.preventDefault();
        keys.add(event.key.toLowerCase());
    });
    window.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
    window.addEventListener("blur", () => keys.clear());

    const characterRoot = new BABYLON.TransformNode("character movement root", scene);
    const playerCollider = BABYLON.MeshBuilder.CreateBox("player collision body", { width: 0.8, height: 1.8, depth: 0.8 }, scene);
    playerCollider.isVisible = false;
    playerCollider.checkCollisions = true;
    playerCollider.ellipsoid = new BABYLON.Vector3(0.4, 0.9, 0.4);
    playerCollider.position.y = 0.95;

    const pushableBoxes = [];
    const crateMaterial = new BABYLON.StandardMaterial("pushable crate material", scene);
    crateMaterial.diffuseColor = new BABYLON.Color3(0.58, 0.34, 0.18);
    crateMaterial.specularColor = new BABYLON.Color3(0.12, 0.1, 0.08);
    [[0, -3.5], [-3.5, 3.5], [4, 1], [0, 13], [17, 0], [-20, 14], [16, -18], [-7, 23]].forEach(([x, z], index) => {
        const mesh = BABYLON.MeshBuilder.CreateBox(
            "pushable physics crate " + (index + 1),
            { width: 1.8, height: 1.7, depth: 1.8 }, scene
        );
        mesh.position.set(x, 0.85, z);
        mesh.checkCollisions = true;
        mesh.material = crateMaterial;
        pushableBoxes.push({
            mesh,
            velocity: BABYLON.Vector3.Zero(),
            halfSize: 0.9
        });
    });
    const animations = new Map();
    let activeAnimation = null;
    let characterReady = false;
    let facing = 0;

    function playAnimation(name) {
        const next = animations.get(name);
        if (!next || activeAnimation === next) return;
        activeAnimation?.stop();
        next.start(true, 1.0);
        activeAnimation = next;
    }

    async function loadCharacter() {
        const result = await BABYLON.SceneLoader.ImportMeshAsync("", "./assets/assets/men/", "Farmer.gltf", scene);
        result.meshes.forEach(mesh => {
            if (mesh.parent == null) mesh.parent = characterRoot;
            mesh.checkCollisions = false;
        });
        result.animationGroups.forEach(group => animations.set(group.name, group));
        characterRoot.position.y = 0;
        characterReady = true;
        playAnimation("Idle");
        if (status) status.textContent = terrainReady ? "Ready — explore the hills and push the crates." : "Character ready; loading the hillside…";
    }

    async function addNature(file, x, z, scale) {
        const result = await BABYLON.SceneLoader.ImportMeshAsync(
            "", "./assets/assets/nature/glTF/", file, scene
        ).catch(() => null);
        if (!result) return;
        await terrainReadyPromise;
        const root = new BABYLON.TransformNode("nature " + x + " " + z, scene);
        result.meshes.forEach(mesh => {
            if (!mesh.parent) mesh.parent = root;
            mesh.checkCollisions = mesh.getTotalVertices() > 0;
        });
        root.position.set(x, getGroundHeight(x, z), z);
        root.scaling.setAll(scale);
    }

    const forest = [
        ["CommonTree_1.gltf", -22, -16, 1.8], ["CommonTree_1.gltf", 23, -19, 1.5],
        ["CommonTree_1.gltf", -24, 22, 1.3], ["CommonTree_1.gltf", 25, 22, 1.7],
        ["Bush_Common.gltf", -21, -23, 2.2], ["Bush_Common_Flowers.gltf", 19, 23, 1.8],
        ["TwistedTree_1.gltf", -31, -12, 1.5], ["DeadTree_1.gltf", -27, 1, 1.2],
        ["CommonTree_2.gltf", 0, 32, 1.6], ["CommonTree_3.gltf", 1, -33, 1.5],
        ["Pine_2.gltf", -34, 17, 1.4], ["Pine_3.gltf", 34, -7, 1.5],
        ["Bush_Common.gltf", 31, 25, 1.8], ["Bush_Common_Flowers.gltf", -32, -27, 1.7]
    ];
    const natureLoads = forest.map(([file, x, z, scale]) => addNature(file, x, z, scale));

    loadCharacter().catch(error => {
        console.error("Could not load the Week 8 character:", error);
        if (status) status.textContent = "The character could not load. Make sure this page is served from the project site.";
    });
    Promise.all(natureLoads).catch(error => console.warn("Some nature models could not load:", error));

    const movement = new BABYLON.Vector3();
    scene.onBeforeRenderObservable.add(() => {
        if (!characterReady || !terrainReady) return;
        const delta = Math.min(scene.getEngine().getDeltaTime() / 1000, 0.05);
        const forward = keys.has("w") || keys.has("arrowup");
        const backward = keys.has("s") || keys.has("arrowdown");
        const left = keys.has("a") || keys.has("arrowleft");
        const right = keys.has("d") || keys.has("arrowright");
        const horizontal = (right ? 1 : 0) - (left ? 1 : 0);
        const vertical = (backward ? 1 : 0) - (forward ? 1 : 0);
        const cameraRight = camera.getDirection(BABYLON.Axis.X);
        const cameraForward = camera.getDirection(BABYLON.Axis.Z);
        cameraRight.y = 0;
        cameraForward.y = 0;
        cameraRight.normalize();
        cameraForward.normalize();
        movement.set(
            cameraRight.x * horizontal + cameraForward.x * vertical,
            0,
            cameraRight.z * horizontal + cameraForward.z * vertical
        );
        const moving = movement.lengthSquared() > 0;

        if (moving) {
            movement.normalize();
            const nextX = playerCollider.position.x + movement.x * delta * 6;
            const nextZ = playerCollider.position.z + movement.z * delta * 6;
            pushableBoxes.forEach((crate) => {
                const offsetX = crate.mesh.position.x - playerCollider.position.x;
                const offsetZ = crate.mesh.position.z - playerCollider.position.z;
                const overlapsPlayerPath =
                    Math.abs(nextX - crate.mesh.position.x) < crate.halfSize + 0.4 &&
                    Math.abs(nextZ - crate.mesh.position.z) < crate.halfSize + 0.4;
                const isInFront = offsetX * movement.x + offsetZ * movement.z > -0.1;
                if (overlapsPlayerPath && isInFront) {
                    crate.velocity.addInPlace(movement.scale(14 * delta));
                }
            });

            playerCollider.moveWithCollisions(movement.scale(delta * 6));
            playerCollider.position.x = BABYLON.Scalar.Clamp(playerCollider.position.x, -43.4, 43.4);
            playerCollider.position.z = BABYLON.Scalar.Clamp(playerCollider.position.z, -43.4, 43.4);
            characterRoot.position.x = playerCollider.position.x;
            characterRoot.position.z = playerCollider.position.z;
            facing = Math.atan2(movement.x, movement.z);
            characterRoot.rotation.y = facing;
            playAnimation("Run");
        } else {
            playAnimation("Idle");
        }

        playerCollider.position.y = getGroundHeight(playerCollider.position.x, playerCollider.position.z) + 0.95;
        characterRoot.position.y = playerCollider.position.y - 0.95;

        pushableBoxes.forEach((crate) => {
            crate.mesh.position.x = BABYLON.Scalar.Clamp(
                crate.mesh.position.x + crate.velocity.x * delta, -42, 42
            );
            crate.mesh.position.z = BABYLON.Scalar.Clamp(
                crate.mesh.position.z + crate.velocity.z * delta, -42, 42
            );
            crate.mesh.position.y = getGroundHeight(crate.mesh.position.x, crate.mesh.position.z) + 0.85;
            crate.velocity.scaleInPlace(Math.exp(-4 * delta));
            if (crate.velocity.lengthSquared() < 0.0025) crate.velocity.set(0, 0, 0);
        });

        camera.target.copyFrom(characterRoot.position.add(new BABYLON.Vector3(0, 1.3, 0)));
    });

    engine.runRenderLoop(() => scene.render());
    window.addEventListener("resize", () => engine.resize());
})();





