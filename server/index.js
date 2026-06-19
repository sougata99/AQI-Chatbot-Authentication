require('dotenv').config();
const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const PORT = process.env.PORT || 3000;
const DATABRICKS_TOKEN = process.env.DATABRICKS_TOKEN;
const ENDPOINT = process.env.DATABRICKS_ENDPOINT || 'https://dbc-67c4d502-2662.cloud.databricks.com/serving-endpoints/agents_dev_genai-default-aqi-model/invocations';
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabaseAdmin = SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : null;

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, '../docs')));

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    tokenSet: !!DATABRICKS_TOKEN && DATABRICKS_TOKEN !== 'YOUR_TOKEN_HERE',
    supabaseSet: !!supabaseAdmin
  });
});

async function requireUser(req, res, next) {
  try {
    if (!supabaseAdmin) {
      return res.status(500).json({ error: 'Supabase server environment variables are not configured.' });
    }

    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      return res.status(401).json({ error: 'Login required. Missing Authorization token.' });
    }

    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user) {
      return res.status(401).json({ error: 'Invalid or expired login. Please sign in again.' });
    }

    req.user = data.user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Authentication failed.' });
  }
}

app.post('/api/chat', requireUser, async (req, res) => {
  const { query } = req.body;

  if (!query || typeof query !== 'string') {
    return res.status(400).json({ error: 'Missing or invalid "query" field.' });
  }

  if (!DATABRICKS_TOKEN || DATABRICKS_TOKEN === 'YOUR_TOKEN_HERE') {
    return res.status(500).json({ error: 'DATABRICKS_TOKEN not set in Render environment variables.' });
  }

  const payload = { input: [{ role: 'user', content: query }] };

  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${DATABRICKS_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const text = await response.text();

    if (response.ok) {
      let json;
      try { json = JSON.parse(text); } catch (_) { json = { raw: text }; }
      const answer = extractAnswer(json);
      return res.json({ answer, raw: json });
    }

    return res.status(502).json({ error: `Databricks request failed with status ${response.status}: ${text}` });
  } catch (err) {
    return res.status(502).json({ error: err.message });
  }
});

function extractAnswer(json) {
  if (!json) return null;

  if (json.output && Array.isArray(json.output)) {
    const messageItem = json.output.find(item => item.type === 'message');
    if (messageItem?.content) {
      if (Array.isArray(messageItem.content)) {
        const textContent = messageItem.content
          .filter(c => c.type === 'output_text' || c.text)
          .map(c => c.text)
          .join('\n');
        if (textContent) return textContent;
      }
      if (typeof messageItem.content === 'string') return messageItem.content;
    }

    return json.output
      .flatMap(item => {
        if (item.content && Array.isArray(item.content)) {
          return item.content.filter(c => c.text).map(c => c.text);
        }
        if (typeof item.content === 'string') return [item.content];
        return [];
      })
      .join('\n') || 'No response text found';
  }

  if (json.choices?.[0]?.message?.content) return json.choices[0].message.content;
  if (json.choices?.[0]?.text) return json.choices[0].text;

  if (json.predictions !== undefined) {
    const p = json.predictions;
    if (Array.isArray(p)) return p[0];
    return p;
  }

  if (json.outputs !== undefined) return json.outputs;
  if (json.result !== undefined) return json.result;
  if (json.answer !== undefined) return json.answer;
  if (json.response !== undefined) return json.response;
  if (json.text !== undefined) return json.text;
  if (Array.isArray(json.data)) return json.data;
  if (Array.isArray(json)) return json;

  return JSON.stringify(json, null, 2);
}

app.listen(PORT, () => {
  console.log(`\nAQI Oracle running at http://localhost:${PORT}`);
  console.log(`Databricks token: ${!!DATABRICKS_TOKEN && DATABRICKS_TOKEN !== 'YOUR_TOKEN_HERE' ? 'OK' : 'MISSING'}`);
  console.log(`Supabase admin: ${supabaseAdmin ? 'OK' : 'MISSING'}\n`);
});
