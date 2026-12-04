const BLOCK_SIZE = 20;
const ROWS = 40;
const COLS = 40;
const STEP_MS = 115;

const board = document.getElementById("board");
const context = board.getContext("2d");
const scoreOutput = document.getElementById("score");
const messageOutput = document.getElementById("gameMessage");
let headX;
let headY;
let snakeBody;
let velocityX;
let velocityY;
let fruitX;
let fruitY;
let score;
let gameOver;
let gameStarted;
let gameTimer;

function resetGame() {
    if (gameTimer) window.clearInterval(gameTimer);
    headX = Math.floor(COLS / 2) * BLOCK_SIZE;
    headY = Math.floor(ROWS / 2) * BLOCK_SIZE;
    snakeBody = [
        [headX - BLOCK_SIZE * 2, headY],
        [headX - BLOCK_SIZE, headY]
    ];
    velocityX = 0;
    velocityY = 0;
    score = 0;
    gameOver = false;
    gameStarted = false;
    scoreOutput.textContent = "0";
    messageOutput.textContent = "Choose a direction to start.";
    spawnFruit();
    draw();
    gameTimer = window.setInterval(update, STEP_MS);
}

function spawnFruit() {
    const freeCells = [];
    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
            const x = col * BLOCK_SIZE;
            const y = row * BLOCK_SIZE;
            const isHead = x === headX && y === headY;
            const isBody = snakeBody.some(([bodyX, bodyY]) => bodyX === x && bodyY === y);
            if (!isHead && !isBody) freeCells.push([x, y]);
        }
    }
    if (freeCells.length === 0) {
        finishGame("You filled the whole board. You win!");
        return;
    }
    [fruitX, fruitY] = freeCells[Math.floor(Math.random() * freeCells.length)];
}

function update() {
    if (gameOver || !gameStarted) return;

    const nextX = headX + velocityX * BLOCK_SIZE;
    const nextY = headY + velocityY * BLOCK_SIZE;
    const eatsFruit = nextX === fruitX && nextY === fruitY;
    const bodyToCheck = eatsFruit ? snakeBody : snakeBody.slice(1);
    const hitsBody = bodyToCheck.some(([x, y]) => x === nextX && y === nextY);
    const hitsWall = nextX < 0 || nextX >= board.width || nextY < 0 || nextY >= board.height;

    if (hitsWall || hitsBody) {
        finishGame("Game over. Press restart to try again.");
        return;
    }

    snakeBody.push([headX, headY]);
    if (!eatsFruit) snakeBody.shift();
    headX = nextX;
    headY = nextY;

    if (eatsFruit) {
        score++;
        scoreOutput.textContent = String(score);
        messageOutput.textContent = "Nice! Keep collecting fruit.";
        spawnFruit();
    }
    draw();
}

function finishGame(message) {
    gameOver = true;
    messageOutput.textContent = message;
    draw();
}

function drawCell(x, y, color, inset = 2) {
    context.fillStyle = color;
    context.fillRect(
        x + inset,
        y + inset,
        BLOCK_SIZE - inset * 2,
        BLOCK_SIZE - inset * 2
    );
}

function draw() {
    context.fillStyle = "#091521";
    context.fillRect(0, 0, board.width, board.height);

    context.strokeStyle = "rgba(126, 171, 201, 0.08)";
    context.lineWidth = 1;
    for (let x = 0; x <= board.width; x += BLOCK_SIZE) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, board.height);
        context.stroke();
    }
    for (let y = 0; y <= board.height; y += BLOCK_SIZE) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(board.width, y);
        context.stroke();
    }

    drawCell(fruitX, fruitY, "#ff6b68", 3);
    snakeBody.forEach(([x, y]) => drawCell(x, y, "#41c9a6", 2));
    drawCell(headX, headY, "#a9f078", 2);

    if (gameOver) {
        context.fillStyle = "rgba(3, 9, 16, 0.74)";
        context.fillRect(0, 0, board.width, board.height);
        context.fillStyle = "#ffffff";
        context.textAlign = "center";
        context.font = "bold 40px Segoe UI, Arial, sans-serif";
        context.fillText(score === ROWS * COLS - 3 ? "You win!" : "Game over", board.width / 2, board.height / 2);
    }
}

function handleKey(event) {
    const directions = {
        ArrowUp: [0, -1], KeyW: [0, -1],
        ArrowDown: [0, 1], KeyS: [0, 1],
        ArrowLeft: [-1, 0], KeyA: [-1, 0],
        ArrowRight: [1, 0], KeyD: [1, 0]
    };
    const direction = directions[event.code];
    if (!direction) return;
    event.preventDefault();
    const [nextX, nextY] = direction;
    if (nextX === -velocityX && nextY === -velocityY) return;
    velocityX = nextX;
    velocityY = nextY;
    gameStarted = true;
    messageOutput.textContent = "Collect the fruit and avoid the walls and your tail.";
}

window.addEventListener("keydown", handleKey);
document.getElementById("restartGame").addEventListener("click", resetGame);
resetGame();
