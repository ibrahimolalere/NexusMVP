import { defineConfig, loadEnv } from 'vite';

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) {
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function extractJsonObject(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    // Continue and try to extract a JSON object block.
  }

  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  const raw = text.slice(start, end + 1);
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function buildFactCheckPayload(text, type) {
  return {
    model: process.env.OPENAI_FACTCHECK_MODEL || 'gpt-4o-mini',
    temperature: 0.1,
    messages: [
      {
        role: 'system',
        content: [
          'You are Smart Squid, an objective fact checker for debate arguments.',
          'Return only valid JSON, no markdown, with exact keys:',
          'verdict, summary, facts, needsPanel.',
          'Rules:',
          '- verdict must be one of: supported, disputed, caution, insufficient.',
          '- summary must be concise (max 28 words).',
          '- facts must be an array of short factual bullet strings (0-3 items).',
          '- needsPanel should be true when users should see extra fact-check context.',
          '- If uncertain, use caution.',
          '- Never invent citations.'
        ].join(' ')
      },
      {
        role: 'user',
        content: JSON.stringify({
          contributionType: type || 'text',
          contributionText: text
        })
      }
    ]
  };
}

function normalizeResult(raw) {
  const verdictSet = new Set(['supported', 'disputed', 'caution', 'insufficient']);
  const verdict = verdictSet.has(raw?.verdict) ? raw.verdict : 'insufficient';
  const summary = String(raw?.summary || '').trim() || 'No fact-check summary available.';
  const facts = Array.isArray(raw?.facts)
    ? raw.facts.map((item) => String(item || '').trim()).filter(Boolean).slice(0, 3)
    : [];
  const needsPanel = typeof raw?.needsPanel === 'boolean'
    ? raw.needsPanel
    : (verdict === 'disputed' || verdict === 'caution' || verdict === 'insufficient');
  return { verdict, summary, facts, needsPanel };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiKey = env.OPENAI_API_KEY || env.VITE_OPENAI_API_KEY || '';

  return {
    plugins: [
      {
        name: 'smart-squid-openai-endpoint',
        configureServer(server) {
          server.middlewares.use('/api/fact-check', async (req, res, next) => {
            if (req.method !== 'POST') return next();

            res.setHeader('Content-Type', 'application/json');

            if (!apiKey) {
              res.statusCode = 503;
              res.end(JSON.stringify({ error: 'Missing OPENAI_API_KEY on server.' }));
              return;
            }

            try {
              const body = await readJsonBody(req);
              const text = String(body?.text || '').trim();
              const type = String(body?.type || 'text');

              if (!text) {
                res.statusCode = 200;
                res.end(JSON.stringify({
                  verdict: 'insufficient',
                  summary: 'No checkable claim found.',
                  facts: [],
                  needsPanel: false
                }));
                return;
              }

              const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${apiKey}`
                },
                body: JSON.stringify(buildFactCheckPayload(text, type))
              });

              if (!openaiRes.ok) {
                const errText = await openaiRes.text();
                res.statusCode = 502;
                res.end(JSON.stringify({ error: `OpenAI request failed: ${errText}` }));
                return;
              }

              const openaiJson = await openaiRes.json();
              const modelText = openaiJson?.choices?.[0]?.message?.content || '';
              const parsed = extractJsonObject(modelText);
              const normalized = normalizeResult(parsed);

              res.statusCode = 200;
              res.end(JSON.stringify(normalized));
            } catch (error) {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: error?.message || 'Fact-check endpoint failed.' }));
            }
          });
        }
      }
    ]
  };
});

