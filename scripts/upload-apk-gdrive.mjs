import fs from 'node:fs';
import crypto from 'node:crypto';

const saJson = process.env.SA_JSON;
const fileId = process.env.DRIVE_FILE_ID;
if (!saJson || !fileId) {
  console.log('GDRIVE_SERVICE_ACCOUNT_JSON not set; skipping Google Drive upload.');
  process.exit(0);
}

const sa = JSON.parse(saJson);
const now = Math.floor(Date.now() / 1000);
const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
  iss: sa.client_email,
  scope: 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive',
  aud: 'https://oauth2.googleapis.com/token',
  iat: now,
  exp: now + 3600,
})}`;
const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(sa.private_key, 'base64url');

const tokRes = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: `${unsigned}.${sig}`,
  }),
});
const tok = await tokRes.json();
if (!tok.access_token) throw new Error(`Auth failed: ${JSON.stringify(tok)}`);

const apk = fs.readFileSync('android/app/build/outputs/apk/debug/sanctuaryvoicetest.apk');
const upRes = await fetch(
  `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`,
  {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${tok.access_token}`,
      'Content-Type': 'application/vnd.android.package-archive',
    },
    body: apk,
  },
);
if (!upRes.ok) throw new Error(`Drive upload failed: ${upRes.status} ${await upRes.text()}`);
console.log('Updated Google Drive APK:', fileId);
