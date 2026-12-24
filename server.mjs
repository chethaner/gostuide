import express from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { createFalClient } from '@fal-ai/client';

const app = express();
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST ||
  (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
const reviewer = process.env.REVIEWER_USERNAME || '';
const password = process.env.REVIEWER_PASSWORD || '';
const publicHost = !['127.0.0.1', 'localhost', '::1'].includes(host);

if ((publicHost || reviewer || password) &&
    (!reviewer || password.length < 16 || reviewer.includes(':'))) {
  throw new Error('Set REVIEWER_USERNAME and a unique password of at least 16 characters.');
}

if (publicHost && !process.env.FAL_KEY) {
  throw new Error('FAL_KEY is required for deployment.');
}

// Protect the entire app, including the API routes, before serving files.
function secureEqual(a, b) {
  const digest = value => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

app.use((req, res, next) => {
  if (!reviewer || !password) return next(); // Local-only development.
  res.setHeader('Cache-Control', 'no-store');
  const header = req.headers.authorization || '';
  let valid = false;
  if (header.startsWith('Basic ')) {
    try {
      const credentials = Buffer.from(header.slice(6), 'base64').toString('utf8');
      valid = secureEqual(credentials, reviewer + ':' + password);
    } catch {}
  }
  if (!valid) {
    res.setHeader('WWW-Authenticate', 'Basic realm="Creative Studio", charset="UTF-8"');
    return res.status(401).send('Reviewer login required.');
  }
  next();
});

// Shared limit for the limited-credit reviewer account (per server instance).
const generationTimes = [];
app.use('/api/generate', (req, res, next) => {
  if (req.method !== 'POST') return next();
  const now = Date.now();
  while (generationTimes.length && generationTimes[0] <= now - 3600000) {
    generationTimes.shift();
  }
  if (generationTimes.length >= 5) {
    return res.status(429).json({ error: 'Generation limit reached. Try again in an hour.' });
  }
  generationTimes.push(now);
  next();
});

app.use(express.json());
app.use(express.static('public'));

function snapshot(result) {
  return {
    id: result.id,
    conversationId: result.fal?.conversation_id,
    status: result.status,
    phase: result.fal?.phase,
    text: result.output_text || '',
    pendingInputs: result.pending_inputs ?? [],
    operations: (result.output ?? [])
      .filter(item => item.type === 'fal.operation')
      .map(item => ({
        name: item.name,
        status: item.status,
        progress: item.progress?.message
      })),
    media: (result.artifacts ?? [])
      .flatMap(artifact => artifact.files ?? [])
      .map(file => ({
        url: file.url,
        mimeType: file.mime_type
      })),
    ...(result.status === 'failed'
      ? { error: 'Agent execution failed.' }
      : {})
  };
}

async function streamResponse(res, action) {
  res.setHeader('Content-Type', 'application/x-ndjson');
  res.flushHeaders();

  try {
    const agent = createFalClient().agent;
    for await (const result of action(agent)) {
      res.write(JSON.stringify(snapshot(result)) + '\n');
    }
  } catch (error) {
    console.error('Agent error:', error.status, error.message);
    res.write(JSON.stringify({
      id: error.responseId,
      error: error.status === 403
        ? 'Fal account access is blocked.'
        : 'Agent connection interrupted.'
    }) + '\n');
  } finally {
    res.end();
  }
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK' });
});

// Accept a local image, upload it to fal storage, and return its URL.
app.post('/api/upload', express.raw({
  type: ['image/png', 'image/jpeg', 'image/webp'],
  limit: '10mb'
}), async (req, res) => {
  const bytes = req.body;
  const mime = req.headers['content-type']?.split(';')[0];
  if (!Buffer.isBuffer(bytes) || !bytes.length) {
    return res.status(400).json({ error: 'Choose a PNG, JPEG or WebP image.' });
  }

  const png = mime === 'image/png' &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = mime === 'image/jpeg' &&
    bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp = mime === 'image/webp' &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP';

  if (!png && !jpeg && !webp) {
    return res.status(400).json({ error: 'Invalid image file.' });
  }

  try {
    const client = createFalClient();
    const ext = png ? 'png' : jpeg ? 'jpg' : 'webp';
    const file = new File([bytes], 'reference.' + ext, { type: mime });
    const url = await client.storage.upload(file);
    res.json({ url });
  } catch (error) {
    console.error('Upload failed:', error.status);
    res.status(error.status === 403 ? 403 : 502).json({
      error: error.status === 403
        ? 'The fal key does not have upload access.'
        : 'Could not upload image. Try again later.'
    });
  }
});

app.post('/api/generate', (req, res) => {
  const { prompt, conversationId, referenceUrl } = req.body ?? {};
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'Enter a prompt' });
  }

  let imageUrl = null;
  if (referenceUrl) {
    try {
      if (typeof referenceUrl !== 'string' || referenceUrl.length > 4096) {
        throw new Error('Invalid URL');
      }
      const url = new URL(referenceUrl);
      if (url.protocol !== 'https:' || url.username || url.password) {
        throw new Error('Invalid URL');
      }
      imageUrl = url.href;
    } catch {
      return res.status(400).json({ error: 'Enter a valid HTTPS image URL.' });
    }
  }

  const instruction = prompt.trim();

  const request = {
    input: imageUrl
      ? [{
          role: 'user',
          content: [
            { type: 'input_text', text: instruction },
            { type: 'input_image', image_url: imageUrl }
          ]
        }]
      : instruction,
    fal: {
      on_ambiguity: 'ask',
      generation_settings_overrides: {
        reviewBeforeGenerating: true
      }
    }
  };
  if (typeof conversationId === 'string' && conversationId) {
    request.conversation = conversationId;
  }

  return streamResponse(res, agent =>
    agent.stream(request, { timeoutMs: 300000 })
  );
});

app.post('/api/answer', (req, res) => {
  const { responseId, requestId, answer, key } = req.body ?? {};
  if (!responseId || !requestId || !answer || !key) {
    return res.status(400).json({ error: 'Missing answer details' });
  }

  return streamResponse(res, async function* (agent) {
    yield await agent.responses.answer(responseId, {
      input_request_id: requestId,
      answer
    }, { idempotencyKey: key });

    yield* agent.responses.stream(responseId, {
      timeoutMs: 300000
    });
  });
});

app.get('/api/resume/:id', (req, res) => {
  return streamResponse(res, agent =>
    agent.responses.stream(req.params.id, {
      timeoutMs: 300000
    })
  );
});

let lastFreeRequest = 0;

app.post('/api/free-image', async (req, res) => {
  const prompt = req.body?.prompt?.trim();
  if (!prompt || prompt.length > 1000) {
    return res.status(400).json({ error: 'Enter a valid prompt.' });
  }

  if (Date.now() - lastFreeRequest < 45000) {
    return res.status(429).json({ error: 'Wait 45 seconds between free images.' });
  }
  lastFreeRequest = Date.now();

  try {
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=512&height=512`;
    const result = await fetch(url, {
      signal: AbortSignal.timeout(90000)
    });
    const type = result.headers.get('content-type')?.split(';')[0];

    if (!result.ok || !['image/jpeg', 'image/png', 'image/webp'].includes(type)) {
      return res.status(502).json({ error: 'Free image provider unavailable.' });
    }

    const bytes = Buffer.from(await result.arrayBuffer());
    res.json({
      provider: 'Pollinations Classic',
      imageUrl: `data:${type};base64,${bytes.toString('base64')}`
    });
  } catch {
    res.status(502).json({ error: 'Image generation failed. Try later.' });
  }
});

app.use((error, req, res, next) => {
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Image must be 10 MB or smaller.' });
  }
  console.error('Request error:', error.message);
  res.status(400).json({ error: 'Invalid request.' });
});

app.listen(port, host, () => {
  console.log(`Server running at http://${host}:${port}`);
});