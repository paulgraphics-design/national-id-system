# InfinityFree deployment

This app supports InfinityFree's PHP and MySQL hosting. InfinityFree provides its own MySQL hostname and credentials; the local XAMPP values (`127.0.0.1`, database `id_registration`, `root`) will not connect there. The host must be selected from the account's hosting control panel. InfinityFree states that its free hosting supports PHP and MySQL and accepts site uploads through FTP or its File Manager ([InfinityFree hosting](https://www.infinityfree.com/), [uploading a site](https://forum.infinityfree.com/t/how-to-migrate-your-website-to-infinityfree/49315), [MySQL connections](https://forum.infinityfree.com/t/how-to-connect-with-mysql/49340)).

## Before publishing

1. Create or activate the domain/subdomain in the InfinityFree account.
2. Create a MySQL database in the account control panel. Record its server hostname, database name, username, and password. Do not use `localhost` unless that exact value is shown by the hosting panel.
3. Import `database/infinityfree.sql` into the database selected in phpMyAdmin. That file has no `CREATE DATABASE` or `USE` statements because shared hosting creates the database for you.
4. Copy `config/hosting.example.php` to `config/hosting.php`, fill in the host-provided database values, and replace the pepper with a unique random secret. Keep `app_base` empty for a site at the domain root. The `hosting.php` file is deliberately excluded from the example deployment archive and must never be shared publicly.
5. Upload the project contents to the domain's `htdocs` directory using FTP or File Manager. Upload the contents directly so `index.php` is at the root of that `htdocs` directory. Do not upload local session files or applicant uploads. Do not upload the project's root `.htaccess`: this app does not need rewrite rules, and shared-host directives vary. Keep the small `.htaccess` deny files in `config` and private storage folders.
6. Ensure `storage/uploads`, `storage/sessions`, and `storage/logs` are writable by PHP. Keep the `.htaccess` files in `config` and those storage folders; they deny direct web access to private files.
7. Visit the HTTPS domain, create the first admin at `/admin/setup.php`, then sign in at `/admin/login.php`. Remove or restrict setup after confirming the account was created. Do not put real applicant data into a test site.

The app detects whether it is installed at the domain root or below a URL subfolder and builds internal links, redirects, and asset paths accordingly. You can override this with `app_base` in `hosting.php` or the `APP_BASE` environment variable.

## Deployment checks

- Verify the home page, stylesheet, JavaScript, registration, tracking, admin login, and private-photo endpoint load on the live HTTPS domain.
- Submit a non-sensitive test record and then remove it. Confirm the database insert, tracking lookup, and admin status updates work on the hosted database.
- Confirm that direct requests to `/storage/uploads/` and `/config/hosting.php` are denied or return no source contents.
- Check the provider's current PHP upload limit. The app accepts photos up to 5 MB. InfinityFree's support forum has described a 20 MB PHP request limit, but account-level file-size and server rules can change; keep app photos below 5 MB and verify on the target account ([upload limits](https://forum.infinityfree.com/t/file-size-and-upload-limits/49308)).

No credentials are included in this project. Publishing cannot be completed until the account's domain, FTP access, and hosted MySQL details are available. Never send passwords in ordinary chat; enter them into the private `config/hosting.php` file and transfer it over the account's authenticated file manager or FTP connection.
