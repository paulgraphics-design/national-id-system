const SUPABASE_URL = "https://uxwihwbefledaonrdzlk.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV4d2lod2JlZmxlZGFvbnJkemxrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNjczNzMsImV4cCI6MjExMjk0MzM3M30.OBPgZeWQ8-9wiZlX05osXJGcPCmihH9oXDomWNegbqk";
const PHOTO_BUCKET = "registration-photos";
const MODEL_URL = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/";
const PHOTO_ERROR = "Photo rejected - please take a clearer photo with your face centered and good lighting";
const AGE_ERROR = "Rejected: You must be 18 years or above to register for a National ID in Uganda.";
const PHONE_ERROR = "Enter a valid Uganda phone number: +256 followed by 9 digits, e.g. +256700000000";
const LOCATION_DATA = window.UGANDA_LOCATIONS;
const OTHER_VALUE = "__OTHER__";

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
const dateOfBirthInput = form.elements.date_of_birth;
const phoneInput = form.elements.phone;
const surnameInput = form.elements.surname;
const otherNamesInput = form.elements.other_names;
const genderInput = form.elements.gender;
const physicalAddressInput = form.elements.physical_address;
const sameAsBirthCheckbox = document.querySelector("#same-as-birth");
const LOCATION_FIELDS = {
  birth: {
    district: form.elements.birth_district,
    county: form.elements.birth_county,
    subcounty: form.elements.birth_subcounty,
    village: form.elements.birth_village,
    subcountyOther: form.elements.birth_subcounty_other,
    villageOther: form.elements.birth_village_other,
    subcountyOtherField: document.querySelector("#birth-subcounty-other-field"),
    villageOtherField: document.querySelector("#birth-village-other-field"),
    label: "Birth"
  },
  residence: {
    district: form.elements.residence_district,
    county: form.elements.residence_county,
    subcounty: form.elements.residence_subcounty,
    village: form.elements.residence_village,
    subcountyOther: form.elements.residence_subcounty_other,
    villageOther: form.elements.residence_village_other,
    subcountyOtherField: document.querySelector("#residence-subcounty-other-field"),
    villageOtherField: document.querySelector("#residence-village-other-field"),
    label: "Residence"
  }
};

let cameraStream = null;
let acceptedPhoto = null;
let acceptedPhotoUrl = "";
let modelsReady = null;

function showStatus(message, className = "") {
  status.className = className;
  status.textContent = message;
}

function setFieldError(input, errorId, message) {
  const error = document.querySelector(`#${errorId}`);
  input.setCustomValidity(message);
  input.setAttribute("aria-invalid", message ? "true" : "false");
  error.textContent = message;
  return !message;
}

function locationErrorId(prefix, level) {
  return `${prefix}-${level}-error`;
}

function locationLabel(prefix, level) {
  const label = LOCATION_FIELDS[prefix].label;
  const levelLabel = level === "subcounty" ? "Subcounty" : level.charAt(0).toUpperCase() + level.slice(1);
  return `Please select your ${levelLabel} of ${label}`;
}

function normalizeLocationName(value) {
  return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function buildLocationIndex() {
  const subcounties = new Map();
  const villages = new Map();
  Object.entries(LOCATION_DATA).forEach(([district, counties]) => {
    Object.entries(counties).forEach(([county, subcountyMap]) => {
      Object.entries(subcountyMap).forEach(([subcounty, villageList]) => {
        const record = { district, county, subcounty };
        const subcountyKey = normalizeLocationName(subcounty);
        if (!subcounties.has(subcountyKey)) subcounties.set(subcountyKey, []);
        subcounties.get(subcountyKey).push(record);
        villageList.forEach((village) => {
          const villageKey = normalizeLocationName(village);
          if (!villages.has(villageKey)) villages.set(villageKey, []);
          villages.get(villageKey).push({ ...record, village });
        });
      });
    });
  });
  return { subcounties, villages };
}

const LOCATION_INDEX = buildLocationIndex();

function setOptions(select, placeholder, values, includeOther = false) {
  select.replaceChildren();
  const placeholderOption = document.createElement("option");
  placeholderOption.value = "";
  placeholderOption.textContent = placeholder;
  select.append(placeholderOption);
  values.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.append(option);
  });
  if (includeOther) {
    const option = document.createElement("option");
    option.value = OTHER_VALUE;
    option.textContent = "Other (Type " + (select.name.includes("subcounty") ? "Subcounty" : "Village") + ")";
    select.append(option);
  }
}

function setLocationDisabledState(prefix) {
  const fields = LOCATION_FIELDS[prefix];
  const copyMode = prefix === "residence" && sameAsBirthCheckbox.checked;
  fields.district.disabled = copyMode;
  fields.county.disabled = copyMode || !fields.district.value;
  fields.subcounty.disabled = copyMode || !fields.county.value;
  fields.village.disabled = copyMode || !fields.subcounty.value;
  fields.subcountyOther.disabled = copyMode || fields.subcounty.value !== OTHER_VALUE;
  fields.villageOther.disabled = copyMode || fields.village.value !== OTHER_VALUE;
  fields.subcountyOtherField.hidden = fields.subcounty.value !== OTHER_VALUE;
  fields.villageOtherField.hidden = fields.village.value !== OTHER_VALUE;
}

function populateDistricts() {
  const districts = Object.keys(LOCATION_DATA).sort((a, b) => a.localeCompare(b));
  ["birth", "residence"].forEach((prefix) => setOptions(LOCATION_FIELDS[prefix].district, "-- Select District --", districts));
}

function populateCounties(prefix) {
  const fields = LOCATION_FIELDS[prefix];
  const district = fields.district.value;
  const counties = district ? Object.keys(LOCATION_DATA[district]).sort((a, b) => a.localeCompare(b)) : [];
  setOptions(fields.county, "-- Select County --", counties);
  fields.county.value = "";
  fields.subcounty.value = "";
  fields.village.value = "";
  fields.subcountyOther.value = "";
  fields.villageOther.value = "";
  setOptions(fields.subcounty, "-- Select Subcounty --", []);
  setOptions(fields.village, "-- Select Village --", []);
  setLocationDisabledState(prefix);
}

function populateSubcounties(prefix) {
  const fields = LOCATION_FIELDS[prefix];
  const district = fields.district.value;
  const county = fields.county.value;
  const subcounties = district && county ? Object.keys(LOCATION_DATA[district][county]).sort((a, b) => a.localeCompare(b)) : [];
  setOptions(fields.subcounty, "-- Select Subcounty --", subcounties, true);
  fields.subcounty.value = "";
  fields.village.value = "";
  fields.subcountyOther.value = "";
  fields.villageOther.value = "";
  setOptions(fields.village, "-- Select Village --", []);
  setLocationDisabledState(prefix);
}

function populateVillages(prefix) {
  const fields = LOCATION_FIELDS[prefix];
  const district = fields.district.value;
  const county = fields.county.value;
  const subcounty = fields.subcounty.value;
  const villageList = district && county && subcounty !== OTHER_VALUE
    ? LOCATION_DATA[district]?.[county]?.[subcounty]
    : null;
  const villages = Array.isArray(villageList)
    ? [...villageList].sort((a, b) => a.localeCompare(b))
    : [];
  setOptions(fields.village, "-- Select Village --", villages, true);
  fields.village.value = "";
  fields.villageOther.value = "";
  setLocationDisabledState(prefix);
}

function clearLocationErrors(prefix) {
  ["district", "county", "subcounty", "village"].forEach((level) => {
    const input = LOCATION_FIELDS[prefix][level];
    input.setCustomValidity("");
    input.setAttribute("aria-invalid", "false");
    document.querySelector(`#${locationErrorId(prefix, level)}`).textContent = "";
  });
}

function setLocationCorrection(prefix, level, message) {
  const input = LOCATION_FIELDS[prefix][level];
  input.setCustomValidity("");
  input.setAttribute("aria-invalid", "true");
  document.querySelector(`#${locationErrorId(prefix, level)}`).textContent = message;
}

function locationValue(fields, level) {
  const select = fields[level];
  if (select.value !== OTHER_VALUE) return select.value;
  return fields[`${level}Other`].value.trim();
}

function uniqueIndexMatch(index, value) {
  const matches = index.get(normalizeLocationName(value)) || [];
  return matches.length === 1 ? matches[0] : null;
}

function correctionLocation(record) {
  const location = record.county === record.subcounty
    ? record.county
    : `${record.subcounty}, ${record.county}`;
  return `${location}, ${record.district} District`;
}

function applyLocationRecord(prefix, record) {
  const fields = LOCATION_FIELDS[prefix];
  fields.district.value = record.district;
  populateCounties(prefix);
  fields.county.value = record.county;
  populateSubcounties(prefix);
  fields.subcounty.value = record.subcounty;
  populateVillages(prefix);
  fields.village.value = record.village;
  setLocationDisabledState(prefix);
}

function autoCorrectLocation(prefix) {
  const fields = LOCATION_FIELDS[prefix];
  const typedSubcounty = fields.subcounty.value === OTHER_VALUE ? fields.subcountyOther.value.trim() : "";
  const typedVillage = fields.village.value === OTHER_VALUE ? fields.villageOther.value.trim() : "";
  const searchName = typedVillage || typedSubcounty;
  const index = typedVillage ? LOCATION_INDEX.villages : LOCATION_INDEX.subcounties;
  const match = searchName ? uniqueIndexMatch(index, searchName) : null;

  if (match) {
    const wrongDistrict = fields.district.value && fields.district.value !== match.district ? fields.district.value : "";
    const wrongCounty = fields.county.value && fields.county.value !== match.county ? fields.county.value : "";
    const wrongSubcounty = fields.subcounty.value && fields.subcounty.value !== match.subcounty && fields.subcounty.value !== OTHER_VALUE
      ? fields.subcounty.value
      : "";
    if (typedVillage || typedSubcounty || wrongDistrict || wrongCounty || wrongSubcounty) {
      applyLocationRecord(prefix, match);
      const wrongPlace = wrongDistrict || wrongCounty || wrongSubcounty;
      const name = typedVillage || typedSubcounty;
      setLocationCorrection(prefix, typedVillage ? "village" : "subcounty",
        `Correction: ${name} is in ${correctionLocation(match)}, not in ${wrongPlace}. We have corrected it for you.`);
    }
    return;
  }

  if (!typedVillage && fields.village.value) {
    const selectedVillage = fields.village.value;
    const selectedMatch = uniqueIndexMatch(LOCATION_INDEX.villages, selectedVillage);
    if (selectedMatch && (fields.district.value !== selectedMatch.district ||
      fields.county.value !== selectedMatch.county ||
      fields.subcounty.value !== selectedMatch.subcounty)) {
      applyLocationRecord(prefix, selectedMatch);
      setLocationCorrection(prefix, "village",
        `Correction: ${selectedVillage} is in ${correctionLocation(selectedMatch)}. We have corrected it for you.`);
    }
  }

  if (!typedVillage && !typedSubcounty && fields.subcounty.value) {
    const selectedSubcounty = fields.subcounty.value;
    const selectedMatch = uniqueIndexMatch(LOCATION_INDEX.subcounties, selectedSubcounty);
    if (selectedMatch && (fields.district.value !== selectedMatch.district ||
      fields.county.value !== selectedMatch.county)) {
      applyLocationRecord(prefix, selectedMatch);
      setLocationCorrection(prefix, "subcounty",
        `Correction: ${selectedSubcounty} is in ${correctionLocation(selectedMatch)}. We have corrected it for you.`);
    }
  }
}

function validateLocation(prefix) {
  autoCorrectLocation(prefix);
  const fields = LOCATION_FIELDS[prefix];
  const levels = ["district", "county", "subcounty", "village"];
  const valid = levels.map((level) => {
    const input = fields[level];
    const errorElement = document.querySelector(`#${locationErrorId(prefix, level)}`);
    if (errorElement.textContent.startsWith("Correction:") && input.value) return true;
    if (!input.value) return setFieldError(input, locationErrorId(prefix, level), locationLabel(prefix, level));
    if (input.value === OTHER_VALUE) {
      const typedInput = fields[`${level}Other`];
      if (!typedInput.value.trim()) {
        setFieldError(input, locationErrorId(prefix, level), "");
        return setFieldError(typedInput, locationErrorId(prefix, level), `Please type your ${level === "subcounty" ? "Subcounty" : "Village"} of ${fields.label}`);
      }
      return setFieldError(typedInput, locationErrorId(prefix, level), "");
    }
    return setFieldError(input, locationErrorId(prefix, level), "");
  }).every(Boolean);
  return valid;
}

function copyBirthToResidence() {
  const birth = LOCATION_FIELDS.birth;
  const residence = LOCATION_FIELDS.residence;
  residence.district.value = birth.district.value;
  populateCounties("residence");
  residence.county.value = birth.county.value;
  populateSubcounties("residence");
  residence.subcounty.value = birth.subcounty.value;
  populateVillages("residence");
  residence.village.value = birth.village.value;
  residence.subcountyOther.value = birth.subcountyOther.value;
  residence.villageOther.value = birth.villageOther.value;
  setLocationDisabledState("residence");
}

function resetLocationState() {
  sameAsBirthCheckbox.checked = false;
  ["birth", "residence"].forEach((prefix) => {
    const fields = LOCATION_FIELDS[prefix];
    fields.district.value = "";
    fields.county.value = "";
    fields.subcounty.value = "";
    fields.village.value = "";
    fields.subcountyOther.value = "";
    fields.villageOther.value = "";
    setOptions(fields.county, "-- Select County --", []);
    setOptions(fields.subcounty, "-- Select Subcounty --", []);
    setOptions(fields.village, "-- Select Village --", []);
    clearLocationErrors(prefix);
    setLocationDisabledState(prefix);
  });
}

function initializeLocations() {
  if (!LOCATION_DATA) throw new Error("Uganda location data could not be loaded.");
  populateDistricts();
  ["birth", "residence"].forEach((prefix) => {
    const fields = LOCATION_FIELDS[prefix];
    fields.district.addEventListener("change", () => {
      populateCounties(prefix);
      if (prefix === "birth" && sameAsBirthCheckbox.checked) copyBirthToResidence();
    });
    fields.county.addEventListener("change", () => {
      populateSubcounties(prefix);
      if (prefix === "birth" && sameAsBirthCheckbox.checked) copyBirthToResidence();
    });
    fields.subcounty.addEventListener("change", () => {
      populateVillages(prefix);
      if (prefix === "birth" && sameAsBirthCheckbox.checked) copyBirthToResidence();
    });
    fields.village.addEventListener("change", () => {
      setLocationDisabledState(prefix);
      if (prefix === "birth" && sameAsBirthCheckbox.checked) copyBirthToResidence();
    });
    fields.subcountyOther.addEventListener("input", () => {
      if (prefix === "birth" && sameAsBirthCheckbox.checked) copyBirthToResidence();
    });
    fields.villageOther.addEventListener("input", () => {
      if (prefix === "birth" && sameAsBirthCheckbox.checked) copyBirthToResidence();
    });
    setLocationDisabledState(prefix);
  });
  sameAsBirthCheckbox.addEventListener("change", () => {
    if (sameAsBirthCheckbox.checked) copyBirthToResidence();
    else setLocationDisabledState("residence");
  });
}

function validateName(input, errorId, label) {
  const value = input.value.trim();
  if (!value) return setFieldError(input, errorId, `${label} is required.`);
  if (value.length < 2) return setFieldError(input, errorId, `${label} must contain at least 2 letters.`);
  if (!/^\p{L}+$/u.test(value)) return setFieldError(input, errorId, `${label} must contain letters only.`);
  return setFieldError(input, errorId, "");
}

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function validateDateOfBirth() {
  const value = dateOfBirthInput.value;
  if (!value) return setFieldError(dateOfBirthInput, "date-of-birth-error", "Date of Birth is required.");

  const birthDate = new Date(`${value}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (birthDate > today) {
    return setFieldError(dateOfBirthInput, "date-of-birth-error", "Date of Birth cannot be in the future.");
  }

  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDifference = today.getMonth() - birthDate.getMonth();
  if (monthDifference < 0 || (monthDifference === 0 && today.getDate() < birthDate.getDate())) age--;
  if (age < 18) return setFieldError(dateOfBirthInput, "date-of-birth-error", AGE_ERROR);
  return setFieldError(dateOfBirthInput, "date-of-birth-error", "");
}

function normalizePhone(value) {
  const trimmed = value.trim();
  if (/^0\d{9}$/.test(trimmed)) return `+256${trimmed.slice(1)}`;
  return trimmed;
}

function validatePhone() {
  const value = normalizePhone(phoneInput.value);
  phoneInput.value = value;
  if (!value) return setFieldError(phoneInput, "phone-error", "Phone Number is required.");
  if (!/^\+2567\d{8}$/.test(value)) {
    return setFieldError(phoneInput, "phone-error", PHONE_ERROR);
  }
  return setFieldError(phoneInput, "phone-error", "");
}

function validateRegistration() {
  const birthValid = validateLocation("birth");
  const residenceValid = validateLocation("residence");
  const physicalAddressValid = physicalAddressInput.value.trim().length >= 10
    ? setFieldError(physicalAddressInput, "physical-address-error", "")
    : setFieldError(physicalAddressInput, "physical-address-error", "Physical Address must contain at least 10 characters.");
  const valid = [
    validateName(surnameInput, "surname-error", "Surname"),
    validateName(otherNamesInput, "other-names-error", "Other Names"),
    setFieldError(genderInput, "gender-error", genderInput.value ? "" : "Gender is required."),
    validateDateOfBirth(),
    validatePhone(),
    birthValid,
    residenceValid,
    physicalAddressValid
  ].every(Boolean);

  if (!valid) {
    form.reportValidity();
    return false;
  }
  return form.checkValidity();
}

initializeLocations();
dateOfBirthInput.max = localDateString(new Date());
dateOfBirthInput.addEventListener("change", validateDateOfBirth);
dateOfBirthInput.addEventListener("input", validateDateOfBirth);
phoneInput.addEventListener("input", () => {
  const normalized = normalizePhone(phoneInput.value);
  if (normalized !== phoneInput.value) phoneInput.value = normalized;
  validatePhone();
});
phoneInput.addEventListener("blur", validatePhone);
surnameInput.addEventListener("blur", () => validateName(surnameInput, "surname-error", "Surname"));
otherNamesInput.addEventListener("blur", () => validateName(otherNamesInput, "other-names-error", "Other Names"));
genderInput.addEventListener("change", () => setFieldError(genderInput, "gender-error", genderInput.value ? "" : "Gender is required."));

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

function statusDetails(status, reason, message, residenceDistrict) {
  const normalized = status.trim().toUpperCase();
  if (normalized === "PENDING") {
    return { className: "status-pending", message: "Your registration is Pending - waiting for review" };
  }
  if (normalized === "PROCESSING") {
    return {
      className: "status-processing",
      message: message || "Your application is now being processed by an officer. Please wait."
    };
  }
  if (normalized === "APPROVED" || normalized === "READY FOR COLLECTION") {
    return {
      className: "status-approved",
      message: message || (residenceDistrict
        ? `Approved. Wait for the SMS message telling you when to pick your National ID at ${residenceDistrict} District Headquarters.`
        : "Approved. Wait for the message telling you when to pick it at your district headquarters.")
    };
  }
  if (normalized === "DENIED" || normalized === "REJECTED") {
    const reasonText = reason ? `Denied: ${reason}.` : "Denied.";
    return {
      className: "status-denied",
      message: message ? `${reasonText} ${message}` : reasonText
    };
  }
  if (normalized === "MORE INFORMATION NEEDED" || normalized === "MORE INFO") {
    return {
      className: "status-more-info",
      message: `More Information Needed: ${message || reason || "Please provide the requested information."}`
    };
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
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/lookup_registration`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ p_tracking_code: trackingCode })
    });
    if (!response.ok) throw new Error(`Lookup failed (${response.status})`);
    const registrations = await response.json();
    if (!registrations.length) {
      trackingResult.className = "track-result error";
      trackingResult.textContent = "Tracking code not found - check the code and try again";
      return;
    }

    const registration = registrations[0];
    const details = statusDetails(
      registration.status || "PENDING",
      registration.admin_reason,
      registration.admin_message,
      registration.residence_district
    );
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
  if (!validateRegistration()) return;
  if (!acceptedPhoto) {
    showStatus(PHOTO_ERROR, "error");
    return;
  }

  submitButton.disabled = true;
  showStatus("Submitting registration...");
  const values = Object.fromEntries(new FormData(form));
  const birthVillage = values.birth_village === OTHER_VALUE ? values.birth_village_other.trim() : values.birth_village;
  const birthSubcounty = values.birth_subcounty === OTHER_VALUE ? values.birth_subcounty_other.trim() : values.birth_subcounty;
  const residenceVillage = values.residence_village === OTHER_VALUE ? values.residence_village_other.trim() : values.residence_village;
  const residenceSubcounty = values.residence_subcounty === OTHER_VALUE ? values.residence_subcounty_other.trim() : values.residence_subcounty;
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
      place_of_birth: birthVillage,
      phone: values.phone.trim() || null,
      district: values.birth_district,
      birth_district: values.birth_district,
      birth_county: values.birth_county,
      birth_subcounty: birthSubcounty,
      birth_village: birthVillage,
      residence_district: values.residence_district,
      residence_county: values.residence_county,
      residence_subcounty: residenceSubcounty,
      residence_village: residenceVillage,
      physical_address: values.physical_address.trim(),
      photo_url: uploaded.url,
      tracking_code: trackingCode,
      status: "Pending"
    });
    showStatus(`Registration successful! Your Tracking Code is: ${trackingCode} - Save this code to track your registration`, "success");
    form.reset();
    resetLocationState();
    form.querySelectorAll("input, select").forEach((input) => input.setCustomValidity(""));
    form.querySelectorAll(".field-error").forEach((error) => {
      error.textContent = "";
    });
    acceptedPhoto = null;
    preview.hidden = true;
  } catch (error) {
    if (uploadedPath) await deletePhoto(uploadedPath);
    showStatus(`Submission failed: ${error.message}`, "error");
  } finally {
    submitButton.disabled = false;
  }
});
