/**
 * Hardened serverless email alert handler (Node 20+ / Vercel / Cloud Functions).
 *
 * Required environment variables:
 * - RESEND_API_KEY: Resend API secret key
 * - WEBHOOK_SECRET: Shared secret verified via `X-PulseFi-Secret` header
 * - ALLOWED_ORIGIN: Allowed frontend origin (e.g. "https://junirojr.github.io")
 * - SENDER_EMAIL: Verified sender address (e.g. "PulseFi <alerts@yourdomain.com>")
 */
export default async function sendEmailAlertHandler(request, response) {
  const allowedOrigin = process.env.ALLOWED_ORIGIN || 'https://junirojr.github.io';
  response.setHeader('Access-Control-Allow-Origin', allowedOrigin);
  response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-PulseFi-Secret');

  if (request.method === 'OPTIONS') {
    return response.status(204).end();
  }

  if (request.method !== 'POST') {
    return response.status(405).json({ error: 'Method not allowed' });
  }

  const expectedSecret = process.env.WEBHOOK_SECRET;
  const providedSecret = request.headers['x-pulsefi-secret'];
  const isAuthorized = Boolean(expectedSecret) && providedSecret === expectedSecret;
  if (!isAuthorized) {
    return response.status(401).json({ error: 'Unauthorized webhook request' });
  }

  const { to, subject, text } = request.body || {};
  const hasRequiredFields = Boolean(to) && Boolean(subject) && Boolean(text);
  if (!hasRequiredFields) {
    return response
      .status(400)
      .json({ error: 'Missing required fields: to, subject, text' });
  }

  const resendResponse = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.SENDER_EMAIL || 'PulseFi Alerts <alerts@example.com>',
      to: [to],
      subject,
      text,
    }),
  });

  if (!resendResponse.ok) {
    return response.status(502).json({ error: 'Upstream email provider error' });
  }

  return response.status(200).json({ ok: true });
}
