const form = document.querySelector('#prompt-form');
const input = document.querySelector('#prompt');
const chat = document.querySelector('#chat');
const send = document.querySelector('#send');

function addMessage(text, role) {
  const box = document.createElement('div');
  box.className = 'message ' + role;
  box.textContent = text;
  chat.appendChild(box);
  return box;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const prompt = input.value.trim();
  if (!prompt || send.disabled) return;

  addMessage(prompt, 'user');
  const reply = addMessage('Connecting to AI agent...', 'assistant');
  send.disabled = true;
  input.value = '';

  try {
    const response = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt })
    });

    if (!response.ok || !response.body) {
      throw new Error('Request failed');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    function display(line) {
      if (!line.trim()) return;
      const data = JSON.parse(line);
      reply.textContent = data.error ||
        `Status: ${data.status}\n${data.text || ''}`;

      if (data.needsInput) {
        reply.textContent += '\nAgent requires additional input.';
      }

      for (const url of data.files || []) {
        if (typeof url !== 'string' || !url.startsWith('https://')) continue;
        const img = document.createElement('img');
        img.src = url;
        img.alt = 'Generated creative image';
        reply.appendChild(img);
      }
    }

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();
      lines.forEach(display);
    }
    buffer += decoder.decode();
    if (buffer.trim()) display(buffer);

  } catch (error) {
    reply.textContent = 'Connection failed. Check the server before retrying.';
  } finally {
    send.disabled = false;
  }
});