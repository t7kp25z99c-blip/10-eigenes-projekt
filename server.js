// Gutachten-Assistent – Prototyp für den AKKI Hackathon 2026
// Start: node --env-file=.env server.js
// Datenschutz: Befunde und Gutachten werden weder gespeichert noch geloggt.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 3000;
const LLM_URL = (process.env.LLM_URL || 'http://localhost:1235/v1').replace(/\/+$/, '');
const LLM_MODEL = process.env.LLM_MODEL || 'qwen/qwen3.5-9b';
const LLM_API_KEY = process.env.LLM_API_KEY || ''; // optional, nur falls der Modell-Server einen Schlüssel verlangt
const VORGABE_DATEI = path.resolve(__dirname, process.env.VORGABE_DATEI || 'gutachten-vorgabe.md');
const MARKER_LEER = 'NOCH NICHT AUSGEFÜLLT';
const MAX_BODY = 5 * 1024 * 1024; // 5 MB für alle Befunde zusammen

const INDEX_HTML = path.join(__dirname, 'public', 'index.html');

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function leseVorgabe() {
  try {
    const text = fs.readFileSync(VORGABE_DATEI, 'utf8');
    return { text, ausgefuellt: !text.includes(MARKER_LEER) };
  } catch {
    return { text: '', ausgefuellt: false };
  }
}

function leseBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('zu_gross'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function llmHeaders() {
  const h = { 'Content-Type': 'application/json' };
  if (LLM_API_KEY) h.Authorization = `Bearer ${LLM_API_KEY}`;
  return h;
}

async function status(res) {
  const vorgabe = leseVorgabe();
  let modellErreichbar = false;
  try {
    const r = await fetch(`${LLM_URL}/models`, { headers: llmHeaders(), signal: AbortSignal.timeout(4000) });
    if (r.ok) {
      const data = await r.json();
      modellErreichbar = Array.isArray(data.data) && data.data.some((m) => m.id === LLM_MODEL);
    }
  } catch {
    modellErreichbar = false;
  }
  sendJson(res, 200, { modell: LLM_MODEL, modellErreichbar, vorgabeAusgefuellt: vorgabe.ausgefuellt });
}

async function gutachten(req, res) {
  let befunde;
  try {
    const body = JSON.parse(await leseBody(req));
    befunde = body.befunde;
  } catch (e) {
    return sendJson(res, e.message === 'zu_gross' ? 413 : 400, {
      fehler: e.message === 'zu_gross' ? 'Die Dateien sind zusammen zu groß (höchstens 5 MB).' : 'Ungültige Anfrage.',
    });
  }
  if (!Array.isArray(befunde) || befunde.length === 0 ||
      !befunde.every((b) => b && typeof b.name === 'string' && typeof b.text === 'string')) {
    return sendJson(res, 400, { fehler: 'Bitte mindestens eine Befund-Datei hochladen.' });
  }

  const vorgabe = leseVorgabe();
  if (!vorgabe.ausgefuellt) {
    return sendJson(res, 409, {
      fehler: 'Die Datei gutachten-vorgabe.md ist noch nicht ausgefüllt. Bitte zuerst Gliederung und Regeln eintragen.',
    });
  }

  const dokumente = befunde
    .map((b, i) => `=== Dokument ${i + 1}: ${b.name} ===\n\n${b.text.trim()}`)
    .join('\n\n');

  // Nur die Anzahl loggen, niemals Inhalte oder Dateinamen
  console.log(`Gutachten angefordert (${befunde.length} Dokument(e))`);

  const abbruch = new AbortController();
  res.on('close', () => abbruch.abort());

  let antwort;
  try {
    antwort = await fetch(`${LLM_URL}/chat/completions`, {
      method: 'POST',
      headers: llmHeaders(),
      signal: abbruch.signal,
      body: JSON.stringify({
        model: LLM_MODEL,
        stream: true,
        messages: [
          { role: 'system', content: vorgabe.text },
          { role: 'user', content: dokumente },
        ],
      }),
    });
  } catch {
    if (abbruch.signal.aborted) return;
    return sendJson(res, 502, { fehler: `Das Modell unter ${LLM_URL} ist nicht erreichbar. Läuft der Modell-Server?` });
  }
  if (!antwort.ok || !antwort.body) {
    console.log(`Modell-Server meldet Fehler (Status ${antwort.status})`);
    return sendJson(res, 502, { fehler: `Der Modell-Server meldet einen Fehler (Status ${antwort.status}).` });
  }

  // Text Stück für Stück an den Browser weiterreichen
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  const decoder = new TextDecoder();
  let puffer = '';
  try {
    for await (const chunk of antwort.body) {
      puffer += decoder.decode(chunk, { stream: true });
      const zeilen = puffer.split('\n');
      puffer = zeilen.pop();
      for (const zeile of zeilen) {
        const t = zeile.trim();
        if (!t.startsWith('data:')) continue;
        const daten = t.slice(5).trim();
        if (daten === '[DONE]') continue;
        try {
          const teil = JSON.parse(daten).choices?.[0]?.delta?.content;
          if (teil) res.write(teil);
        } catch { /* unvollständige Zeile ignorieren */ }
      }
    }
  } catch {
    // Abbruch durch Nutzer oder Verbindungsfehler
  }
  res.end();
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return fs.createReadStream(INDEX_HTML).pipe(res);
    }
    if (req.method === 'GET' && url.pathname === '/api/status') return await status(res);
    if (req.method === 'POST' && url.pathname === '/api/gutachten') return await gutachten(req, res);
    sendJson(res, 404, { fehler: 'Nicht gefunden.' });
  } catch {
    if (!res.headersSent) sendJson(res, 500, { fehler: 'Interner Fehler.' });
    else res.end();
  }
});

// Nur auf diesem Rechner erreichbar
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Gutachten-Assistent läuft: http://localhost:${PORT}`);
  console.log(`Modell: ${LLM_MODEL} unter ${LLM_URL}`);
});
