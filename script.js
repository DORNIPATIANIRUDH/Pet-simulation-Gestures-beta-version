const videoElement = document.getElementById('webcam');
const canvasElement = document.getElementById('output_canvas');
const canvasCtx = canvasElement.getContext('2d');
const statusText = document.getElementById('status');
const hungerFill = document.getElementById('hunger-fill');
const startBtn = document.getElementById('start-btn');

let currentPet = null;
let petState = 'idle'; 
let hunger = 100;
let foodPos = null;
let isPinching = false;

const pets = {
    dog: { idle: '🐶', sit: '🐕', sleep: '💤', happy: '🦴' },
    cat: { idle: '🐱', sit: '🐈', sleep: '🛌', happy: '🐟' }
};

// Fixed Hands Initialization to prevent WASM Abort Error
const hands = new Hands({
    locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1646424915/${file}`;
    }
});

hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.7,
    minTrackingConfidence: 0.7
});

function getBrightness(ctx) {
    const data = ctx.getImageData(0, 0, canvasElement.width, canvasElement.height).data;
    let avg = 0;
    for (let i = 0; i < data.length; i += 100) { // Fast sampling
        avg += (data[i] + data[i+1] + data[i+2]) / 3;
    }
    return avg / (data.length / 100);
}

function countFingers(landmarks) {
    const tips = [8, 12, 16, 20];
    const pips = [6, 10, 14, 18];
    let count = 0;
    // Thumb check
    if (landmarks[4].x < landmarks[3].x) count++; 
    // Other fingers
    for (let i = 0; i < 4; i++) {
        if (landmarks[tips[i]].y < landmarks[pips[i]].y) count++;
    }
    return count;
}

function onResults(results) {
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    
    // Mirror the view
    canvasCtx.translate(canvasElement.width, 0);
    canvasCtx.scale(-1, 1);
    
    // Sleep logic based on light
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

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const hand = results.multiHandLandmarks[0];
        const fingers = countFingers(hand);
        
        if (!currentPet) {
            statusText.innerText = "Hold 1 Finger (Dog) | 2 Fingers (Cat)";
            if (fingers === 1) currentPet = 'dog';
            if (fingers === 2) currentPet = 'cat';
        } else {
            statusText.innerText = `Your ${currentPet.toUpperCase()} is active!`;
            
            // Pinch to Feed
            const dist = Math.sqrt(Math.pow(hand[4].x - hand[8].x, 2) + Math.pow(hand[4].y - hand[8].y, 2));
            if (dist < 0.05) {
                isPinching = true;
                foodPos = { x: hand[8].x * canvasElement.width, y: hand[8].y * canvasElement.height };
            } else {
                if (isPinching && foodPos) {
                    if (Math.abs(foodPos.x - canvasElement.width/2) < 150) {
                        hunger = Math.min(100, hunger + 20);
                        petState = 'happy';
                        setTimeout(() => petState = 'idle', 1200);
                    }
                }
                isPinching = false; foodPos = null;
            }

            // Commands
            if (fingers === 0 && petState !== 'happy') petState = 'sitting';
            else if (petState !== 'happy' && petState !== 'sleeping') petState = 'idle';
        }
    }

    if (currentPet) drawPet();
    canvasCtx.restore();

    // Hunger drain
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
    canvasCtx.font = "160px serif";
    canvasCtx.textAlign = "center";
    canvasCtx.fillText(emoji, canvasElement.width / 2, 450);

    if (foodPos) {
        canvasCtx.font = "60px serif";
        canvasCtx.fillText("🥩", canvasElement.width - foodPos.x, foodPos.y);
    }
    canvasCtx.restore();
}

hands.onResults(onResults);

startBtn.addEventListener('click', () => {
    document.getElementById('start-screen').style.display = 'none';
    const camera = new Camera(videoElement, {
        onFrame: async () => {
            canvasElement.width = videoElement.videoWidth;
            canvasElement.height = videoElement.videoHeight;
            await hands.send({ image: videoElement });
        },
        width: 1280,
        height: 720
    });
    camera.start();
});
