const SUPABASE_URL = "https://uxwihwbefledaonrdzlk.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV4d2lod2JlZmxlZGFvbnJkemxrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNjczNzMsImV4cCI6MjExMjk0MzM3M30.OBPgZeWQ8-9wiZlX05osXJGcPCmihH9oXDomWNegbqk";
const PHOTO_BUCKET = "registration-photos";
const MODEL_URL = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/";
const PHOTO_ERROR = "Photo rejected - please take a clearer photo with your face centered and good lighting";

const form = document.querySelector("#registration-form");
const status = document.querySelector("#status");
const video = document.querySelector("#camera");
const preview = document.querySelector("#photo-preview");
const canvas = document.querySelector("#photo-canvas");
const uploadInput = document.querySelector("#photo-upload");
const takePhotoButton = document.querySelector("#take-photo");
const uploadPhotoButton = document.querySelector("#upload-photo");
const capturePhotoButton = document.querySelector("#capture-photo");
const submitButton = form.querySelector('button[type="submit"]');
const trackingForm = document.querySelector("#tracking-form");
const trackingResult = document.querySelector("#tracking-result");

let cameraStream = null;
let acceptedPhoto = null;
let acceptedPhotoUrl = "";
let modelsReady = null;

function showStatus(message, className = "") {
  status.className = className;
  status.textContent = message;
}

function stopCamera() {
  if (cameraStream) cameraStream.getTracks().forEach((track) => track.stop());
  cameraStream = null;
  video.hidden = true;
  capturePhotoButton.hidden = true;
}

function createTrackingCode() {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const suffix = Array.from(bytes, (byte) => characters[byte % characters.length]).join("");
  return `NIN-${new Date().getFullYear()}-${suffix}`;
}

function loadModels() {
  if (!modelsReady) {
    modelsReady = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL)
    ]);
  }
  return modelsReady;
}

function averageLuminance(imageData) {
  let total = 0;
  for (let i = 0; i < imageData.data.length; i += 4) {
    total += 0.2126 * imageData.data[i] + 0.7152 * imageData.data[i + 1] + 0.0722 * imageData.data[i + 2];
  }
  return total / (imageData.data.length / 4);
}

function blurVariance(imageData) {
  const width = imageData.width;
  const height = imageData.height;
  const gray = new Float32Array(width * height);
  let index = 0;
  for (let i = 0; i < imageData.data.length; i += 4) {
    gray[index++] = 0.299 * imageData.data[i] + 0.587 * imageData.data[i + 1] + 0.114 * imageData.data[i + 2];
  }

  let sum = 0;
  let squareSum = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const position = y * width + x;
      const laplacian = 4 * gray[position] - gray[position - 1] - gray[position + 1] - gray[position - width] - gray[position + width];
      sum += laplacian;
      squareSum += laplacian * laplacian;
      count++;
    }
  }
  const mean = sum / count;
  return squareSum / count - mean * mean;
}

async function validatePhoto(photoCanvas) {
  await loadModels();
  const detections = await faceapi
    .detectAllFaces(photoCanvas, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
    .withFaceLandmarks();

  if (detections.length !== 1) return false;
  const box = detections[0].detection.box;
  const faceWidthRatio = box.width / photoCanvas.width;
  const faceHeightRatio = box.height / photoCanvas.height;
  const cutOff = box.x < 4 || box.y < 4 || box.x + box.width > photoCanvas.width - 4 || box.y + box.height > photoCanvas.height - 4;
  if (faceWidthRatio < 0.25 || faceHeightRatio < 0.32 || cutOff) return false;

  const qualityCanvas = document.createElement("canvas");
  qualityCanvas.width = 160;
  qualityCanvas.height = 160;
  const qualityContext = qualityCanvas.getContext("2d", { willReadFrequently: true });
  qualityContext.drawImage(photoCanvas, 0, 0, 160, 160);
  const imageData = qualityContext.getImageData(0, 0, 160, 160);
  return averageLuminance(imageData) >= 45 && blurVariance(imageData) >= 55;
}

async function imageToCanvas(source) {
  const maxWidth = 960;
  const maxHeight = 720;
  const scale = Math.min(1, maxWidth / source.width, maxHeight / source.height);
  canvas.width = Math.round(source.width * scale);
  canvas.height = Math.round(source.height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function acceptPhoto(photoCanvas) {
  acceptedPhoto = null;
  acceptedPhotoUrl = "";
  showStatus("Checking photo...");
  try {
    if (!(await validatePhoto(photoCanvas))) {
      showStatus(PHOTO_ERROR, "error");
      preview.hidden = true;
      return;
    }
    acceptedPhoto = await new Promise((resolve, reject) => {
      photoCanvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Photo conversion failed")), "image/jpeg", 0.92);
    });
    acceptedPhotoUrl = URL.createObjectURL(acceptedPhoto);
    preview.src = acceptedPhotoUrl;
    preview.hidden = false;
    showStatus("Photo accepted.", "success");
  } catch {
    showStatus(PHOTO_ERROR, "error");
    preview.hidden = true;
  }
}

takePhotoButton.addEventListener("click", async () => {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    });
    video.srcObject = cameraStream;
    video.hidden = false;
    capturePhotoButton.hidden = false;
    showStatus("Camera opened. Center your face and capture.");
  } catch {
    showStatus(PHOTO_ERROR, "error");
  }
});

capturePhotoButton.addEventListener("click", async () => {
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  stopCamera();
  await acceptPhoto(canvas);
});

uploadPhotoButton.addEventListener("click", () => uploadInput.click());

uploadInput.addEventListener("change", async () => {
  const file = uploadInput.files?.[0];
  if (!file) return;
  try {
    const bitmap = await createImageBitmap(file);
    const photoCanvas = await imageToCanvas(bitmap);
    bitmap.close();
    await acceptPhoto(photoCanvas);
  } catch {
    showStatus(PHOTO_ERROR, "error");
  }
});

async function uploadPhoto(photoBlob, trackingCode) {
  const path = `registration-${trackingCode}-${Date.now()}.jpg`;
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${PHOTO_BUCKET}/${encodeURIComponent(path)}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "image/jpeg",
      "x-upsert": "false"
    },
    body: photoBlob
  });
  if (!response.ok) throw new Error(`Photo upload failed (${response.status})`);
  return {
    path,
    url: `${SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${encodeURIComponent(path)}`
  };
}

async function deletePhoto(path) {
  await fetch(`${SUPABASE_URL}/storage/v1/object/${PHOTO_BUCKET}/${encodeURIComponent(path)}`, {
    method: "DELETE",
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
  });
}

async function insertRegistration(payload) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/registrations`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal"
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Registration failed (${response.status}): ${body}`);
  }
}

function formatRegisteredDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

function statusDetails(status) {
  const normalized = status.trim().toUpperCase();
  if (normalized === "PENDING") {
    return { className: "status-pending", message: "Your registration is Pending - waiting for review" };
  }
  if (normalized === "PROCESSING") {
    return { className: "status-processing", message: "Your registration is Processing - your details are being verified" };
  }
  if (normalized === "APPROVED" || normalized === "READY FOR COLLECTION") {
    return { className: "status-approved", message: "Your NIN is Approved - ready for collection" };
  }
  return { className: "status-processing", message: normalized };
}

trackingForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const trackingCode = document.querySelector("#tracking-code").value.trim();
  const checkButton = trackingForm.querySelector('button[type="submit"]');
  trackingResult.hidden = false;
  trackingResult.className = "track-result";
  trackingResult.textContent = "Checking...";
  checkButton.disabled = true;

  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/registrations?select=surname,other_names,tracking_code,created_at,status&tracking_code=eq.${encodeURIComponent(trackingCode)}&limit=1`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`
        }
      }
    );
    if (!response.ok) throw new Error(`Lookup failed (${response.status})`);
    const registrations = await response.json();
    if (!registrations.length) {
      trackingResult.className = "track-result error";
      trackingResult.textContent = "Tracking code not found - check the code and try again";
      return;
    }

    const registration = registrations[0];
    const details = statusDetails(registration.status || "PENDING");
    trackingResult.innerHTML = `
      <dl class="track-details">
        <div><dt>Name</dt><dd>${escapeHtml(`${registration.surname} ${registration.other_names}`)}</dd></div>
        <div><dt>Tracking Code</dt><dd>${escapeHtml(registration.tracking_code)}</dd></div>
        <div><dt>Date Registered</dt><dd>${escapeHtml(formatRegisteredDate(registration.created_at))}</dd></div>
        <div><dt>Current Status</dt><dd><span class="current-status ${details.className}">${escapeHtml(details.message)}</span></dd></div>
      </dl>
    `;
  } catch (error) {
    trackingResult.className = "track-result error";
    trackingResult.textContent = `Unable to check status: ${error.message}`;
  } finally {
    checkButton.disabled = false;
  }
});

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = String(value);
  return element.innerHTML;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  if (!acceptedPhoto) {
    showStatus(PHOTO_ERROR, "error");
    return;
  }

  submitButton.disabled = true;
  showStatus("Submitting registration...");
  const values = Object.fromEntries(new FormData(form));
  const trackingCode = createTrackingCode();
  let uploadedPath = null;

  try {
    const uploaded = await uploadPhoto(acceptedPhoto, trackingCode);
    uploadedPath = uploaded.path;
    await insertRegistration({
      surname: values.surname.trim(),
      other_names: values.other_names.trim(),
      gender: values.gender,
      date_of_birth: values.date_of_birth,
      place_of_birth: values.place_of_birth.trim(),
      phone: values.phone.trim() || null,
      district: values.district.trim(),
      photo_url: uploaded.url,
      tracking_code: trackingCode,
      status: "PENDING"
    });
    showStatus(`Registration successful! Your Tracking Code is: ${trackingCode} - Save this code to track your registration`, "success");
    form.reset();
    acceptedPhoto = null;
    preview.hidden = true;
  } catch (error) {
    if (uploadedPath) await deletePhoto(uploadedPath);
    showStatus(`Submission failed: ${error.message}`, "error");
  } finally {
    submitButton.disabled = false;
  }
});
