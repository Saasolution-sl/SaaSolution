import { execFileSync } from 'node:child_process';
const issues = [];
const env = process.env;
const supplied = key => Boolean(env[key]?.trim()) && !/replace-with|example\.com/i.test(env[key]);
for (const key of ['COMPANY_REGISTERED_ADDRESS','COMPANY_TAX_ID','COMPANY_REGISTRY_DETAILS'])
  if (!supplied(key)) issues.push(key + ': official company value required at build time.');
if (!supplied('MEDIA_NETWORK_SIGNING_SECRET') || env.MEDIA_NETWORK_SIGNING_SECRET.length < 32)
  issues.push('MEDIA_NETWORK_SIGNING_SECRET: set a stable random secret of at least 32 characters.');
if (!supplied('MEDIA_NETWORK_JOB_SECRET') || env.MEDIA_NETWORK_JOB_SECRET.length < 24)
  issues.push('MEDIA_NETWORK_JOB_SECRET: set a random scheduler secret of at least 24 characters.');
const sharedMail = ['MEDIA_NETWORK_N8N_MAIL_URL','MEDIA_NETWORK_N8N_SECRET'].every(supplied)
  || ['MEDIA_NETWORK_SMTP_HOST','MEDIA_NETWORK_SMTP_USER','MEDIA_NETWORK_SMTP_PASSWORD','MEDIA_NETWORK_FROM_EMAIL'].every(supplied);
if (!sharedMail) issues.push('Configure a real shared mail transport for signup and public enquiries.');
if (!supplied('MEDIA_NETWORK_DATABASE_URL') && !supplied('MEDIA_NETWORK_DATA_DIR'))
  issues.push('Configure PostgreSQL or a persistent single-instance data directory.');
if (!supplied('MEDIA_NETWORK_CLAMD_HOST')) issues.push('Configure ClamAV before accepting creative uploads.');
if (!supplied('MEDIA_NETWORK_PUBLIC_URL') || !/^https:\/\//.test(env.MEDIA_NETWORK_PUBLIC_URL || ''))
  issues.push('MEDIA_NETWORK_PUBLIC_URL must identify the HTTPS production host.');
if (env.MEDIA_MARKETPLACE_MODE === 'sandbox') issues.push('Marketplace is in sandbox mode; use off until live payments are verified.');
let credentials;
try { credentials = JSON.parse(env.MEDIA_NETWORK_CREDENTIALS || '[]'); } catch { credentials = []; }
if (!Array.isArray(credentials) || !credentials.length) issues.push('Provision scoped staff credentials before launch.');
try {
  const changes = execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim();
  if (changes) issues.push('Working tree has uncommitted changes. Review and commit the intended release.');
  console.log('Configured repository:', execFileSync('git',['remote','get-url','origin'],{encoding:'utf8'}).trim());
} catch { issues.push('Unable to verify the release checkout and repository.'); }
if (issues.length) {
  console.error('Release is NOT ready:\n' + issues.map(value => '- ' + value).join('\n'));
  process.exitCode = 1;
} else {
  console.log('Configuration checks passed. Still verify delivery, restore, scheduled jobs and external services on the target host.');
}

