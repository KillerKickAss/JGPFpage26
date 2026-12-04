(() => {
    const canvas = document.getElementById("renderCanvas");
    const sampleCount = document.getElementById("sampleCount");
    const gameMessage = document.getElementById("gameMessage");
    const startButton = document.getElementById("startMission");
    const menuPanel = document.getElementById("missionMenu");
    const audioToggle = document.getElementById("audioToggle");
    if (!canvas || typeof BABYLON === "undefined") return;

    const engine = new BABYLON.Engine(canvas, true);
    const scene = new BABYLON.Scene(engine);
    scene.clearColor = new BABYLON.Color4(0.025, 0.04, 0.075, 1);
    scene.collisionsEnabled = true;

    const camera = new BABYLON.ArcRotateCamera(
        "follow camera", -Math.PI / 2.2, 1.05, 12,
        new BABYLON.Vector3(0, 0.5, 0), scene
    );
    camera.keysUp = [];
    camera.keysDown = [];
    camera.keysLeft = [];
    camera.keysRight = [];
    camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput");
    camera.attachControl(canvas, true);
    camera.lowerRadiusLimit = 8;
    camera.upperRadiusLimit = 17;
    camera.lowerBetaLimit = 0.65;
    camera.upperBetaLimit = 1.35;
    camera.wheelDeltaPercentage = 0.01;

    const skyLight = new BABYLON.HemisphericLight(
        "sky light", new BABYLON.Vector3(0, 1, 0), scene
    );
    skyLight.intensity = 0.72;
    const sunLight = new BABYLON.DirectionalLight(
        "sun light", new BABYLON.Vector3(-0.5, -1, 0.4), scene
    );
    sunLight.position = new BABYLON.Vector3(8, 14, -6);
    sunLight.intensity = 1.2;

    const ground = BABYLON.MeshBuilder.CreateGround(
        "training ground", { width: 50, height: 50 }, scene
    );
    ground.checkCollisions = true;
    const groundMaterial = new BABYLON.StandardMaterial("ground material", scene);
    groundMaterial.diffuseColor = new BABYLON.Color3(0.32, 0.19, 0.15);
    groundMaterial.specularColor = BABYLON.Color3.Black();
    ground.material = groundMaterial;

    const rover = BABYLON.MeshBuilder.CreateBox(
        "rover body", { width: 1.4, height: 0.65, depth: 1.9 }, scene
    );
    rover.position.y = 0.72;
    rover.checkCollisions = true;
    rover.ellipsoid = new BABYLON.Vector3(0.72, 0.5, 0.92);
    rover.ellipsoidOffset = new BABYLON.Vector3(0, 0.02, 0);

    const bodyMaterial = new BABYLON.StandardMaterial("rover paint", scene);
    bodyMaterial.diffuseColor = new BABYLON.Color3(0.8, 0.28, 0.12);
    rover.material = bodyMaterial;

    const cabin = BABYLON.MeshBuilder.CreateBox(
        "rover cabin", { width: 0.92, height: 0.58, depth: 0.78 }, scene
    );
    cabin.parent = rover;
    cabin.position.set(0, 0.53, -0.08);
    const cabinMaterial = new BABYLON.StandardMaterial("cabin glass", scene);
    cabinMaterial.diffuseColor = new BABYLON.Color3(0.15, 0.58, 0.72);
    cabinMaterial.emissiveColor = new BABYLON.Color3(0.02, 0.12, 0.17);
    cabin.material = cabinMaterial;

    const wheelMaterial = new BABYLON.StandardMaterial("wheel rubber", scene);
    wheelMaterial.diffuseColor = new BABYLON.Color3(0.055, 0.065, 0.08);
    const wheels = [];
    for (const side of [-1, 1]) {
        for (const axle of [-1, 1]) {
            const wheel = BABYLON.MeshBuilder.CreateCylinder(
                `wheel ${side} ${axle}`, { diameter: 0.66, height: 0.28, tessellation: 20 }, scene
            );
            wheel.parent = rover;
            wheel.rotation.z = Math.PI / 2;
            wheel.position.set(side * 0.76, -0.18, axle * 0.58);
            wheel.material = wheelMaterial;
            wheels.push(wheel);
        }
    }

    const barrierMaterial = new BABYLON.StandardMaterial("barrier material", scene);
    barrierMaterial.diffuseColor = new BABYLON.Color3(0.35, 0.43, 0.5);
    const barriers = [
        [-5, 2], [5, 3], [-2, 7], [7, -5], [-8, -6], [1, -9], [10, 9]
    ];
    barriers.forEach(([x, z], index) => {
        const barrier = BABYLON.MeshBuilder.CreateBox(
            `barrier ${index + 1}`, { width: 2, height: 1.6, depth: 2 }, scene
        );
        barrier.position.set(x, 0.8, z);
        barrier.checkCollisions = true;
        barrier.material = barrierMaterial;
    });

    const samples = [];
    const sampleMaterial = new BABYLON.StandardMaterial("sample glow", scene);
    sampleMaterial.diffuseColor = new BABYLON.Color3(0.2, 0.9, 1);
    sampleMaterial.emissiveColor = new BABYLON.Color3(0.08, 0.65, 0.9);
    [[-8, 2], [-3, -5], [4, 8], [9, 1], [2, -12]].forEach(([x, z], index) => {
        const sample = BABYLON.MeshBuilder.CreateSphere(
            `sample ${index + 1}`, { diameter: 0.7, segments: 16 }, scene
        );
        sample.position.set(x, 0.75, z);
        sample.material = sampleMaterial;
        samples.push(sample);
    });

    const keys = new Set();
    const keyMap = {
        KeyW: "forward", ArrowUp: "forward",
        KeyS: "back", ArrowDown: "back",
        KeyA: "left", ArrowLeft: "left",
        KeyD: "right", ArrowRight: "right"
    };
    window.addEventListener("keydown", (event) => {
        if (keyMap[event.code]) {
            event.preventDefault();
            keys.add(keyMap[event.code]);
        }
    });
    window.addEventListener("keyup", (event) => {
        if (keyMap[event.code]) keys.delete(keyMap[event.code]);
    });
    window.addEventListener("blur", () => keys.clear());

    document.querySelectorAll("[data-key]").forEach((button) => {
        const direction = keyMap[button.dataset.key];
        const release = () => keys.delete(direction);
        button.addEventListener("pointerdown", (event) => {
            event.preventDefault();
            button.setPointerCapture(event.pointerId);
            keys.add(direction);
        });
        button.addEventListener("pointerup", release);
        button.addEventListener("pointercancel", release);
        button.addEventListener("lostpointercapture", release);
    });

    let audioContext = null;
    let audioEnabled = false;
    let ambientOscillator = null;
    let ambientGain = null;
    let missionStarted = false;

    async function toggleAudio() {
        try {
            if (!audioContext) audioContext = new AudioContext();
            if (audioContext.state === "suspended") await audioContext.resume();
            if (!ambientOscillator) {
                ambientOscillator = audioContext.createOscillator();
                ambientGain = audioContext.createGain();
                ambientOscillator.type = "sine";
                ambientOscillator.frequency.value = 92;
                ambientGain.gain.value = 0;
                ambientOscillator.connect(ambientGain).connect(audioContext.destination);
                ambientOscillator.start();
            }
            audioEnabled = !audioEnabled;
            ambientGain.gain.setTargetAtTime(audioEnabled ? 0.012 : 0, audioContext.currentTime, 0.3);
            audioToggle.textContent = audioEnabled ? "Audio: on" : "Audio: off";
            audioToggle.setAttribute("aria-pressed", String(audioEnabled));
            gameMessage.textContent = audioEnabled ? "Ambient audio is on." : "Ambient audio is off.";
        } catch (error) {
            console.error("Audio could not be enabled:", error);
            gameMessage.textContent = "Audio could not be started in this browser.";
        }
    }

    function playCue(frequency = 600) {
        if (!audioEnabled || !audioContext) return;
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = "triangle";
        oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
        gain.gain.setValueAtTime(0.001, audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.06, audioContext.currentTime + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.2);
        oscillator.connect(gain).connect(audioContext.destination);
        oscillator.start();
        oscillator.stop(audioContext.currentTime + 0.21);
    }

    startButton.addEventListener("click", () => {
        missionStarted = true;
        menuPanel.hidden = true;
        gameMessage.textContent = "Drive with WASD or the arrow keys. Avoid rocks and collect samples.";
    });
    audioToggle.addEventListener("click", toggleAudio);

    let collected = 0;
    let elapsed = 0;
    scene.onBeforeRenderObservable.add(() => {
        if (!missionStarted) return;
                const delta = Math.min(engine.getDeltaTime() / 1000, 0.05);
        const forward = (keys.has("forward") ? 1 : 0) - (keys.has("back") ? 1 : 0);
        const turn = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
        const moving = forward !== 0 || turn !== 0;

        rover.rotation.y += turn * delta * 1.8;
        if (forward !== 0) {
            const direction = new BABYLON.Vector3(
                Math.sin(rover.rotation.y) * forward,
                0,
                Math.cos(rover.rotation.y) * forward
            );
            rover.moveWithCollisions(direction.scale(delta * 6));
        }

        if (moving) {
            elapsed += delta;
            rover.position.y = 0.72 + Math.sin(elapsed * 12) * 0.025;
            wheels.forEach((wheel) => { wheel.rotation.x += delta * forward * 5; });
        } else {
            rover.position.y = 0.72;
        }

        camera.setTarget(rover.position.add(new BABYLON.Vector3(0, 0.35, 0)));
        samples.forEach((sample, index) => {
            if (sample && sample.isEnabled() && rover.intersectsMesh(sample, false)) {
                sample.dispose();
                samples[index] = null;
                collected++;
                playCue(520 + collected * 100);
                sampleCount.textContent = `Samples: ${collected} / 5`;
                gameMessage.textContent = collected === 5
                    ? "Course complete! All samples recovered."
                    : "Sample recovered. Keep exploring.";
            }
        });
    });

    engine.runRenderLoop(() => scene.render());
    window.addEventListener("resize", () => engine.resize());
})();


