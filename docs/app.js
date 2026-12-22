const SUPABASE_URL = "https://uxwihwbefledaonrdzlk.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV4d2lod2JlZmxlZGFvbnJkemxrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNjczNzMsImV4cCI6MjExMjk0MzM3M30.OBPgZeWQ8-9wiZlX05osXJGcPCmihH9oXDomWNegbqk";

const form = document.querySelector("#registration-form");
const status = document.querySelector("#status");

function createReference() {
  const random = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase();
  return `APP-${new Date().getFullYear()}-${random.padStart(6, "0").slice(-6)}`;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  status.className = "";
  status.textContent = "Submitting...";

  const values = Object.fromEntries(new FormData(form));
  const payload = {
    reference_number: createReference(),
    queue_number: Date.now(),
    full_name: values.full_name.trim(),
    date_of_birth: values.date_of_birth,
    gender: values.gender,
    place_of_birth: values.place_of_birth.trim(),
    email: values.email.trim() || null,
    status: "Pending"
  };

  try {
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
      throw new Error(`Supabase returned ${response.status}: ${body}`);
    }

    status.className = "success";
    status.textContent = `Registration submitted. Reference: ${payload.reference_number}`;
    form.reset();
  } catch (error) {
    status.className = "error";
    status.textContent = `Submission failed: ${error.message}`;
  } finally {
    submitButton.disabled = false;
  }
});
