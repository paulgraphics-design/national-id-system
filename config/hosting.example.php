<?php
// Copy this file to config/hosting.php on the server and fill in the values
// from the hosting control panel. Never upload a copy containing placeholder values.
return [
    'app_env' => 'production',
    'app_base' => '', // Keep empty for a domain-root install; use '/folder' for a subfolder.
    'app_timezone' => 'Africa/Kampala',
    'db_host' => 'REPLACE_WITH_HOSTING_MYSQL_HOST',
    'db_name' => 'REPLACE_WITH_HOSTING_DATABASE_NAME',
    'db_user' => 'REPLACE_WITH_HOSTING_DATABASE_USERNAME',
    'db_pass' => 'REPLACE_WITH_HOSTING_DATABASE_PASSWORD',
    'tracking_pepper' => 'REPLACE_WITH_A_LONG_RANDOM_SECRET',
];
