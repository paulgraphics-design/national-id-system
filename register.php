<?php
require_once __DIR__.'/includes/functions.php';
require_once__DIR__ . '/supabase.php';
if ($_SERVER['REQUEST_METHOD']==='POST') {
 csrf_check();
 $fields=['full_name','date_of_birth','gender','place_of_birth','nationality','residential_address','district','phone'];
 $v=[]; foreach($fields as $f) $v[$f]=trim((string)($_POST[$f]??''));
 $email=trim((string)($_POST['email']??''));
 $errors=[];
 foreach($fields as $f) if($v[$f]==='') $errors[]='Complete all required fields.';
 $limits=['full_name'=>180,'date_of_birth'=>10,'gender'=>24,'place_of_birth'=>180,'nationality'=>100,'residential_address'=>255,'district'=>120,'phone'=>40];
 foreach($limits as $f=>$limit) if(text_length($v[$f])>$limit) $errors[]='One or more fields exceed the allowed length.';
 if(text_length($email)>190 || (!filter_var($email,FILTER_VALIDATE_EMAIL) && $email!=='')) $errors[]='Enter a valid email address no longer than 190 characters.';
 if(!in_array($v['gender'],['female','male','other','prefer_not_to_say'],true)) $errors[]='Choose a valid gender option.';
 $dob=DateTime::createFromFormat('Y-m-d',$v['date_of_birth']); if(!$dob || $dob->format('Y-m-d')!==$v['date_of_birth'] || $dob>new DateTime('today')) $errors[]='Enter a valid date of birth.';
 if(empty($_POST['consent'])) $errors[]='Please acknowledge the privacy and pre-registration notice.';
 [$photoOk,$photoType]=isset($_FILES['photo'])?verify_photo($_FILES['photo']):[false,'Choose a photograph to continue.']; if(!$photoOk)$errors[]=$photoType;
 if($errors){flash('error',implode(' ',$errors));redirect('register.php');}
 $photo=$_FILES['photo']; $img=getimagesize($photo['tmp_name']); $stored=bin2hex(random_bytes(24)).'.'.$photoType; $target=UPLOAD_DIR.DIRECTORY_SEPARATOR.$stored;
 if(!move_uploaded_file($photo['tmp_name'],$target)){flash('error','The photograph could not be saved. Please try again.');redirect('register.php');}
 $pdo=db();
 try{
  $pdo->beginTransaction();
  $lock=$pdo->query("SELECT setting_value FROM settings WHERE setting_key='next_queue_number' FOR UPDATE")->fetchColumn();
  $queue=(int)$lock; if($queue<1)$queue=1;
  $pdo->prepare("UPDATE settings SET setting_value=? WHERE setting_key='next_queue_number'")->execute([(string)($queue+1)]);
  $ref='APP-'.date('Y').'-'.str_pad((string)$queue,6,'0',STR_PAD_LEFT);
  $code=strtoupper(substr(bin2hex(random_bytes(2)),0,4).'-'.substr(bin2hex(random_bytes(2)),0,4).'-'.substr(bin2hex(random_bytes(2)),0,4));
  $hash=hash_hmac('sha256',$code,TRACKING_PEPPER);
  $stmt=$pdo->prepare('INSERT INTO applications(reference_number,queue_number,tracking_hash,full_name,date_of_birth,gender,place_of_birth,nationality,residential_address,district,phone,email,consent_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,NOW())');
  $stmt->execute([$ref,$queue,$hash,$v['full_name'],$v['date_of_birth'],$v['gender'],$v['place_of_birth'],$v['nationality'],$v['residential_address'],$v['district'],$v['phone'],$email?:null]);
  $id=(int)$pdo->lastInsertId();
  $pdo->prepare('INSERT INTO photos(application_id,stored_name,mime_type,byte_size,width,height) VALUES(?,?,?,?,?,?)')->execute([$id,$stored,image_type_to_mime($img[2]),$photo['size'],$img[0],$img[1]]);
  $pdo->prepare("INSERT INTO status_history(application_id,old_status,new_status,message) VALUES(?,NULL,'pending','Your pre-registration was received and is waiting for review.')")->execute([$id]);
  $pdo->commit();
  saveToSupabase([
  'reference_number' => $ref,
  'queue_number' => $queue,
  'full_name' => $v['full_name'] ?? null,
  'date_of_birth' => $v['date_of_birth'] ?? null,
  'gender' => $v['gender'] ?? null,
  'place_of_birth' => $v['place_of_birth'] ?? null,
  'email' => $v['email'] ?? null,
  'status' => 'Pending'
]); $_SESSION['receipt']=['reference'=>$ref,'queue'=>$queue,'code'=>$code,'name'=>$v['full_name'],'date'=>date('Y-m-d H:i:s')]; redirect('receipt.php');
 }catch(Throwable $e){if($pdo->inTransaction())$pdo->rollBack();@unlink($target);error_log((string)$e);flash('error','We could not save your application. Please try again later.');redirect('register.php');}
}
$pageTitle='New pre-registration';require __DIR__.'/includes/header.php';
?>
<div class="form-wrap"><div class="form-card"><div class="form-intro"><span class="eyebrow">Applicant portal</span><h1>New pre-registration</h1><p>Provide the information below for an independent preliminary review. This is not official national ID registration and does not submit an application to NIRA.</p><div class="pill-note">Your details and photograph are stored for review. Submit only if you have authorization to provide these details and agree to the privacy notice. Face detection and official identity checks are not performed.</div></div>
<form method="post" enctype="multipart/form-data"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><div class="form-grid">
<div class="field full"><label for="full_name">Applicant’s full name *</label><input id="full_name" name="full_name" required maxlength="180" autocomplete="name" value="<?= e($_POST['full_name']??'') ?>"></div>
<div class="field"><label for="date_of_birth">Date of birth *</label><input type="date" id="date_of_birth" name="date_of_birth" required max="<?= date('Y-m-d') ?>"></div>
<div class="field"><label for="gender">Gender *</label><select id="gender" name="gender" required><option value="">Choose</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></select></div>
<div class="field"><label for="place_of_birth">Place of birth *</label><input id="place_of_birth" name="place_of_birth" required maxlength="180"></div><div class="field"><label for="nationality">Nationality *</label><input id="nationality" name="nationality" required maxlength="100" value="Ugandan"></div>
<div class="field full"><label for="residential_address">Residential address *</label><textarea id="residential_address" name="residential_address" required maxlength="255"></textarea></div>
<div class="field"><label for="district">District *</label><input id="district" name="district" required maxlength="120"></div><div class="field"><label for="phone">Phone number *</label><input id="phone" name="phone" type="tel" required maxlength="40" autocomplete="tel"></div>
<div class="field full"><label for="email">Email address (optional)</label><input id="email" name="email" type="email" maxlength="190" autocomplete="email"></div>
<div class="field full"><label>Applicant photograph *</label><div class="photo-box"><p class="help">JPEG, PNG or WebP; maximum 5 MB; at least 300 × 300 pixels. Choose a clear, recent photo. Automated checks do not confirm identity or authenticity.</p><input type="file" id="photo" name="photo" accept="image/jpeg,image/png,image/webp" required><img class="photo-preview" id="photo-preview" alt="Photograph preview"><div class="actions"><button class="btn btn-outline" type="button" id="start-camera">Use camera</button><button class="btn btn-outline" type="button" id="capture" style="display:none">Capture photo</button><button class="btn btn-outline" type="button" id="stop-camera" style="display:none">Close camera</button><button class="btn btn-outline" type="button" id="remove-photo">Remove photo</button></div><video class="camera" id="camera" playsinline></video><canvas id="capture-canvas" hidden></canvas><div class="help">Camera access requires HTTPS or localhost and your permission. If unavailable, upload a photo.</div></div></div>
<div class="field full"><label class="checkline"><input type="checkbox" name="consent" value="1" required><span>I confirm I am authorized to provide this information. I understand this is an independent pre-registration service, not official NIRA registration, and agree to the privacy and retention terms described here. *</span></label></div>
<div class="field full"><button class="btn btn-primary" type="submit" data-confirm="Submit this pre-registration? Check that the details and photograph are correct.">Review and submit application →</button></div>
</div></form></div></div><?php require __DIR__.'/includes/footer.php'; ?>
