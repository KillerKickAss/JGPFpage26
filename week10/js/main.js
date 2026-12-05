(() => {
    const canvas = document.getElementById("renderCanvas");
    if (!canvas || typeof BABYLON === "undefined" || !BABYLON.GUI) return;

    const engine = new BABYLON.Engine(canvas, true);
    const scenes = [];
    let activeScene = null;
    let audioContext = null;
    let audioEnabled = false;
    let ambientOscillator = null;
    let ambientGain = null;
    let missionStatus = null;
    let missionSamples = 0;
    let resetMission = () => {};

    const uiColor = "#eaf5ff";
    const accentColor = "#83ddff";

    function makeCamera(scene, name, target, radius) {
        const camera = new BABYLON.ArcRotateCamera(
            name, -Math.PI / 2.2, 1.1, radius, target, scene
        );
        camera.lowerRadiusLimit = Math.max(5, radius - 4);
        camera.upperRadiusLimit = radius + 8;
        camera.lowerBetaLimit = 0.65;
        camera.upperBetaLimit = 1.4;
        camera.wheelDeltaPercentage = 0.01;
        camera.keysUp = [];
        camera.keysDown = [];
        camera.keysLeft = [];
        camera.keysRight = [];
        camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput");
        return camera;
    }

    function addLights(scene) {
        const hemi = new BABYLON.HemisphericLight(
            "sky light", new BABYLON.Vector3(0, 1, 0), scene
        );
        hemi.intensity = 0.7;
        const sun = new BABYLON.DirectionalLight(
            "sun light", new BABYLON.Vector3(-0.5, -1, 0.35), scene
        );
        sun.position = new BABYLON.Vector3(10, 16, -8);
        sun.intensity = 1.25;
    }

    function addTitle(ui, title, subtitle) {
        const panel = new BABYLON.GUI.StackPanel("title panel");
        panel.width = "82%";
        panel.height = "170px";
        panel.verticalAlignment = BABYLON.GUI.Control.VERTICAL_ALIGNMENT_TOP;
        panel.top = "7%";
        ui.addControl(panel);

        const heading = new BABYLON.GUI.TextBlock("scene title", title);
        heading.height = "82px";
        heading.color = uiColor;
        heading.fontSize = 44;
        heading.fontWeight = "bold";
        panel.addControl(heading);

        const description = new BABYLON.GUI.TextBlock("scene subtitle", subtitle);
        description.height = "56px";
        description.color = "#b7cada";
        description.fontSize = 18;
        description.textWrapping = true;
        panel.addControl(description);
    }

    function makeButton(label, color = "#173e55") {
        const button = BABYLON.GUI.Button.CreateSimpleButton(label, label);
        button.width = "230px";
        button.height = "52px";
        button.color = uiColor;
        button.background = color;
        button.thickness = 1;
        button.cornerRadius = 12;
        button.fontSize = 17;
        button.paddingTop = "7px";
        button.paddingBottom = "7px";
        return button;
    }

    function playCue(frequency = 660) {
        if (!audioEnabled || !audioContext) return;
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
        gain.gain.setValueAtTime(0.001, audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.08, audioContext.currentTime + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.22);
        oscillator.connect(gain).connect(audioContext.destination);
        oscillator.start();
        oscillator.stop(audioContext.currentTime + 0.23);
    }

    async function toggleAudio(button) {
        if (!audioContext) audioContext = new AudioContext();
        if (audioContext.state === "suspended") await audioContext.resume();
        audioEnabled = !audioEnabled;
        if (!ambientOscillator) {
            ambientOscillator = audioContext.createOscillator();
            ambientGain = audioContext.createGain();
            ambientOscillator.type = "sine";
            ambientOscillator.frequency.value = 82.4;
            ambientGain.gain.value = 0;
            ambientOscillator.connect(ambientGain).connect(audioContext.destination);
            ambientOscillator.start();
        }
        ambientGain.gain.setTargetAtTime(audioEnabled ? 0.012 : 0, audioContext.currentTime, 0.3);
        button.textBlock.text = audioEnabled ? "Audio: on" : "Audio: off";
        button.background = audioEnabled ? "#25654f" : "#173e55";
        button.accessibilityTag = audioEnabled ? "Turn audio off" : "Turn audio on";
        playCue(audioEnabled ? 740 : 440);
    }

    function addAudioButton(ui, panel) {
        const audioButton = makeButton(audioEnabled ? "Audio: on" : "Audio: off", "#173e55");
        audioButton.onPointerUpObservable.add(() => toggleAudio(audioButton));
        panel.addControl(audioButton);
        return audioButton;
    }

    function createMenuScene() {
        const scene = new BABYLON.Scene(engine);
        scene.clearColor = new BABYLON.Color4(0.02, 0.045, 0.09, 1);
        const camera = makeCamera(scene, "menu camera", BABYLON.Vector3.Zero(), 9);
        scene.activeCamera = camera;
        addLights(scene);

        const planet = BABYLON.MeshBuilder.CreateSphere(
            "Earth", { diameter: 3.4, segments: 48 }, scene
        );
        const planetMaterial = new BABYLON.StandardMaterial("Earth material", scene);
        const earthTexture = new BABYLON.Texture(
            "../babylon testing/assets/earth.jpeg", scene
        );
        earthTexture.uScale = -1;
        earthTexture.uOffset = 1;
        earthTexture.vScale = -1;
        earthTexture.vOffset = 1;
        planetMaterial.diffuseTexture = earthTexture;
        planetMaterial.specularColor = new BABYLON.Color3(0.2, 0.3, 0.42);
        planet.material = planetMaterial;

        const ring = BABYLON.MeshBuilder.CreateTorus(
            "orbit ring", { diameter: 5.2, thickness: 0.035, tessellation: 96 }, scene
        );
        ring.rotation.x = Math.PI / 2.5;
        const ringMaterial = new BABYLON.StandardMaterial("orbit material", scene);
        ringMaterial.emissiveColor = new BABYLON.Color3(0.16, 0.48, 0.68);
        ring.material = ringMaterial;

        const ui = BABYLON.GUI.AdvancedDynamicTexture.CreateFullscreenUI(
            "menu UI", true, scene
        );
        addTitle(ui, "MISSION CONTROL", "Mars sample recovery · Training sector 01");
        const panel = new BABYLON.GUI.StackPanel("menu buttons");
        panel.width = "260px";
        panel.height = "180px";
        panel.verticalAlignment = BABYLON.GUI.Control.VERTICAL_ALIGNMENT_BOTTOM;
        panel.bottom = "10%";
        panel.spacing = 12;
        ui.addControl(panel);

        const launchButton = makeButton("Launch mission", "#126078");
        launchButton.onPointerUpObservable.add(() => {
            playCue(880);
            switchScene(1);
        });
        panel.addControl(launchButton);
        addAudioButton(ui, panel);

        scene.onBeforeRenderObservable.add(() => {
            planet.rotation.y += engine.getDeltaTime() * 0.00012;
            ring.rotation.y -= engine.getDeltaTime() * 0.000035;
        });
        return scene;
    }

    function createMissionScene() {
        const scene = new BABYLON.Scene(engine);
        scene.clearColor = new BABYLON.Color4(0.025, 0.035, 0.065, 1);
        scene.collisionsEnabled = true;
        const camera = makeCamera(
            scene, "mission camera", new BABYLON.Vector3(0, 0.5, 0), 11
        );
        scene.activeCamera = camera;
        addLights(scene);

        const ground = BABYLON.MeshBuilder.CreateGround(
            "mission ground", { width: 42, height: 42 }, scene
        );
        ground.checkCollisions = true;
        const groundMaterial = new BABYLON.StandardMaterial("mission ground material", scene);
        groundMaterial.diffuseColor = new BABYLON.Color3(0.34, 0.18, 0.13);
        ground.material = groundMaterial;

        const player = BABYLON.MeshBuilder.CreateBox(
            "rover", { width: 1.2, height: 0.7, depth: 1.6 }, scene
        );
        player.position.y = 0.6;
        player.checkCollisions = true;
        player.ellipsoid = new BABYLON.Vector3(0.65, 0.5, 0.85);
        const playerMaterial = new BABYLON.StandardMaterial("rover material", scene);
        playerMaterial.diffuseColor = new BABYLON.Color3(0.8, 0.3, 0.12);
        player.material = playerMaterial;

        const cabin = BABYLON.MeshBuilder.CreateBox(
            "rover cabin", { width: 0.8, height: 0.45, depth: 0.7 }, scene
        );
        cabin.parent = player;
        cabin.position.y = 0.55;
        const cabinMaterial = new BABYLON.StandardMaterial("cabin material", scene);
        cabinMaterial.diffuseColor = new BABYLON.Color3(0.16, 0.55, 0.7);
        cabin.material = cabinMaterial;

        const wheelMaterial = new BABYLON.StandardMaterial("rover wheel material", scene);
        wheelMaterial.diffuseColor = new BABYLON.Color3(0.055, 0.065, 0.08);
        const wheels = [];
        for (const side of [-1, 1]) {
            for (const axle of [-1, 1]) {
                const wheel = BABYLON.MeshBuilder.CreateCylinder(
                    `rover wheel ${side} ${axle}`,
                    { diameter: 0.66, height: 0.28, tessellation: 20 }, scene
                );
                wheel.parent = player;
                wheel.rotation.z = Math.PI / 2;
                wheel.position.set(side * 0.76, -0.18, axle * 0.58);
                wheel.material = wheelMaterial;
                wheels.push(wheel);
            }
        }

        const obstacleMaterial = new BABYLON.StandardMaterial("rock material", scene);
        obstacleMaterial.diffuseColor = new BABYLON.Color3(0.22, 0.2, 0.19);
        [[-5, 2], [4, 4], [-4, -6], [7, -4]].forEach(([x, z], index) => {
            const rock = BABYLON.MeshBuilder.CreatePolyhedron(
                `mission rock ${index}`, { type: 1, size: 1.7 }, scene
            );
            rock.position.set(x, 0.75, z);
            rock.checkCollisions = true;
            rock.material = obstacleMaterial;
        });

        const sampleMaterial = new BABYLON.StandardMaterial("sample material", scene);
        sampleMaterial.emissiveColor = new BABYLON.Color3(0.1, 0.7, 1);
        const samples = [];
        [[-8, -3], [1, 8], [8, 1]].forEach(([x, z], index) => {
            const sample = BABYLON.MeshBuilder.CreatePolyhedron(
                `mission sample ${index + 1}`, { type: 1, size: 0.72 }, scene
            );
            sample.position.set(x, 0.72, z);
            sample.rotation.y = index * 0.65;
            sample.material = sampleMaterial;
            samples.push(sample);
        });

        const extractionPosition = new BABYLON.Vector3(0, 0, -16);
        const extractionMaterial = new BABYLON.StandardMaterial("extraction beacon material", scene);
        extractionMaterial.emissiveColor = new BABYLON.Color3(0.12, 0.85, 0.42);

        const extractionRing = BABYLON.MeshBuilder.CreateTorus(
            "extraction ring", { diameter: 4, thickness: 0.22, tessellation: 48 }, scene
        );
        extractionRing.rotation.x = Math.PI / 2;
        extractionRing.position.set(extractionPosition.x, 0.18, extractionPosition.z);
        extractionRing.material = extractionMaterial;

        const extractionPad = BABYLON.MeshBuilder.CreateCylinder(
            "extraction pad", { diameter: 3.2, height: 0.2, tessellation: 6 }, scene
        );
        extractionPad.position.set(extractionPosition.x, 0.08, extractionPosition.z);
        extractionPad.material = extractionMaterial;

        const extractionLight = new BABYLON.PointLight(
            "extraction light", new BABYLON.Vector3(0, 2.5, -16), scene
        );
        extractionLight.diffuse = new BABYLON.Color3(0.12, 0.95, 0.48);
        extractionLight.intensity = 0.8;
        extractionLight.range = 10;

        const trailMaterial = new BABYLON.StandardMaterial("extraction direction material", scene);
        trailMaterial.emissiveColor = new BABYLON.Color3(0.5, 1, 0.64);
        [-12, -8, -4].forEach((z, index) => {
            const shaft = BABYLON.MeshBuilder.CreateBox(
                "extraction arrow shaft " + index,
                { width: 0.14, height: 0.08, depth: 0.85 }, scene
            );
            shaft.position.set(0, 0.12, z + 0.05);
            shaft.material = trailMaterial;

            [-1, 1].forEach((side) => {
                const arm = BABYLON.MeshBuilder.CreateBox(
                    "extraction arrow head " + index + " " + side,
                    { width: 0.14, height: 0.08, depth: 0.46 }, scene
                );
                arm.position.set(side * 0.18, 0.12, z - 0.2);
                arm.rotation.y = side * Math.PI / 4;
                arm.material = trailMaterial;
            });
        });

        resetMission = () => {
            missionSamples = 0;
            samples.forEach((sample) => sample.setEnabled(true));
            if (missionStatus) missionStatus.text = "Samples recovered: 0 / 3 — then return to the green extraction zone.";
            player.position.set(0, 0.6, 0);
            player.rotation.set(0, 0, 0);
        };

        const ui = BABYLON.GUI.AdvancedDynamicTexture.CreateFullscreenUI(
            "mission UI", true, scene
        );
        const hud = new BABYLON.GUI.StackPanel("mission HUD");
        hud.width = "100%";
        hud.height = "150px";
        hud.verticalAlignment = BABYLON.GUI.Control.VERTICAL_ALIGNMENT_TOP;
        hud.top = "3%";
        ui.addControl(hud);
        missionStatus = new BABYLON.GUI.TextBlock("mission status", "Samples recovered: 0 / 3 — then return to the green extraction zone.");
        missionStatus.height = "64px";
        missionStatus.color = uiColor;
        missionStatus.fontSize = 23;
        missionStatus.textWrapping = true;
        hud.addControl(missionStatus);

        const buttons = new BABYLON.GUI.StackPanel("mission buttons");
        buttons.isVertical = false;
        buttons.height = "58px";
        buttons.horizontalAlignment = BABYLON.GUI.Control.HORIZONTAL_ALIGNMENT_RIGHT;
        buttons.verticalAlignment = BABYLON.GUI.Control.VERTICAL_ALIGNMENT_BOTTOM;
        buttons.left = "-3%";
        buttons.bottom = "5%";
        buttons.spacing = 10;
        ui.addControl(buttons);
        addAudioButton(ui, buttons);
        const menuButton = makeButton("Return to menu", "#33445a");
        menuButton.onPointerUpObservable.add(() => switchScene(0));
        buttons.addControl(menuButton);

        const keys = new Set();
        const directions = {
            KeyW: "forward", ArrowUp: "forward",
            KeyS: "back", ArrowDown: "back",
            KeyA: "left", ArrowLeft: "left",
            KeyD: "right", ArrowRight: "right"
        };
        const onDown = (event) => {
            if (directions[event.code]) {
                event.preventDefault();
                keys.add(directions[event.code]);
            }
        };
        const onUp = (event) => {
            if (directions[event.code]) keys.delete(directions[event.code]);
        };
        window.addEventListener("keydown", onDown);
        window.addEventListener("keyup", onUp);
        scene.onDisposeObservable.add(() => {
            window.removeEventListener("keydown", onDown);
            window.removeEventListener("keyup", onUp);
        });

        scene.onBeforeRenderObservable.add(() => {
            const delta = Math.min(engine.getDeltaTime() / 1000, 0.05);
            const forward = (keys.has("forward") ? 1 : 0) - (keys.has("back") ? 1 : 0);
            const turn = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
            player.rotation.y += turn * delta * 1.7;
            if (forward !== 0) {
                const vector = new BABYLON.Vector3(
                    Math.sin(player.rotation.y) * forward,
                    0,
                    Math.cos(player.rotation.y) * forward
                );
                player.moveWithCollisions(vector.scale(delta * 5.5));
                wheels.forEach((wheel) => { wheel.rotation.x += delta * forward * 5; });
            }
            camera.setTarget(player.position.add(new BABYLON.Vector3(0, 0.3, 0)));
            const roverIsDriving = forward !== 0;
            samples.forEach((sample) => {
                if (!sample || !sample.isEnabled() || !roverIsDriving) return;
                const distanceX = player.position.x - sample.position.x;
                const distanceZ = player.position.z - sample.position.z;
                const closeEnough = Math.hypot(distanceX, distanceZ) < 1.2;
                if (closeEnough) {
                    sample.setEnabled(false);
                    missionSamples++;
                    playCue(520 + missionSamples * 120);
                    missionStatus.text = missionSamples === 3
                        ? "All samples recovered — return to the green extraction zone."
                        : "Samples recovered: " + missionSamples + " / 3";
                }
            });

            if (missionSamples === 3) {
                const distanceToExtraction = BABYLON.Vector2.Distance(
                    new BABYLON.Vector2(player.position.x, player.position.z),
                    new BABYLON.Vector2(extractionPosition.x, extractionPosition.z)
                );
                if (distanceToExtraction < 2.4) {
                    playCue(880);
                    switchScene(2);
                }
            }

            const pulse = 0.72 + Math.sin(performance.now() * 0.004) * 0.25;
            extractionRing.rotation.y += delta * 0.3;
            extractionMaterial.emissiveColor.r = 0.12 * pulse;
            extractionMaterial.emissiveColor.g = 0.85 * pulse;
            extractionMaterial.emissiveColor.b = 0.42 * pulse;
            extractionLight.intensity = pulse;
        });
        return scene;
    }

    function createVictoryScene() {
        const scene = new BABYLON.Scene(engine);
        scene.clearColor = new BABYLON.Color4(0.025, 0.07, 0.075, 1);
        scene.activeCamera = makeCamera(scene, "victory camera", BABYLON.Vector3.Zero(), 10);
        addLights(scene);
        const beacon = BABYLON.MeshBuilder.CreateSphere(
            "recovered sample", { diameter: 2, segments: 32 }, scene
        );
        const material = new BABYLON.StandardMaterial("sample reward material", scene);
        material.emissiveColor = new BABYLON.Color3(0.1, 0.8, 1);
        beacon.material = material;

        const ui = BABYLON.GUI.AdvancedDynamicTexture.CreateFullscreenUI(
            "victory UI", true, scene
        );
        addTitle(ui, "MISSION COMPLETE", "The rover reached extraction and delivered all three recovered samples.");
        const panel = new BABYLON.GUI.StackPanel("victory buttons");
        panel.width = "260px";
        panel.height = "120px";
        panel.verticalAlignment = BABYLON.GUI.Control.VERTICAL_ALIGNMENT_BOTTOM;
        panel.bottom = "12%";
        ui.addControl(panel);
        const returnButton = makeButton("Return to menu", "#126078");
        returnButton.onPointerUpObservable.add(() => switchScene(0));
        panel.addControl(returnButton);
        return scene;
    }

    function switchScene(sceneIndex) {
        if (activeScene && activeScene.activeCamera) {
            activeScene.activeCamera.detachControl();
        }
        activeScene = scenes[sceneIndex];
        if (activeScene && activeScene.activeCamera) {
            activeScene.activeCamera.attachControl(canvas, true);
        }
        if (sceneIndex === 1) resetMission();
    }

    scenes.push(createMenuScene());
    scenes.push(createMissionScene());
    scenes.push(createVictoryScene());
    switchScene(0);

    engine.runRenderLoop(() => {
        if (activeScene) activeScene.render();
    });
    window.addEventListener("resize", () => engine.resize());
})();








