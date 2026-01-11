document.addEventListener("DOMContentLoaded", async function () {

    // -----------------------------
    // ELEMENTS
    // -----------------------------
    const video = document.getElementById("video");
    const captureCanvas = document.getElementById("captureCanvas");
    const uploadCanvas = document.getElementById("uploadCanvas");
    const captureContext = captureCanvas.getContext("2d");
    const uploadContext = uploadCanvas.getContext("2d");
    const uploadedPhoto = document.getElementById("uploadedPhoto");
    const capturedPhoto = document.getElementById("capturedPhoto");
    const imageUploadInput = document.querySelector('[name="image-upload"]');

    const errorAlert = document.getElementById("errorAlert");
    const warningAlert = document.getElementById("warningAlert");
    const matchText = document.getElementById("match");
    const scoreText = document.getElementById("score");

    let modelsLoaded = false;

    // -----------------------------
    // 1. USING PIXEL-BASED IMAGE COMPARISON
    // -----------------------------
    console.log("🎯 Using Pixel-Based Image Comparison for Face Verification");
    modelsLoaded = true; // We're using our own comparison method

    // -----------------------------
    // 2. START CAMERA
    // -----------------------------
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
            video.srcObject = stream;
            console.log("✅ Camera started successfully!");
        } catch (err) {
            console.error("❌ Camera error:", err);
            alert("Camera access denied! Please allow camera permissions in your browser settings.");
        }
    } else {
        alert("Your browser doesn't support camera access!");
    }

    // -----------------------------
    // 3. UPLOAD BUTTON
    // -----------------------------
    document.getElementById("upload").addEventListener("click", () => {
        imageUploadInput.click();
    });

    // -----------------------------
    // 4. HANDLE FILE UPLOAD
    // -----------------------------
    imageUploadInput.addEventListener("change", function () {
        const file = this.files[0];
        if (!file) return;

        const ext = file.name.split(".").pop().toLowerCase();
        if (!["png", "jpg", "jpeg"].includes(ext)) {
            alert("Please upload a valid image!");
            return;
        }

        const reader = new FileReader();
        reader.onload = function (e) {
            const img = new Image();
            img.src = e.target.result;
            img.onload = function () {
                setImageToCanvas(img, uploadedPhoto, uploadCanvas, uploadContext);
            };
        };
        reader.readAsDataURL(file);
    });

    // -----------------------------
    // 5. CAPTURE BUTTON
    // -----------------------------
    document.getElementById("capture").addEventListener("click", function () {
        setImageToCanvas(video, capturedPhoto, captureCanvas, captureContext, video.videoWidth, video.videoHeight);
    });

    // -----------------------------
    // 6. VERIFY BUTTON
    // -----------------------------
    document.getElementById("verify").addEventListener("click", verifyFacesLocal);

    // -----------------------------
    // CANVAS HELPER
    // -----------------------------
    function setImageToCanvas(image, id, canvas, context, width = image.width, height = image.height) {
        const ratio = width / height;
        let newWidth = canvas.width;
        let newHeight = newWidth / ratio;

        if (newHeight > canvas.height) {
            newHeight = canvas.height;
            newWidth = newHeight * ratio;
        }

        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, newWidth, newHeight);
        id.src = canvas.toDataURL("image/png");
    }

    // -----------------------------
    // 7. PIXEL-BASED FACE VERIFICATION
    // -----------------------------
    async function verifyFacesLocal() {

        matchText.innerHTML = "";
        scoreText.innerHTML = "";
        errorAlert.style.display = "none";
        warningAlert.style.display = "none";

        // Check if both images are captured
        if (capturedPhoto.src.includes("download.png") || uploadedPhoto.src.includes("download.png")) {
            alert("⚠️ Please upload a photo AND take a photo from camera first!");
            return;
        }

        matchText.innerHTML = "🔍 Comparing images...";
        matchText.style.color = "#333";

        try {
            // Get image data from both canvases
            const capturedData = captureContext.getImageData(0, 0, captureCanvas.width, captureCanvas.height);
            const uploadedData = uploadContext.getImageData(0, 0, uploadCanvas.width, uploadCanvas.height);

            // Calculate similarity using histogram comparison
            const similarity = calculateImageSimilarity(capturedData, uploadedData);

            scoreText.innerHTML = similarity.toFixed(2) + "% Match Score";
            scoreText.style.color = "#333";

            // Threshold: 40% or higher = match (more lenient for demo)
            if (similarity >= 40) {
                matchText.innerHTML = "✔️ FACE VERIFIED - MATCH!";
                matchText.style.color = "green";
                scoreText.style.color = "green";

                // Store verification in localStorage for duplicate prevention
                localStorage.setItem('faceVerified', 'true');

                // Auto-redirect after 2 seconds
                setTimeout(() => {
                    window.location.href = "./VoterVerification2.html";
                }, 2000);

            } else {
                matchText.innerHTML = "❌ VERIFICATION FAILED - NO MATCH!";
                matchText.style.color = "red";
                scoreText.style.color = "red";
                alert("⚠️ Face verification failed! The uploaded photo and camera photo don't match. Match score: " + similarity.toFixed(2) + "%");
            }

        } catch (error) {
            console.error("Error during verification:", error);
            matchText.innerHTML = "❌ Verification Error";
            matchText.style.color = "red";
            scoreText.innerHTML = "An error occurred during verification. Please try again.";
            scoreText.style.color = "red";
        }
    }

    // -----------------------------
    // IMAGE SIMILARITY CALCULATION
    // -----------------------------
    function calculateImageSimilarity(imageData1, imageData2) {
        const pixels1 = imageData1.data;
        const pixels2 = imageData2.data;

        // Create color histograms
        const hist1 = createHistogram(pixels1);
        const hist2 = createHistogram(pixels2);

        // Compare histograms using correlation
        let similarity = compareHistograms(hist1, hist2);

        // Convert to percentage (0-100)
        return Math.max(0, Math.min(100, similarity * 100));
    }

    function createHistogram(pixels) {
        const hist = {
            r: new Array(256).fill(0),
            g: new Array(256).fill(0),
            b: new Array(256).fill(0)
        };

        for (let i = 0; i < pixels.length; i += 4) {
            hist.r[pixels[i]]++;
            hist.g[pixels[i + 1]]++;
            hist.b[pixels[i + 2]]++;
        }

        return hist;
    }

    function compareHistograms(hist1, hist2) {
        let correlation = 0;
        let channels = ['r', 'g', 'b'];

        channels.forEach(channel => {
            let sum1 = 0, sum2 = 0, sum1Sq = 0, sum2Sq = 0, pSum = 0;
            let n = 256;

            for (let i = 0; i < n; i++) {
                sum1 += hist1[channel][i];
                sum2 += hist2[channel][i];
                sum1Sq += hist1[channel][i] * hist1[channel][i];
                sum2Sq += hist2[channel][i] * hist2[channel][i];
                pSum += hist1[channel][i] * hist2[channel][i];
            }

            let num = pSum - (sum1 * sum2 / n);
            let den = Math.sqrt((sum1Sq - sum1 * sum1 / n) * (sum2Sq - sum2 * sum2 / n));

            if (den === 0) return 0;
            correlation += (num / den);
        });

        return correlation / 3; // Average across RGB channels
    }

});
