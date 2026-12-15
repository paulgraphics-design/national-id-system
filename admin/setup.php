<?php
require_once __DIR__.'/../includes/functions.php';
$count=(int)db()->query('SELECT COUNT(*) FROM admins')->fetchColumn();
if($count>0){http_response_code(403);exit('Administrator setup has already been completed.');}
if($_SERVER['REQUEST_METHOD']==='POST'){
 csrf_check(); if(rate_limited('admin-setup-'.client_ip(),5,900)){flash('error','Too many attempts. Try again later.');redirect('admin/setup.php');}
 $name=trim((string)($_POST['full_name']??''));$email=strtolower(trim((string)($_POST['email']??'')));$password=(string)($_POST['password']??'');$confirm=(string)($_POST['confirm_password']??'');
 if(strlen($name)<2||!filter_var($email,FILTER_VALIDATE_EMAIL)||strlen($password)<12||$password!==$confirm){flash('error','Enter a name, valid email, and matching password of at least 12 characters.');redirect('admin/setup.php');}
 $stmt=db()->prepare('INSERT INTO admins(full_name,email,password_hash) VALUES(?,?,?)');$stmt->execute([$name,$email,password_hash($password,PASSWORD_DEFAULT)]);flash('success','Administrator created. Sign in using your new credentials.');redirect('admin/login.php');
}
$pageTitle='Administrator setup';require __DIR__.'/../includes/header.php'; ?>
<div class="form-wrap"><div class="form-card"><span class="eyebrow">One-time setup</span><h1>Create first administrator</h1><p class="muted">This page is available only until an administrator account exists. Do not share the setup page publicly.</p><form method="post"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><div class="form-grid"><div class="field full"><label>Full name</label><input name="full_name" required maxlength="160"></div><div class="field full"><label>Email</label><input type="email" name="email" required maxlength="190"></div><div class="field"><label>Password (12+ characters)</label><input type="password" name="password" required minlength="12" autocomplete="new-password"></div><div class="field"><label>Confirm password</label><input type="password" name="confirm_password" required minlength="12" autocomplete="new-password"></div><div class="field full"><button class="btn btn-primary">Create administrator</button></div></div></form></div></div><?php require __DIR__.'/../includes/footer.php'; ?>
