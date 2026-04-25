function normalizeText(contribution) {
  if (!contribution) return '';
  if (contribution.type === 'text') return String(contribution.text || '').trim();
  if (contribution.type === 'audio') return String(contribution.transcript || '').trim();
  return '';
}

function fallbackResult(contribution, reason = '') {
  const isAudio = contribution?.type === 'audio';
  const hasTranscript = Boolean(normalizeText(contribution));
  if (isAudio && !hasTranscript) {
    return {
      verdict: 'insufficient',
      summary: 'No transcript available for this voice note. Smart Squid needs text to fact-check.',
      facts: [],
      needsPanel: true
    };
  }

  return {
    verdict: 'caution',
    summary: reason
      ? `Smart Squid could not reach the API: ${reason}`
      : 'Smart Squid API unavailable. Verify claim with trusted sources.',
    facts: ['Try again in a moment or check primary sources manually.'],
    needsPanel: true
  };
}

function buildFactCheckPayload(text, type) {
  return {
    model: import.meta.env.VITE_OPENAI_FACTCHECK_MODEL || 'gpt-4o-mini',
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

function extractJsonObject(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch { }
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

export async function factCheckContribution(contribution, multiplayer) {
  const text = normalizeText(contribution);
  if (!text) return fallbackResult(contribution);

  // 1. Try Multiplayer Server (Safest for Surge deployment)
  if (multiplayer && multiplayer.connected && multiplayer.transport === 'ws') {
    try {
      const result = await multiplayer.factCheck(text, contribution?.type || 'text');
      if (result && !result.error) return result;
      if (result?.error) console.warn('Multiplayer fact-check error:', result.error);
    } catch (e) {
      console.warn('Multiplayer fact-check failed:', e);
    }
  }

  // 2. Try Local /api/ (Vite dev server)
  try {
    const response = await fetch('/api/fact-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        type: contribution?.type || 'text'
      })
    });
    if (response.ok) return await response.json();
  } catch (e) {
    // Ignore and fallback
  }

  // 3. Last Resort: Direct OpenAI call (May fail due to CORS or missing key)
  const apiKey = import.meta.env.VITE_OPENAI_API_KEY;
  if (!apiKey) return fallbackResult(contribution, 'Missing AI API Key.');

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(buildFactCheckPayload(text, contribution?.type || 'text'))
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return fallbackResult(contribution, err?.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    const modelText = data?.choices?.[0]?.message?.content || '';
    const parsed = extractJsonObject(modelText);
    return normalizeResult(parsed);
  } catch (error) {
    return fallbackResult(contribution, error?.message || 'Network error');
  }
}
