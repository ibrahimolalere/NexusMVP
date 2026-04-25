import { WebSocketServer } from 'ws';

const port = Number(process.env.PORT || 8787);
const wss = new WebSocketServer({ port });

const apiKey = process.env.OPENAI_API_KEY || process.env.VITE_OPENAI_API_KEY || '';

let idCounter = 1;
const clients = new Map();

function broadcast(message, exceptId = null) {
  const payload = JSON.stringify(message);
  clients.forEach((client, id) => {
    if (id === exceptId) return;
    if (client.ws.readyState === 1) client.ws.send(payload);
  });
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

async function performFactCheck(text, type) {
  if (!apiKey) return { error: 'Missing OPENAI_API_KEY on server.' };
  if (!text) return { verdict: 'insufficient', summary: 'No checkable claim found.', facts: [], needsPanel: false };

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(buildFactCheckPayload(text, type))
    });

    if (!response.ok) {
      const errText = await response.text();
      return { error: `OpenAI request failed: ${errText}` };
    }

    const data = await response.json();
    const modelText = data?.choices?.[0]?.message?.content || '';
    const parsed = extractJsonObject(modelText);
    return normalizeResult(parsed);
  } catch (error) {
    return { error: error?.message || 'Fact-check failed.' };
  }
}

wss.on('connection', (ws) => {
  const id = `u${idCounter++}`;
  clients.set(id, {
    ws,
    username: `Guest-${id.slice(1)}`,
    state: null,
    contribution: null
  });

  ws.send(JSON.stringify({
    type: 'welcome',
    id,
    peers: Array.from(clients.entries())
      .filter(([peerId]) => peerId !== id)
      .map(([peerId, peer]) => ({
        id: peerId,
        username: peer.username,
        state: peer.state,
        contribution: peer.contribution
      }))
  }));

  ws.on('message', async (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    const client = clients.get(id);
    if (!client) return;

    if (msg.type === 'join') {
      client.username = String(msg.username || client.username);
      broadcast({ type: 'peer-join', id, username: client.username }, id);
      return;
    }

    if (msg.type === 'state') {
      client.state = msg.state;
      broadcast({ type: 'peer-state', id, username: client.username, state: client.state }, id);
    }

    if (msg.type === 'contribution') {
      client.contribution = msg.contribution || null;
      broadcast({ type: 'peer-contribution', id, username: client.username, contribution: client.contribution }, id);
    }

    if (msg.type === 'fact-check-request') {
      const result = await performFactCheck(msg.text, msg.contributionType);
      ws.send(JSON.stringify({
        type: 'fact-check-response',
        requestId: msg.requestId,
        result
      }));
    }
  });

  ws.on('close', () => {
    clients.delete(id);
    broadcast({ type: 'peer-leave', id });
  });
});

console.log(`Multiplayer server running on ws://localhost:${port}`);
if (!apiKey) console.warn('Warning: OPENAI_API_KEY is not set. Fact-checking will be disabled.');
