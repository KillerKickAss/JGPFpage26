(() => {
    const canvas = document.getElementById("renderCanvas");
    const status = document.getElementById("sceneStatus");
    if (!canvas || typeof BABYLON === "undefined") return;

    const engine = new BABYLON.Engine(canvas, true, { stencil: true });
    const scene = new BABYLON.Scene(engine);
    scene.collisionsEnabled = true;
    scene.clearColor = new BABYLON.Color4(0.55, 0.76, 0.9, 1);

    const camera = new BABYLON.ArcRotateCamera("camera", -Math.PI / 2, 1.06, 22, new BABYLON.Vector3(0, 1.5, 0), scene);
    camera.keysUp = [];
    camera.keysDown = [];
    camera.keysLeft = [];
    camera.keysRight = [];
    camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput");
    camera.attachControl(canvas, true);
    camera.lowerRadiusLimit = 8;
    camera.upperRadiusLimit = 36;
    camera.lowerBetaLimit = 0.35;
    camera.upperBetaLimit = 1.48;

    const light = new BABYLON.HemisphericLight("daylight", new BABYLON.Vector3(0, 1, 0), scene);
    light.intensity = 0.95;
    const sun = new BABYLON.DirectionalLight("sun", new BABYLON.Vector3(-0.5, -1, 0.2), scene);
    sun.position = new BABYLON.Vector3(15, 30, -10);
    sun.intensity = 0.8;

    const floor = BABYLON.MeshBuilder.CreateGround("forest floor", { width: 60, height: 60, subdivisions: 2 }, scene);
    const groundMaterial = new BABYLON.StandardMaterial("grass", scene);
    groundMaterial.diffuseTexture = new BABYLON.Texture("../week7/assets/assets/environments/valleygrass.png", scene);
    groundMaterial.diffuseTexture.uScale = 10;
    groundMaterial.diffuseTexture.vScale = 10;
    floor.material = groundMaterial;
    floor.checkCollisions = true;

    const boundaryMaterial = new BABYLON.StandardMaterial("forest boundary material", scene);
    boundaryMaterial.diffuseColor = new BABYLON.Color3(0.2, 0.29, 0.25);
    boundaryMaterial.specularColor = new BABYLON.Color3(0.08, 0.1, 0.08);
    const boundaries = [
        ["north", 60, 3.2, 1, 0, 29.5],
        ["south", 60, 3.2, 1, 0, -29.5],
        ["east", 1, 3.2, 60, 29.5, 0],
        ["west", 1, 3.2, 60, -29.5, 0]
    ];
    boundaries.forEach(([name, width, height, depth, x, z]) => {
        const wall = BABYLON.MeshBuilder.CreateBox(
            "forest boundary wall " + name,
            { width, height, depth }, scene
        );
        wall.position.set(x, height / 2, z);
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
    [[0, -3.5], [-3.5, 3.5], [4, 1]].forEach(([x, z], index) => {
        const mesh = BABYLON.MeshBuilder.CreateBox(
            "pushable physics crate " + (index + 1),
            { width: 1.5, height: 1.4, depth: 1.5 }, scene
        );
        mesh.position.set(x, 0.7, z);
        mesh.checkCollisions = true;
        mesh.material = crateMaterial;
        pushableBoxes.push({
            mesh,
            velocity: BABYLON.Vector3.Zero(),
            halfSize: 0.75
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
        if (status) status.textContent = "Ready — push the wooden crates and stay inside the boundary wall.";
    }

    async function addNature(file, x, z, scale) {
        const result = await BABYLON.SceneLoader.ImportMeshAsync("", "./assets/assets/nature/glTF/", file, scene).catch(() => null);
        if (!result) return;
        const root = new BABYLON.TransformNode("nature " + x + " " + z, scene);
        result.meshes.forEach(mesh => {
            if (!mesh.parent) mesh.parent = root;
            mesh.checkCollisions = mesh.getTotalVertices() > 0;
        });
        root.position.set(x, 0, z);
        root.scaling.setAll(scale);
    }

    const forest = [
        ["CommonTree_1.gltf", -8, -5, 1.8], ["CommonTree_1.gltf", 8, -8, 1.5],
        ["CommonTree_1.gltf", -10, 8, 1.3], ["CommonTree_1.gltf", 11, 5, 1.7],
        ["Bush_Common.gltf", -4, -8, 2.2], ["Bush_Common_Flowers.gltf", 5, 8, 1.8],
        ["TwistedTree_1.gltf", -18, -12, 1.5], ["DeadTree_1.gltf", -14, -1, 1.2]
    ];
    const natureLoads = forest.map(([file, x, z, scale]) => addNature(file, x, z, scale));

    loadCharacter().catch(error => {
        console.error("Could not load the Week 8 character:", error);
        if (status) status.textContent = "The character could not load. Make sure this page is served from the project site.";
    });
    Promise.all(natureLoads).catch(error => console.warn("Some nature models could not load:", error));

    const movement = new BABYLON.Vector3();
    scene.onBeforeRenderObservable.add(() => {
        if (!characterReady) return;
        const delta = Math.min(scene.getEngine().getDeltaTime() / 1000, 0.05);
        const forward = keys.has("w") || keys.has("arrowup");
        const backward = keys.has("s") || keys.has("arrowdown");
        const left = keys.has("a") || keys.has("arrowleft");
        const right = keys.has("d") || keys.has("arrowright");
        movement.set((right ? 1 : 0) - (left ? 1 : 0), 0, (backward ? 1 : 0) - (forward ? 1 : 0));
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
            playerCollider.position.x = BABYLON.Scalar.Clamp(playerCollider.position.x, -28.4, 28.4);
            playerCollider.position.z = BABYLON.Scalar.Clamp(playerCollider.position.z, -28.4, 28.4);
            characterRoot.position.x = playerCollider.position.x;
            characterRoot.position.z = playerCollider.position.z;
            facing = Math.atan2(movement.x, movement.z);
            characterRoot.rotation.y = facing;
            playAnimation("Run");
        } else {
            playAnimation("Idle");
        }

        pushableBoxes.forEach((crate) => {
            crate.mesh.position.x = BABYLON.Scalar.Clamp(
                crate.mesh.position.x + crate.velocity.x * delta, -27, 27
            );
            crate.mesh.position.z = BABYLON.Scalar.Clamp(
                crate.mesh.position.z + crate.velocity.z * delta, -27, 27
            );
            crate.velocity.scaleInPlace(Math.exp(-4 * delta));
            if (crate.velocity.lengthSquared() < 0.0025) crate.velocity.set(0, 0, 0);
        });

        camera.target.copyFrom(characterRoot.position.add(new BABYLON.Vector3(0, 1.3, 0)));
    });

    engine.runRenderLoop(() => scene.render());
    window.addEventListener("resize", () => engine.resize());
})();





