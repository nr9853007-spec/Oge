const crypto = require('node:crypto');

function verifyTelegramInitData(initData, botToken, maxAgeSeconds = 86400) {
  if (!initData || !botToken) return null;
  let params;
  try { params = new URLSearchParams(initData); } catch { return null; }
  const receivedHash = params.get('hash');
  const authDate = Number(params.get('auth_date'));
  if (!receivedHash || !Number.isInteger(authDate)) return null;
  const now = Math.floor(Date.now() / 1000);
  if (authDate > now + 60 || now - authDate > maxAgeSeconds) return null;

  params.delete('hash');
  params.delete('signature');
  const dataCheckString = [...params.entries()]
    .sort(([a],[b]) => a.localeCompare(b))
    .map(([key,value]) => key + '=' + value).join('\n');
  const secretKey = crypto.createHmac('sha256','WebAppData').update(botToken).digest();
  const calculatedHash = crypto.createHmac('sha256',secretKey).update(dataCheckString).digest('hex');
  const a = Buffer.from(calculatedHash,'hex');
  const b = Buffer.from(receivedHash,'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a,b)) return null;

  try {
    const user = JSON.parse(params.get('user') || 'null');
    if (!user || !Number.isSafeInteger(Number(user.id))) return null;
    return { id:String(user.id), first_name:String(user.first_name || ''), username:user.username ? String(user.username) : null };
  } catch { return null; }
}
module.exports = { verifyTelegramInitData };
