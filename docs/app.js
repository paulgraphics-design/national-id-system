const SUPABASE_URL = "https://uxwihwbefledaonrdzlk.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV4d2lod2JlZmxlZGFvbnJkemxrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNjczNzMsImV4cCI6MjExMjk0MzM3M30.OBPgZeWQ8-9wiZlX05osXJGcPCmihH9oXDomWNegbqk";

const form = document.querySelector("#registration-form");
const status = document.querySelector("#status");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  status.className = "";
  status.textContent = "Submitting...";

  const values = Object.fromEntries(new FormData(form));
  const payload = {
    full_name: values.full_name.trim(),
    nin: values.nin.trim(),
    dob: values.dob,
    phone: values.phone.trim(),
    district: values.district.trim()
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
    status.textContent = "Registration submitted successfully.";
    form.reset();
  } catch (error) {
    status.className = "error";
    status.textContent = `Submission failed: ${error.message}`;
  } finally {
    submitButton.disabled = false;
  }
});
