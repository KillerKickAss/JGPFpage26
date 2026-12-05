(() => {
    const numberList = document.getElementById("numberList");
    const showNumbersButton = document.getElementById("showNumbers");
    const showNumbers = () => {
        const items = document.createDocumentFragment();
        for (let number = 1; number <= 20; number++) {
            const item = document.createElement("li");
            item.textContent = String(number);
            items.append(item);
        }
        numberList.replaceChildren(items);
    };
    showNumbersButton.addEventListener("click", showNumbers);
    showNumbers();

    document.getElementById("sumNumbers").addEventListener("click", () => {
        let total = 0;
        for (let number = 1; number <= 15; number++) total += number;
        document.getElementById("sumOutput").textContent = `The sum is ${total}.`;
    });

    const canvas = document.getElementById("webglCanvas");
    const status = document.getElementById("webglStatus");
    const gl = canvas.getContext("webgl");
    if (!gl) {
        status.textContent = "WebGL is not available in this browser.";
        return;
    }

    const vertexSource = `
        attribute vec2 position;
        attribute vec3 color;
        varying vec3 vertexColor;
        void main() {
            gl_Position = vec4(position, 0.0, 1.0);
            vertexColor = color;
        }
    `;
    const fragmentSource = `
        precision mediump float;
        varying vec3 vertexColor;
        void main() {
            gl_FragColor = vec4(vertexColor, 1.0);
        }
    `;

    function compileShader(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            const message = gl.getShaderInfoLog(shader);
            gl.deleteShader(shader);
            throw new Error(message);
        }
        return shader;
    }

    try {
        const vertexShader = compileShader(gl.VERTEX_SHADER, vertexSource);
        const fragmentShader = compileShader(gl.FRAGMENT_SHADER, fragmentSource);
        const program = gl.createProgram();
        gl.attachShader(program, vertexShader);
        gl.attachShader(program, fragmentShader);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            throw new Error(gl.getProgramInfoLog(program));
        }
        gl.useProgram(program);

        const vertices = new Float32Array([
            -0.75, -0.6, 0.25, 0.75, 0.95,
             0.75, -0.6, 0.95, 0.55, 0.25,
             0.0,   0.75, 0.25, 0.75, 0.95
        ]);
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

        const position = gl.getAttribLocation(program, "position");
        gl.enableVertexAttribArray(position);
        gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 20, 0);
        const color = gl.getAttribLocation(program, "color");
        gl.enableVertexAttribArray(color);
        gl.vertexAttribPointer(color, 3, gl.FLOAT, false, 20, 8);

        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0.035, 0.075, 0.12, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        status.textContent = "WebGL drew the triangle successfully.";
    } catch (error) {
        status.textContent = `WebGL setup failed: ${error.message}`;
    }
})();


