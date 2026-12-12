import Server from 'bare-server-node';
import http from 'http';
import nodeStatic from 'node-static';

const bare = new Server('/bare/', '');
const serve = new nodeStatic.Server('Site/');
const server = http.createServer();
const rateLimits = new Map();

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
async function readBody(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 30000) throw new Error('Request is too large.');
  }
  return JSON.parse(raw || '{}');
}
async function handleChat(req, res) {
  const ip = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = rateLimits.get(ip) || { start: now, count: 0 };
  if (now - entry.start > 60_000) { entry.start = now; entry.count = 0; }
  entry.count += 1;
  rateLimits.set(ip, entry);
  if (entry.count > 20) return send(res, 429, { error: 'Too many messages. Please wait a minute and try again.' });
  if (!process.env.OPENAI_API_KEY) return send(res, 503, { error: 'Unkown AI is not configured yet. Add OPENAI_API_KEY to the server environment.' });
  let body;
  try { body = await readBody(req); } catch { return send(res, 400, { error: 'Please send a valid message.' }); }
  const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  const input = messages
    .filter(m => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
    .map(m => ({ role: m.role, content: m.content.slice(0, 6000) }));
  if (!input.length || input[input.length - 1].role !== 'user') return send(res, 400, { error: 'Enter a message first.' });
  try {
    const upstream = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + process.env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
        instructions: 'You are Unkown AI, a helpful assistant inside the Unkown browser and gaming hub. Be clear, friendly, and concise. Never ask for passwords, API keys, or sensitive personal information.',
        input
      })
    });
    const data = await upstream.json();
    if (!upstream.ok) {
      const message = data?.error?.message || 'The AI provider returned an error.';
      return send(res, upstream.status === 429 ? 429 : 502, { error: message });
    }
    const reply = data.output_text || (data.output || []).flatMap(item => item.content || []).filter(part => part.type === 'output_text').map(part => part.text).join('\n');
    if (!reply) return send(res, 502, { error: 'The AI returned an empty response. Please try again.' });
    return send(res, 200, { reply });
  } catch {
    return send(res, 502, { error: 'Could not connect to the AI provider. Please try again.' });
  }
}
server.on('request', (request, response) => {
  if (request.url === '/api/health' && request.method === 'GET') return send(response, 200, { ok: true, configured: Boolean(process.env.OPENAI_API_KEY) });
  if (request.url === '/api/chat' && request.method === 'POST') return handleChat(request, response);
  if (request.url?.startsWith('/api/')) return send(response, 404, { error: 'API route not found.' });
  if (bare.route_request(request, response)) return true;
  serve.serve(request, response);
});
server.on('upgrade', (req, socket, head) => {
  if (bare.route_upgrade(req, socket, head)) return;
  socket.end();
});
server.listen(process.env.PORT || 8080, () => {
  console.log('Unkown listening on port ' + (process.env.PORT || 8080));
});