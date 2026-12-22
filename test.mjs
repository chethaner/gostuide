import { createFalClient } from '@fal-ai/client';

const agent = createFalClient().agent;

const result = await agent.run(
  { input: 'Generate one product photo of a blue coffee mug.' },
  { timeoutMs: 300000 }
);

console.log('Status:', result.status);
console.log('Message:', result.output_text);

for (const artifact of result.artifacts ?? []) {
  for (const file of artifact.files ?? []) {
    console.log('Image URL:', file.url);
  }
}