import { randomBytes, createHash } from 'node:crypto';
import { writeFile, mkdir } from 'node:fs/promises';

const key = `bg_${randomBytes(32).toString('base64url')}`;
const hash = createHash('sha256').update(key).digest('hex');
await mkdir('.data', { recursive: true });
// Never overwrite a saved credential or write secrets into the public export.
await writeFile(
  '.data/admin-credentials.txt',
  [
    'PRIVATE — keep this file outside GitHub and public uploads.',
    `Administrator sign-in key: ${key}`,
    `ADMIN_KEY_HASH=${hash}`,
    `IP_HASH_SALT=${randomBytes(32).toString('hex')}`,
    'Set the two values as encrypted Worker secrets, not plain text wrangler vars.',
  ].join('\n'),
  { flag: 'wx', mode: 0o600 },
);
console.log(
  'Private credentials saved to .data/admin-credentials.txt. Keep this file in your password manager. No credentials were printed.',
);
