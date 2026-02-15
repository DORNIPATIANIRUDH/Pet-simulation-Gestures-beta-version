let currentPet = null;
let petState = 'idle'; 
let hunger = 100;
let foodPos = null;
let isPinching = false;

const pets = {
    dog: { idle: '🐶', sit: '🐕', happy: '🦴' },
    cat: { idle: '🐱', sit: '🐈', happy: '🐟' }
};

// Initialize the AI engine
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
    const canvasElement = document.getElementById('output_canvas');
    const canvasCtx = canvasElement.getContext('2d');
    
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    
    // Mirror the video feed
    canvasCtx.translate(canvasElement.width, 0);
    canvasCtx.scale(-1, 1);
    
    // Semi-transparent camera background
    canvasCtx.globalAlpha = 0.4;
    canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);
    canvasCtx.globalAlpha = 1.0;

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const hand = results.multiHandLandmarks[0];
        
        // Logic to count fingers
        const tips = [8, 12, 16, 20];
        const pips = [6, 10, 14, 18];
        let fingers = tips.filter((tip, i) => hand[tip].y < hand[pips[i]].y).length;

        // Choose pet if one isn't selected
        if (!currentPet) {
            if (fingers === 1) currentPet = 'dog';
            if (fingers === 2) currentPet = 'cat';
        } else {
            // Check for Pinch Gesture
            const dist = Math.sqrt(Math.pow(hand[4].x - hand[8].x, 2) + Math.pow(hand[4].y - hand[8].y, 2));
            if (dist < 0.05) {
                isPinching = true;
                foodPos = { x: hand[8].x * canvasElement.width, y: hand[8].y * canvasElement.height };
            } else {
                // Drop food near pet to feed
                if (isPinching && foodPos) {
                    if (Math.abs(foodPos.x - canvasElement.width/2) < 120) {
                        hunger = Math.min(100, hunger + 25);
                        petState = 'happy';
                        setTimeout(() => petState = 'idle', 1000);
                    }
                }
                isPinching = false; foodPos = null;
            }
            
            // Interaction States
            if (fingers === 0) petState = 'sit';
            else if (petState !== 'happy') petState = 'idle';
        }
    }

    // Draw the Pet and Meat emojis
    if (currentPet) {
        canvasCtx.save();
        canvasCtx.translate(canvasElement.width, 0);
        canvasCtx.scale(-1, 1);
        canvasCtx.font = "160px serif";
        canvasCtx.textAlign = "center";
        
        let emoji = pets[currentPet][petState] || pets[currentPet].idle;
        canvasCtx.fillText(emoji, canvasElement.width/2, 450);
        
        if (foodPos) {
            canvasCtx.font = "60px serif";
            canvasCtx.fillText("🥩", canvasElement.width - foodPos.x, foodPos.y);
        }
        canvasCtx.restore();
    }
    canvasCtx.restore();
    
    // Decrease hunger over time
    if (currentPet) {
        hunger = Math.max(0, hunger - 0.06);
        document.getElementById('hunger-fill').style.width = hunger + "%";
    }
}

hands.onResults(onResults);

// Start logic: Ensures Camera is defined before initializing
window.onload = () => {
    const startBtn = document.getElementById('start-btn');
    const videoElement = document.getElementById('webcam');
    const canvasElement = document.getElementById('output_canvas');

    startBtn.addEventListener('click', () => {
        document.getElementById('start-screen').style.display = 'none';
        
        // Fix for "Camera is not defined"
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
};
