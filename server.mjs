import express from 'express';
import { createFalClient } from '@fal-ai/client';

const app = express();
app.use(express.json());
app.use(express.static('public'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK' });
});

app.post('/api/generate', async (req, res) => {
  const prompt = req.body.prompt;

  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'Enter a prompt' });
  }

  res.setHeader('Content-Type', 'application/x-ndjson');
  res.flushHeaders();

  try {
    const agent = createFalClient().agent;

    for await (const result of agent.stream({
      input: prompt
    })) {
      const files = (result.artifacts ?? [])
        .flatMap(a => a.files ?? [])
        .map(f => f.url);

      res.write(JSON.stringify({
        id: result.id,
        status: result.status,
        text: result.output_text,
        files,
        needsInput: Boolean(result.pending_inputs?.length)
      }) + '\n');
    }
  } catch (error) {
    res.write(JSON.stringify({
      error: error.status === 403
        ? 'Fal account access is blocked.'
        : 'Generation failed. Check the server.'
    }) + '\n');
  }

  res.end();
});

app.listen(3000, '127.0.0.1', () => {
  console.log('Server running on port 3000');
});