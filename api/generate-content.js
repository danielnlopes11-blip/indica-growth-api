// api/generate-content.js
// Endpoint de geração de conteúdo do Indica.AI Growth Center
// Mesmo padrão do indica-diarios-api: CORS + x-app-token + ANTHROPIC_API_KEY em env
//
// Deploy: colocar este arquivo em api/generate-content.js num projeto Vercel
// Env vars (Production): ANTHROPIC_API_KEY, APP_TOKEN (opcional, mas recomendado)
//
// Contrato: POST JSON { "prompt": "..." }  →  200 { "text": "..." }

export default async function handler(req, res) {
  // ── CORS ──
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-app-token');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Use POST' });
  }

  // ── Autenticação simples por token de app ──
  const expected = process.env.APP_TOKEN;
  if (expected) {
    const got = req.headers['x-app-token'];
    if (got !== expected) {
      return res.status(401).json({ error: 'Token inválido' });
    }
  }

  const { prompt } = req.body || {};
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Campo "prompt" obrigatório' });
  }
  if (prompt.length > 8000) {
    return res.status(400).json({ error: 'Prompt muito longo' });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'ANTHROPIC_API_KEY não configurada no ambiente' });
  }

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!r.ok) {
      const errBody = await r.text();
      console.error('Anthropic API error:', r.status, errBody);
      return res.status(502).json({ error: 'Falha na API de IA (' + r.status + ')' });
    }

    const data = await r.json();
    const text = (data.content || [])
      .map((b) => (b.type === 'text' ? b.text : ''))
      .filter(Boolean)
      .join('\n')
      .trim();

    return res.status(200).json({ text });
  } catch (e) {
    console.error('generate-content error:', e);
    return res.status(500).json({ error: 'Erro interno: ' + e.message });
  }
}
