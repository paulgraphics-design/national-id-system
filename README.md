# ID Registration & Tracking System

Independent ID pre-registration assistance platform built for PHP 8+, MySQL, and Apache/XAMPP. It is **not affiliated with, endorsed by, or integrated with NIRA or the Government of Uganda**. The app does not issue IDs or submit government applications.

## Features

- Responsive public home, about, contact, registration, receipt, and tracking pages.
- Registration with server-side validation, consent, secure tracking-code hash, random photo filename, private photo storage, reference and transaction-safe queue number.
- Photo upload and in-browser camera capture, preview, retake/replace, detected MIME, basic file structure, size and dimension checks.
- Tracking with code-only lookup, session throttling, status timeline, feedback, and evidence requests.
- Admin first-user setup, password-hashed login, session regeneration, login throttling, dashboard statistics, application search/filter, photo review, decisions, evidence requests, external-process confirmation, and audit records.
- MySQL schema with foreign keys and indexes.

## XAMPP setup

1. Copy this folder into `C:\xampp\htdocs\id_registration` (or configure Apache to serve this folder). Keep `storage` outside the public web root for production; for this local layout, the directory has Apache deny rules.
2. Start **Apache** and **MySQL** in the XAMPP Control Panel.
3. Open phpMyAdmin at `http://localhost/phpmyadmin`, import `database/database.sql`, and confirm the `id_registration` database exists. In PowerShell, you can also run `Get-Content -Raw database\database.sql | & 'C:\xampp\mysql\bin\mysql.exe' -u root`. If your MySQL root has a password, supply it securely with your local client configuration.
4. Configure environment variables for hosting, or create `config/hosting.php` from `config/hosting.example.php` and enter the private database settings. For production set a strong private `TRACKING_PEPPER`; never use the development fallback. Set `APP_ENV=production` and `APP_TIMEZONE`. `APP_BASE` is detected from the request path by default; set it explicitly only when the app is behind a custom subfolder/proxy path.
5. Ensure PHP extensions `pdo_mysql` and `fileinfo` are enabled. The app needs write access to `storage/uploads`, `storage/sessions`, and `storage/logs`.
6. Visit `http://localhost/id_registration/`. Create the initial administrator at `http://localhost/id_registration/admin/setup.php`; setup becomes unavailable after the first admin is created. Sign in at `/admin/login.php`.

## Admin use

Reviewers can search/filter applications, inspect submitted data and private photos, record a photo review, approve preliminary review, reject with a required explanation, request corrections/evidence with required instructions, and add applicant-visible messages. Status `submitted` and `processing` require a reference and confirmation date and must only be recorded with genuine authorized external evidence. They are not simulated by approval.

## Privacy, deployment, and limitations

- Do not collect real applicants' data until the operator establishes legal authority, an appropriate lawful basis, privacy notice, retention/deletion policy, and applicable data-protection compliance.
- Before production, move `storage` above/outside the document root, use HTTPS, configure least-privilege database credentials, set `TRACKING_PEPPER`, restrict administrator creation, configure backups and deletion jobs, and review hosting/session settings.
- The implementation checks supported formats using detected MIME, basic JPEG/PNG/WebP structure, dimensions from 300 by 300 up to 8000 by 8000 pixels (25 megapixels maximum), and a 5 MB file limit. Full pixel decoding, face detection, authenticity checks, and reliable blur/lighting classification are unavailable with the current PHP extensions. Human administrators must review photo suitability; no application is automatically rejected by a photo algorithm.
- Evidence requests can be viewed by the applicant. When a correction is requested, the applicant can securely submit corrected profile details, an optional replacement photo, and a response note using their tracked session.
- Email/SMTP is not configured. No credentials are hard-coded. Configure a provider and secure secret storage before enabling notifications.
- No external government integration exists. This application cannot attest to official submission or processing.
- Contact details must be configured by the operator before launch.

## Verification

Run PHP syntax checks from PowerShell:

```powershell
Get-ChildItem -Recurse -Filter *.php | ForEach-Object { & C:\xampp\php\php.exe -l $_.FullName }
```

The end-to-end local workflow was exercised against XAMPP MySQL using a temporary test applicant: registration and photo storage, receipt/reference and tracking code, tracking, admin setup/sign-in, listing, correction request and applicant response, rejection reason display, approval, audit logging, and authorized/unauthorized photo access. Temporary applicant, administrator, and photo records were removed. Audit action entries remain by design as history records, with deleted application/admin foreign keys set to null. PHP and JavaScript syntax checks pass. Camera capture and real-device mobile permissions require a browser on HTTPS or localhost and were not exercised by this server-side workflow. The web app URL is `http://localhost/id_registration/` when deployed as described above.
