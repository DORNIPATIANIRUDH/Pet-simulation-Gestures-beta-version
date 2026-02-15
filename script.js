const videoElement = document.getElementById('webcam');
const canvasElement = document.getElementById('output_canvas');
const canvasCtx = canvasElement.getContext('2d');
const statusText = document.getElementById('status');
const hungerFill = document.getElementById('hunger-fill');

let currentPet = null;
let petState = 'idle'; 
let hunger = 100;
let foodPos = null;
let isPinching = false;

const pets = {
    dog: { idle: '🐶', sit: '🐕', happy: '🦴' },
    cat: { idle: '🐱', sit: '🐈', happy: '🐟' }
};

// INITIALIZE HANDS ENGINE
const hands = new Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
});

hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
});

function onResults(results) {
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    
    // Mirror the video feed
    canvasCtx.translate(canvasElement.width, 0);
    canvasCtx.scale(-1, 1);
    
    // Draw blurred webcam background
    canvasCtx.globalAlpha = 0.4;
    canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);
    canvasCtx.globalAlpha = 1.0;

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const hand = results.multiHandLandmarks[0];
        
        // Finger Counting Logic
        const tips = [8, 12, 16, 20];
        const pips = [6, 10, 14, 18];
        let fingers = tips.filter((tip, i) => hand[tip].y < hand[pips[i]].y).length;

        if (!currentPet) {
            statusText.innerText = "Hold 1 Finger (Dog) | 2 Fingers (Cat)";
            if (fingers === 1) currentPet = 'dog';
            if (fingers === 2) currentPet = 'cat';
        } else {
            statusText.innerText = `Interacting with your ${currentPet}!`;
            
            // Pinch to Feed
            const dist = Math.sqrt(Math.pow(hand[4].x - hand[8].x, 2) + Math.pow(hand[4].y - hand[8].y, 2));
            if (dist < 0.05) {
                isPinching = true;
                foodPos = { x: hand[8].x * canvasElement.width, y: hand[8].y * canvasElement.height };
            } else {
                if (isPinching && foodPos) {
                    if (Math.abs(foodPos.x - canvasElement.width/2) < 100) {
                        hunger = Math.min(100, hunger + 25);
                        petState = 'happy';
                        setTimeout(() => petState = 'idle', 1000);
                    }
                }
                isPinching = false; foodPos = null;
            }
            
            if (fingers === 0) petState = 'sit';
            else if (petState !== 'happy') petState = 'idle';
        }
    }

    if (currentPet) {
        canvasCtx.save();
        canvasCtx.translate(canvasElement.width, 0);
        canvasCtx.scale(-1, 1);
        canvasCtx.font = "160px serif";
        canvasCtx.textAlign = "center";
        
        let emoji = pets[currentPet][petState] || pets[currentPet].idle;
        canvasCtx.fillText(emoji, canvasElement.width/2, 400);
        
        if (foodPos) {
            canvasCtx.font = "60px serif";
            canvasCtx.fillText("🥩", canvasElement.width - foodPos.x, foodPos.y);
        }
        canvasCtx.restore();
    }
    canvasCtx.restore();
    
    if (currentPet) {
        hunger = Math.max(0, hunger - 0.05);
        hungerFill.style.width = hunger + "%";
    }
}

hands.onResults(onResults);

// YOUR REQUESTED INIT FUNCTION
function initGame() {
    // Check if Camera library is actually loaded
    if (typeof Camera === 'undefined') {
        alert("AI libraries are still loading. Please wait 2 seconds and try again!");
        return;
    }

    document.getElementById('start-screen').style.display = 'none';
    statusText.innerText = "Initializing AI...";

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
}
