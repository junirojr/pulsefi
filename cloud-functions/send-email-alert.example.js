/**
 * Exemplo de Cloud Function / Edge Function (Node 20+ / Cloudflare Worker / Vercel)
 * para receber o POST do PulseFi e enviar o resumo por e-mail via Resend API.
 *
 * Variável de ambiente necessária no servidor: RESEND_API_KEY
 */
export default async function handler(req, res) {
  // CORS básico para GitHub Pages
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { to, subject, text } = req.body || {};
  if (!to || !subject || !text) {
    return res.status(400).json({ error: 'Missing required fields: to, subject, text' });
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'PulseFi Alertas <alertas@seudominio.com>',
      to: [to],
      subject,
      text,
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    return res.status(502).json({ error: 'Failed to send email', detail });
  }

  return res.status(200).json({ ok: true });
}
