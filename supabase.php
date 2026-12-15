<?php
$SUPABASE_URL = "https://uxwihwbefledaonrdzlk.supabase.co";
$SUPABASE_KEY = "sb_publishable_WPJHGizfykUz1mWpSxYLfg_pnouMiX6"

function saveToSupabase($data) {
    global $SUPABASE_URL, $SUPABASE_KEY;
    $ch = curl_init($SUPABASE_URL . "/rest/v1/registrations");
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        "apikey: $SUPABASE_KEY",
        "Authorization: Bearer $SUPABASE_KEY",
        "Content-Type: application/json",
        "Prefer: return=representation"
    ]);
    $res = curl_exec($ch);
    curl_close($ch);
    return $res;
}
?>