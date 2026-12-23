import express from 'express';
import { createFalClient } from '@fal-ai/client';

const app = express();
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

app.post('/api/generate', (req, res) => {
  const { prompt, conversationId } = req.body ?? {};
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'Enter a prompt' });
  }

  const request = { input: prompt.trim() };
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

app.listen(3000, '127.0.0.1', () => {
  console.log('Server running at http://127.0.0.1:3000');
});