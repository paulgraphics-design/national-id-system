const SUPABASE_URL = "https://uxwihwbefledaonrdzlk.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV4d2lod2JlZmxlZGFvbnJkemxrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNjczNzMsImV4cCI6MjExMjk0MzM3M30.OBPgZeWQ8-9wiZlX05osXJGcPCmihH9oXDomWNegbqk";
const SESSION_KEY = "national-id-admin-session";
const STATUS_NAMES = ["Pending", "Processing", "Approved", "Denied", "More Information Needed"];
const REASONS = [
  "Photo not well taken - face not clear",
  "Photo not well taken - background not plain / white",
  "Photo not well taken - wearing hat / sunglasses / face covered",
  "Photo not well taken - too dark / too bright",
  "More information is needed",
  "Wrong / incomplete Place of Birth details",
  "Wrong / incomplete Place of Residence / Physical Address",
  "Phone number is not reachable / incorrect",
  "Date of Birth does not match / under 18 suspected",
  "Duplicate application - already registered",
  "Other (type reason)"
];

const loginView = document.querySelector("#login-view");
const dashboardView = document.querySelector("#dashboard-view");
const loginForm = document.querySelector("#login-form");
const loginError = document.querySelector("#login-error");
const logoutButton = document.querySelector("#logout-button");
const statsElement = document.querySelector("#stats");
const searchInput = document.querySelector("#search");
const statusFilter = document.querySelector("#status-filter");
const applicationsElement = document.querySelector("#applications");
const dashboardError = document.querySelector("#dashboard-error");
const detailsDialog = document.querySelector("#details-dialog");
const detailContent = document.querySelector("#detail-content");
const closeDialogButton = document.querySelector("#close-dialog");
const processingButton = document.querySelector("#processing-button");
const approveButton = document.querySelector("#approve-button");
const denyButton = document.querySelector("#deny-button");
const moreInfoButton = document.querySelector("#more-info-button");
const reasonPanel = document.querySelector("#reason-panel");
const reasonTitle = document.querySelector("#reason-title");
const reasonSelect = document.querySelector("#reason-select");
const messageField = document.querySelector("#message-field");
const customMessage = document.querySelector("#custom-message");
const actionError = document.querySelector("#action-error");
const submitActionButton = document.querySelector("#submit-action");

let session = null;
let applications = [];
let selectedApplication = null;
let selectedAction = "";

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = String(value ?? "");
  return element.innerHTML;
}

function statusKey(value) {
  const normalized = String(value || "Pending").trim().toLowerCase();
  if (normalized === "pending") return "Pending";
  if (normalized === "processing") return "Processing";
  if (normalized === "approved" || normalized === "ready for collection") return "Approved";
  if (normalized === "denied" || normalized === "rejected") return "Denied";
  if (normalized === "more information needed" || normalized === "more info") return "More Information Needed";
  return "Pending";
}

function statusClass(value) {
  const status = statusKey(value);
  if (status === "Processing") return "status-processing";
  if (status === "Approved") return "status-approved";
  if (status === "Denied") return "status-denied";
  if (status === "More Information Needed") return "status-more-info";
  return "status-pending";
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value || "Not available";
  return date.toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function formatBirthDate(value) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value || "Not available";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

function ageFromDate(value) {
  const birth = new Date(`${value}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return "Unknown";
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  if (today.getMonth() < birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age--;
  return age;
}

function saveSession(value) {
  session = value;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(value));
}

function clearSession() {
  session = null;
  sessionStorage.removeItem(SESSION_KEY);
}

function readSavedSession() {
  const saved = sessionStorage.getItem(SESSION_KEY);
  if (!saved) return null;
  try {
    return JSON.parse(saved);
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

function showLogin() {
  loginView.hidden = false;
  dashboardView.hidden = true;
  loginError.textContent = "";
}

function showDashboard() {
  loginView.hidden = true;
  dashboardView.hidden = false;
  dashboardError.textContent = "";
}

async function refreshSession(refreshToken) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ refresh_token: refreshToken })
  });
  if (!response.ok) throw new Error("Your admin session has expired. Please log in again.");
  const data = await response.json();
  saveSession({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000,
    user: data.user
  });
  return session;
}

async function validateSession() {
  const saved = readSavedSession();
  if (!saved?.access_token) return false;
  session = saved;
  if (saved.expires_at && saved.expires_at <= Date.now() + 30000) {
    await refreshSession(saved.refresh_token);
  }
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${session.access_token}`
    }
  });
  if (!response.ok) {
    await refreshSession(saved.refresh_token);
  }
  return true;
}

function authHeaders() {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${session.access_token}`,
    "Content-Type": "application/json"
  };
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginError.textContent = "";
  const button = loginForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email: document.querySelector("#login-email").value.trim(),
        password: document.querySelector("#login-password").value
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.msg || data.error_description || "Login failed.");
    saveSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Date.now() + data.expires_in * 1000,
      user: data.user
    });
    loginForm.reset();
    showDashboard();
    await loadApplications();
  } catch (error) {
    loginError.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

logoutButton.addEventListener("click", async () => {
  if (session?.access_token) {
    await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${session.access_token}`
      }
    });
  }
  clearSession();
  applications = [];
  selectedApplication = null;
  showLogin();
});

async function loadApplications() {
  dashboardError.textContent = "Loading applications...";
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/registrations?select=*&order=created_at.desc`, {
      headers: authHeaders()
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Unable to load applications (${response.status}): ${body}`);
    }
    applications = await response.json();
    dashboardError.textContent = "";
    renderStats();
    renderApplications();
  } catch (error) {
    dashboardError.textContent = error.message;
  }
}

function renderStats() {
  const counts = Object.fromEntries(STATUS_NAMES.map((name) => [name, 0]));
  applications.forEach((application) => counts[statusKey(application.status)]++);
  statsElement.innerHTML = [
    ["Total Applications", applications.length],
    ...STATUS_NAMES.map((name) => [name, counts[name]])
  ].map(([label, value]) => `
    <div class="stat"><strong>${value}</strong><span>${escapeHtml(label)}</span></div>
  `).join("");
}

function filteredApplications() {
  const query = searchInput.value.trim().toLowerCase();
  const filter = statusFilter.value;
  return applications.filter((application) => {
    const status = statusKey(application.status);
    if (filter !== "All" && status !== filter) return false;
    if (!query) return true;
    const searchable = [
      application.surname,
      application.other_names,
      application.phone,
      application.tracking_code,
      application.birth_district,
      application.residence_district,
      application.district,
      application.place_of_birth
    ].join(" ").toLowerCase();
    return searchable.includes(query);
  });
}

function renderApplications() {
  const filtered = filteredApplications();
  if (!filtered.length) {
    applicationsElement.innerHTML = '<div class="empty">No applications match this search.</div>';
    return;
  }
  applicationsElement.innerHTML = "";
  filtered.forEach((application) => {
    const card = document.createElement("article");
    card.className = "application-card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Open application for ${application.surname} ${application.other_names}`);
    const photo = application.photo_url
      ? `<img class="photo-thumb" src="${escapeHtml(application.photo_url)}" alt="Photo for ${escapeHtml(application.surname)}">`
      : '<div class="photo-thumb"></div>';
    card.innerHTML = `
      <div class="card-top">
        ${photo}
        <div class="card-name">
          <h2>${escapeHtml(`${application.surname || ""} ${application.other_names || ""}`.trim())}</h2>
          <span class="status-badge ${statusClass(application.status)}">${escapeHtml(statusKey(application.status))}</span>
        </div>
      </div>
      <div class="card-meta">
        <div><strong>Phone:</strong> ${escapeHtml(application.phone || "Not provided")}</div>
        <div><strong>Date of Birth / Age:</strong> ${escapeHtml(formatBirthDate(application.date_of_birth))} / ${escapeHtml(ageFromDate(application.date_of_birth))}</div>
        <div><strong>Tracking:</strong> ${escapeHtml(application.tracking_code || "Not available")}</div>
        <div><strong>Birth District:</strong> ${escapeHtml(application.birth_district || application.district || "Not provided")}</div>
        <div><strong>Residence District:</strong> ${escapeHtml(application.residence_district || "Not provided")}</div>
        <div><strong>Submitted:</strong> ${escapeHtml(formatDate(application.created_at))}</div>
      </div>
    `;
    const open = () => openDetails(application);
    card.addEventListener("click", open);
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        open();
      }
    });
    applicationsElement.append(card);
  });
}

searchInput.addEventListener("input", renderApplications);
statusFilter.addEventListener("change", renderApplications);

function detailItem(label, value) {
  return `<div class="detail-item"><strong>${escapeHtml(label)}</strong>${escapeHtml(value || "Not provided")}</div>`;
}

function openDetails(application) {
  selectedApplication = application;
  reasonPanel.hidden = true;
  actionError.textContent = "";
  const photo = application.photo_url
    ? `<img class="big-photo" src="${escapeHtml(application.photo_url)}" alt="Photo for ${escapeHtml(application.surname)}">`
    : '<div class="empty">Photo unavailable</div>';
  detailContent.innerHTML = `
    ${photo}
    <div class="detail-grid">
      ${detailItem("Full Name", `${application.surname || ""} ${application.other_names || ""}`.trim())}
      ${detailItem("Phone", application.phone)}
      ${detailItem("Date of Birth / Age", `${formatBirthDate(application.date_of_birth)} / ${ageFromDate(application.date_of_birth)}`)}
      ${detailItem("Gender", application.gender)}
      ${detailItem("Tracking Number", application.tracking_code)}
      ${detailItem("Date Submitted", formatDate(application.created_at))}
      ${detailItem("Current Status", statusKey(application.status))}
      ${detailItem("Birth District", application.birth_district || application.district)}
      ${detailItem("Birth County", application.birth_county)}
      ${detailItem("Birth Subcounty", application.birth_subcounty)}
      ${detailItem("Birth Village", application.birth_village || application.place_of_birth)}
      ${detailItem("Residence District", application.residence_district)}
      ${detailItem("Residence County", application.residence_county)}
      ${detailItem("Residence Subcounty", application.residence_subcounty)}
      ${detailItem("Residence Village", application.residence_village)}
      ${detailItem("Physical Address", application.physical_address)}
      ${detailItem("Admin Reason", application.admin_reason)}
      ${detailItem("Admin Message", application.admin_message)}
      ${detailItem("Reviewed At", formatDate(application.reviewed_at))}
    </div>
  `;
  updateActionAvailability();
  detailsDialog.showModal();
}

function updateActionAvailability() {
  const status = statusKey(selectedApplication?.status);
  processingButton.disabled = status !== "Pending";
  approveButton.disabled = status !== "Processing";
  denyButton.disabled = !["Pending", "Processing"].includes(status);
  moreInfoButton.disabled = !["Pending", "Processing"].includes(status);
}

closeDialogButton.addEventListener("click", () => detailsDialog.close());

function showReasonPanel(action) {
  selectedAction = action;
  reasonPanel.hidden = false;
  actionError.textContent = "";
  customMessage.value = "";
  messageField.hidden = true;
  reasonTitle.textContent = action === "Denied" ? "Deny / Reject Application" : "Request More Information";
  reasonSelect.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "-- Select Reason --";
  reasonSelect.append(placeholder);
  REASONS.forEach((reason) => {
    const option = document.createElement("option");
    option.value = reason;
    option.textContent = reason;
    reasonSelect.append(option);
  });
  reasonSelect.value = "";
  submitActionButton.textContent = action === "Denied" ? "Deny Application" : "Request More Information";
}

reasonSelect.addEventListener("change", () => {
  const custom = ["More information is needed", "Other (type reason)"].includes(reasonSelect.value);
  messageField.hidden = !custom;
  customMessage.required = custom;
});

processingButton.addEventListener("click", () => updateStatus({
  status: "Processing",
  admin_reason: null,
  admin_message: "Your application is now being processed by an officer. Please wait."
}));
approveButton.addEventListener("click", () => {
  const district = selectedApplication.residence_district;
  const message = district
    ? `Approved. Wait for the SMS message telling you when to pick your National ID at ${district} District Headquarters.`
    : "Approved. Wait for the message telling you when to pick it at your district headquarters.";
  updateStatus({
    status: "Approved",
    admin_reason: null,
    admin_message: message
  });
});
denyButton.addEventListener("click", () => showReasonPanel("Denied"));
moreInfoButton.addEventListener("click", () => showReasonPanel("More Information Needed"));

function defaultDenyMessage(reason) {
  if (reason === "Photo not well taken - face not clear") return "Please register again with a clear photo.";
  if (reason === "Photo not well taken - background not plain / white") return "Please register again with a plain or white background.";
  if (reason === "Photo not well taken - wearing hat / sunglasses / face covered") return "Please register again without a hat, sunglasses, or face covering.";
  if (reason === "Photo not well taken - too dark / too bright") return "Please register again with balanced lighting.";
  if (reason === "Wrong / incomplete Place of Birth details") return "Please correct your Place of Birth details and register again.";
  if (reason === "Wrong / incomplete Place of Residence / Physical Address") return "Please correct your Place of Residence and Physical Address and register again.";
  if (reason === "Phone number is not reachable / incorrect") return "Please provide a reachable and correct Uganda phone number.";
  if (reason === "Date of Birth does not match / under 18 suspected") return "Please confirm your Date of Birth and age before registering again.";
  if (reason === "Duplicate application - already registered") return "This application appears duplicated. Please check your existing registration.";
  return "Please correct your details and register again.";
}

submitActionButton.addEventListener("click", async () => {
  const reason = reasonSelect.value;
  const message = customMessage.value.trim();
  if (!reason) {
    actionError.textContent = "Please select a reason.";
    return;
  }
  const needsMessage = ["More information is needed", "Other (type reason)"].includes(reason);
  if (needsMessage && !message) {
    actionError.textContent = "Type message to citizen.";
    return;
  }
  const payload = {
    status: selectedAction,
    admin_reason: reason,
    admin_message: needsMessage ? message : (selectedAction === "Denied" ? defaultDenyMessage(reason) : reason)
  };
  await updateStatus(payload);
});

async function updateStatus(payload) {
  if (!selectedApplication) return;
  const button = selectedAction ? submitActionButton : null;
  if (button) button.disabled = true;
  actionError.textContent = "";
  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/registrations?id=eq.${encodeURIComponent(selectedApplication.id)}`,
      {
        method: "PATCH",
        headers: {
          ...authHeaders(),
          Prefer: "return=minimal"
        },
        body: JSON.stringify({
          ...payload,
          reviewed_at: new Date().toISOString(),
          reviewed_by: session.user.id
        })
      }
    );
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Unable to update application (${response.status}): ${body}`);
    }
    Object.assign(selectedApplication, payload, {
      reviewed_at: new Date().toISOString(),
      reviewed_by: session.user.id
    });
    const index = applications.findIndex((application) => application.id === selectedApplication.id);
    if (index >= 0) applications[index] = selectedApplication;
    reasonPanel.hidden = true;
    selectedAction = "";
    renderStats();
    renderApplications();
    detailsDialog.close();
    openDetails(selectedApplication);
  } catch (error) {
    actionError.textContent = error.message;
  } finally {
    if (button) button.disabled = false;
  }
}

async function initialize() {
  try {
    if (await validateSession()) {
      showDashboard();
      await loadApplications();
      return;
    }
  } catch {
    clearSession();
  }
  showLogin();
}

initialize();
