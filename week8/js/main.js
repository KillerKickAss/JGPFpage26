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
        "raised grass platform base", { width: 90, height: 4, depth: 90 }, scene
    );
    platform.position.y = -2;
    platform.checkCollisions = true;
    const platformMaterial = new BABYLON.StandardMaterial("platform stone sides", scene);
    platformMaterial.diffuseColor = new BABYLON.Color3(0.2, 0.22, 0.25);
    platformMaterial.specularColor = new BABYLON.Color3(0.08, 0.09, 0.1);
    platform.material = platformMaterial;

    // Set to false to keep Scene 3 as a flat grass platform.
    const USE_RANDOM_HEIGHT_MAP = true;
    const PLATFORM_SIZE = 90;
    const HEIGHT_MAP_SAMPLES = 9;
    let randomSeed = 2026;
    const randomHeightMap = Array.from({ length: HEIGHT_MAP_SAMPLES }, () =>
        Array.from({ length: HEIGHT_MAP_SAMPLES }, () => {
            randomSeed = (randomSeed * 1664525 + 1013904223) >>> 0;
            return randomSeed / 4294967296;
        })
    );

    function sampleTerrainHeight(x, z) {
        if (!USE_RANDOM_HEIGHT_MAP) return 0;
        const u = BABYLON.Scalar.Clamp((x + PLATFORM_SIZE / 2) / PLATFORM_SIZE, 0, 1);
        const v = BABYLON.Scalar.Clamp((z + PLATFORM_SIZE / 2) / PLATFORM_SIZE, 0, 1);
        const gx = u * (HEIGHT_MAP_SAMPLES - 1);
        const gz = v * (HEIGHT_MAP_SAMPLES - 1);
        const x0 = Math.floor(gx);
        const z0 = Math.floor(gz);
        const x1 = Math.min(x0 + 1, HEIGHT_MAP_SAMPLES - 1);
        const z1 = Math.min(z0 + 1, HEIGHT_MAP_SAMPLES - 1);
        const tx = gx - x0;
        const tz = gz - z0;
        const smoothX = tx * tx * (3 - 2 * tx);
        const smoothZ = tz * tz * (3 - 2 * tz);
        const top = BABYLON.Scalar.Lerp(randomHeightMap[z0][x0], randomHeightMap[z0][x1], smoothX);
        const bottom = BABYLON.Scalar.Lerp(randomHeightMap[z1][x0], randomHeightMap[z1][x1], smoothX);
        const edgeFade = BABYLON.Scalar.Clamp(Math.min(u, 1 - u, v, 1 - v) * 8, 0, 1);
        return BABYLON.Scalar.Lerp(top, bottom, smoothZ) * 3.2 * edgeFade;
    }

    const grassTop = BABYLON.MeshBuilder.CreateGround(
        "grassy platform top",
        { width: PLATFORM_SIZE, height: PLATFORM_SIZE, subdivisions: 72, updatable: true },
        scene
    );
    grassTop.position.y = 0.02;
    grassTop.checkCollisions = true;
    grassTop.receiveShadows = true;
    const terrainPositions = grassTop.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    for (let i = 0; i < terrainPositions.length; i += 3) {
        terrainPositions[i + 1] = sampleTerrainHeight(terrainPositions[i], terrainPositions[i + 2]);
    }
    grassTop.updateVerticesData(BABYLON.VertexBuffer.PositionKind, terrainPositions);
    const terrainNormals = [];
    BABYLON.VertexData.ComputeNormals(
        terrainPositions,
        grassTop.getIndices(),
        terrainNormals
    );
    grassTop.updateVerticesData(BABYLON.VertexBuffer.NormalKind, terrainNormals);
    grassTop.refreshBoundingInfo();
    const groundMaterial = new BABYLON.StandardMaterial("grassy platform material", scene);
    groundMaterial.diffuseTexture = new BABYLON.Texture(
        "./assets/assets/environments/valleygrass.png", scene
    );
    groundMaterial.diffuseTexture.uScale = 18;
    groundMaterial.diffuseTexture.vScale = 18;
    groundMaterial.specularColor = new BABYLON.Color3(0.08, 0.1, 0.08);
    grassTop.material = groundMaterial;

    function getGroundHeight(x, z) {
        return grassTop.position.y + sampleTerrainHeight(x, z);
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
    const boundaryWalls = [];
    boundaries.forEach(([name, width, height, depth, x, z]) => {
        const wall = BABYLON.MeshBuilder.CreateBox(
            "forest boundary wall " + name,
            { width, height, depth }, scene
        );
        wall.position.set(x, 2, z);
        wall.checkCollisions = true;
        wall.material = boundaryMaterial;
        boundaryWalls.push(wall);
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
        mesh.position.set(x, getGroundHeight(x, z) + 0.85, z);
        mesh.checkCollisions = true;
        mesh.material = crateMaterial;
        pushableBoxes.push({
            mesh,
            halfSize: 0.9
        });
    });
    const stackX = 28;
    const stackZ = 12;
    for (let level = 0; level < 3; level++) {
        const box = BABYLON.MeshBuilder.CreateBox(
            "stacked display crate " + (level + 1),
            { width: 1.8, height: 1.7, depth: 1.8 }, scene
        );
        box.position.set(stackX, getGroundHeight(stackX, stackZ) + 0.85 + level * 1.7, stackZ);
        box.checkCollisions = true;
        box.material = crateMaterial;
        pushableBoxes.push({ mesh: box, halfSize: 0.9 });
    }

    const animations = new Map();
    let activeAnimation = null;
    let characterReady = false;
    let physicsReady = false;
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
        if (physicsReady && status) status.textContent = "Ready — explore the grassy platform and push the crates.";
    }

    async function addNature(file, x, z, scale) {
        const result = await BABYLON.SceneLoader.ImportMeshAsync(
            "", "./assets/assets/nature/glTF/", file, scene
        ).catch(() => null);
        if (!result) return;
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

    async function initializePhysics() {
        try {
            const havokInstance = await HavokPhysics();
            const physicsPlugin = new BABYLON.HavokPlugin(true, havokInstance);
            scene.enablePhysics(new BABYLON.Vector3(0, -9.81, 0), physicsPlugin);

            new BABYLON.PhysicsAggregate(
                platform, BABYLON.PhysicsShapeType.BOX,
                { mass: 0, friction: 0.9, restitution: 0 }, scene
            );
            new BABYLON.PhysicsAggregate(
                grassTop, BABYLON.PhysicsShapeType.MESH,
                { mass: 0, friction: 0.9, restitution: 0 }, scene
            );
            boundaryWalls.forEach((wall) => new BABYLON.PhysicsAggregate(
                wall, BABYLON.PhysicsShapeType.BOX,
                { mass: 0, friction: 0.8, restitution: 0 }, scene
            ));
            pushableBoxes.forEach((crate) => {
                crate.physics = new BABYLON.PhysicsAggregate(
                    crate.mesh, BABYLON.PhysicsShapeType.BOX,
                    { mass: 1, friction: 0.85, restitution: 0.02 }, scene
                );
            });

            physicsReady = true;
            if (characterReady && status) {
                status.textContent = "Ready — explore the grassy platform and push the crates.";
            }
        } catch (error) {
            console.error("Could not start box physics:", error);
            if (status) status.textContent = "The box physics could not load. Check the connection and reload this scene.";
        }
    }

    initializePhysics();
    loadCharacter().catch(error => {
        console.error("Could not load the Week 8 character:", error);
        if (status) status.textContent = "The character could not load. Make sure this page is served from the project site.";
    });
    Promise.all(natureLoads).catch(error => console.warn("Some nature models could not load:", error));

    const movement = new BABYLON.Vector3();
    scene.onBeforeRenderObservable.add(() => {
        if (!characterReady || !physicsReady) return;
        const delta = Math.min(scene.getEngine().getDeltaTime() / 1000, 0.05);
        const forward = keys.has("w") || keys.has("arrowup");
        const backward = keys.has("s") || keys.has("arrowdown");
        const left = keys.has("a") || keys.has("arrowleft");
        const right = keys.has("d") || keys.has("arrowright");
        const horizontal = (right ? 1 : 0) - (left ? 1 : 0);
        const vertical = (forward ? 1 : 0) - (backward ? 1 : 0);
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
                const crateHeight = crate.mesh.getBoundingInfo().boundingBox.extendSizeWorld.y * 2;
                const canReachCrate = Math.abs(crate.mesh.position.y - playerCollider.position.y) < crateHeight / 2 + 0.9;
                if (overlapsPlayerPath && isInFront && canReachCrate && crate.physics) {
                    const impactPoint = crate.mesh.position.add(new BABYLON.Vector3(0, 0.45, 0));
                    crate.physics.body.applyForce(movement.scale(14), impactPoint);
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

        camera.target.copyFrom(characterRoot.position.add(new BABYLON.Vector3(0, 1.3, 0)));
    });

    engine.runRenderLoop(() => scene.render());
    window.addEventListener("resize", () => engine.resize());
})();





