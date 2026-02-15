const videoElement = document.getElementById('webcam');
const canvasElement = document.getElementById('output_canvas');
const canvasCtx = canvasElement.getContext('2d');
const statusText = document.getElementById('status');
const hungerFill = document.getElementById('hunger-fill');

let currentPet = null;
let petState = 'idle'; // idle, sitting, happy, sleeping
let hunger = 100;
let foodPos = null;
let isPinching = false;

const pets = {
    dog: { idle: '🐶', sit: '🐕', sleep: '💤', happy: '🦴' },
    cat: { idle: '🐱', sit: '🐈', sleep: '🛌', happy: '🐟' }
};

// 1. Detect Brightness (For Sleep Mode)
function getBrightness(ctx) {
    const data = ctx.getImageData(0, 0, canvasElement.width, canvasElement.height).data;
    let avg = 0;
    for (let i = 0; i < data.length; i += 40) {
        avg += (data[i] + data[i+1] + data[i+2]) / 3;
    }
    return avg / (data.length / 40);
}

// 2. Count Extended Fingers
function countFingers(hand) {
    const tips = [8, 12, 16, 20];
    const pips = [6, 10, 14, 18];
    return tips.filter((tip, i) => hand[tip].y < hand[pips[i]].y).length;
}

function onResults(results) {
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    
    // Mirror webcam for natural feel
    canvasCtx.translate(canvasElement.width, 0);
    canvasCtx.scale(-1, 1);
    
    // Check Ambient Light
    const brightness = getBrightness(canvasCtx);
    if (brightness < 40 && currentPet) {
        petState = 'sleeping';
        canvasCtx.globalAlpha = 0.2;
    } else {
        if (petState === 'sleeping') petState = 'idle';
        canvasCtx.globalAlpha = 0.4;
    }
    
    canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);
    canvasCtx.globalAlpha = 1.0;

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0 && petState !== 'sleeping') {
        const hand = results.multiHandLandmarks[0];
        const fingers = countFingers(hand);
        
        // PET SELECTION
        if (!currentPet) {
            if (fingers === 1) { currentPet = 'dog'; statusText.innerText = "DOG SELECTED"; }
            if (fingers === 2) { currentPet = 'cat'; statusText.innerText = "CAT SELECTED"; }
        } else {
            // FEEDING (Pinch Detection)
            const dist = Math.sqrt(Math.pow(hand[4].x - hand[8].x, 2) + Math.pow(hand[4].y - hand[8].y, 2));
            if (dist < 0.05) {
                isPinching = true;
                foodPos = { x: hand[8].x * canvasElement.width, y: hand[8].y * canvasElement.height };
            } else {
                if (isPinching && foodPos) {
                    // Check if dropped near center
                    if (Math.abs(foodPos.x - canvasElement.width/2) < 150) {
                        hunger = Math.min(100, hunger + 20);
                        petState = 'happy';
                        setTimeout(() => petState = 'idle', 1200);
                    }
                }
                isPinching = false; foodPos = null;
            }

            // COMMANDS
            if (fingers === 0 && petState !== 'happy') petState = 'sitting';
            else if (petState !== 'happy') petState = 'idle';
        }
    }

    if (currentPet) drawPet();
    canvasCtx.restore();

    // Deplete Hunger
    if (currentPet && petState !== 'sleeping') {
        hunger = Math.max(0, hunger - 0.05);
        hungerFill.style.width = hunger + "%";
    }
}

function drawPet() {
    canvasCtx.save();
    canvasCtx.translate(canvasElement.width, 0);
    canvasCtx.scale(-1, 1);
    
    let emoji = pets[currentPet][petState] || pets[currentPet].idle;
    canvasCtx.font = "150px serif";
    canvasCtx.textAlign = "center";
    canvasCtx.fillText(emoji, canvasElement.width / 2, 400);

    if (foodPos) {
        canvasCtx.font = "60px serif";
        canvasCtx.fillText("🥩", canvasElement.width - foodPos.x, foodPos.y);
    }
    
    if (petState === 'happy') {
        canvasCtx.font = "50px serif";
        canvasCtx.fillText("❤️", canvasElement.width/2 + 80, 300);
    }
    canvasCtx.restore();
}

const hands = new Hands({ locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}` });
hands.setOptions({ maxNumHands: 1, minDetectionConfidence: 0.7 });
hands.onResults(onResults);

function initGame() {
    document.getElementById('start-screen').style.display = 'none';
    const camera = new Camera(videoElement, {
        onFrame: async () => {
            canvasElement.width = videoElement.videoWidth;
            canvasElement.height = videoElement.videoHeight;
            await hands.send({ image: videoElement });
        }
    });
    camera.start();
}