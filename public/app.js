const form = document.querySelector('#prompt-form');
const input = document.querySelector('#prompt');
const chat = document.querySelector('#chat');
const send = document.querySelector('#send');

let conversationId = null;
let responseId = null;
let pending = [];
let busy = false;
let controls = null;
let answerAttempt = null;

function addMessage(text, role) {
  const box = document.createElement('div');
  box.className = 'message ' + role;
  box.textContent = text;
  chat.appendChild(box);
  return box;
}

function display(data, reply) {
  if (data.id) responseId = data.id;
  if (data.conversationId) conversationId = data.conversationId;
  if (Array.isArray(data.pendingInputs)) {
    pending = data.pendingInputs.filter(item => item.status === 'pending');
  }

  reply.textContent = data.error ||
    `Status: ${data.phase || data.status || 'working'}\n${data.text || ''}`;

  for (const operation of data.operations || []) {
    const progress = document.createElement('p');
    progress.textContent = `${operation.name}: ${operation.status}`;
    if (operation.progress) progress.textContent += ' — ' + operation.progress;
    reply.appendChild(progress);
  }

  for (const file of data.media || []) {
    if (!file.url?.startsWith('https://')) continue;

    if (file.mimeType?.startsWith('image/')) {
      const img = document.createElement('img');
      img.src = file.url;
      img.alt = 'Generated image';
      reply.appendChild(img);
    } else if (file.mimeType?.startsWith('video/')) {
      const video = document.createElement('video');
      video.src = file.url;
      video.controls = true;
      video.style.maxWidth = '100%';
      reply.appendChild(video);
    }
  }
}

async function run(url, body, reply) {
  if (busy) return;
  busy = true;
  send.disabled = true;
  controls?.remove();
  let interrupted = false;

  try {
    const response = await fetch(url, body ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    } : {});

    if (!response.ok || !response.body) {
      throw new Error('Request failed');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    function process(line) {
      if (!line.trim()) return;
      const data = JSON.parse(line);
      if (data.error && data.status !== 'failed') interrupted = true;
      display(data, reply);
    }

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();
      lines.forEach(process);
    }

    buffer += decoder.decode();
    if (buffer.trim()) process(buffer);
  } catch (error) {
    interrupted = true;
    console.error(error);
    reply.textContent = 'Connection interrupted. Check the server.';
  } finally {
    busy = false;
    if (interrupted && responseId) showResume();
    else renderQuestions();
    send.disabled = pending.length > 0 || Boolean(interrupted && responseId);
  }
}

function showResume() {
  controls = addMessage('Reconnect to the existing agent task.', 'assistant');
  const button = document.createElement('button');
  button.textContent = 'Resume task';
  button.onclick = () => {
    run('/api/resume/' + encodeURIComponent(responseId),
      null, addMessage('Reconnecting...', 'assistant'));
  };
  controls.appendChild(button);
}

function submitAnswer(request, answer) {
  const body = { responseId, requestId: request.id, answer };
  const serialized = JSON.stringify(body);

  if (!answerAttempt || answerAttempt.body !== serialized) {
    answerAttempt = { body: serialized, key: crypto.randomUUID() };
  }

  run('/api/answer', { ...body, key: answerAttempt.key },
    addMessage('Continuing agent task...', 'assistant'));
}

function renderQuestions() {
  const request = pending[0];
  if (!request) return;

  controls = addMessage(request.prompt || 'The agent needs your input.', 'assistant');

  if (request.kind === 'approval') {
    for (const decision of request.accepted_answers || []) {
      const button = document.createElement('button');
      button.textContent = decision === 'approve' ? 'Approve' : 'Reject';
      button.onclick = () => submitAnswer(request, { kind: 'approval', decision });
      controls.appendChild(button);
    }
    return;
  }

  if (request.kind === 'clarification') {
    const fields = [];

    for (const question of request.questions || []) {
      const field = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = question.text;
      field.appendChild(legend);
      const choices = [];

      for (const option of question.options || []) {
        const label = document.createElement('label');
        const choice = document.createElement('input');
        choice.type = question.multiple ? 'checkbox' : 'radio';
        choice.name = question.id;
        choice.value = option.id;
        label.append(choice, ' ' + option.label);
        field.append(label, document.createElement('br'));
        choices.push(choice);
      }

      let text = null;
      if (question.allow_text) {
        text = document.createElement('input');
        text.placeholder = 'Your answer';
        field.appendChild(text);
      }

      fields.push({ question, choices, text });
      controls.appendChild(field);
    }

    const button = document.createElement('button');
    button.textContent = 'Send answers';
    button.onclick = () => {
      const answers = fields.map(({ question, choices, text }) => ({
        question_id: question.id,
        selected_option_ids: choices.filter(c => c.checked).map(c => c.value),
        ...(text?.value.trim() ? { text: text.value.trim() } : {})
      }));

      if (answers.some(a => !a.selected_option_ids.length && !a.text)) {
        alert('Answer each question first.');
        return;
      }

      submitAnswer(request, { kind: 'answers', answers });
    };
    controls.appendChild(button);
  }
}

async function runFree(prompt, reply) {
  busy = true;
  send.disabled = true;
  try {
    const response = await fetch('/api/free-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt })
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Generation failed');
    }

    reply.textContent = 'Generated with Pollinations (Free Image Mode)';
    const img = document.createElement('img');
    img.src = data.imageUrl;
    img.alt = 'Generated image';
    img.style.maxWidth = '100%';
    reply.appendChild(img);

    const download = document.createElement('a');
    download.href = data.imageUrl;
    const ext = data.imageUrl.startsWith('data:image/png') ? 'png'
      : data.imageUrl.startsWith('data:image/webp') ? 'webp' : 'jpg';
    download.download = `creative-studio-${Date.now()}.${ext}`;
    download.textContent = 'Download image';
    download.className = 'download-image';
    reply.appendChild(download);
  } catch (error) {
    reply.textContent = error.message;
  } finally {
    busy = false;
    send.disabled = false;
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const prompt = input.value.trim();
  if (!prompt || busy || pending.length) return;

  const provider = document.querySelector('#provider').value;
  responseId = null;
  addMessage(prompt, 'user');
  input.value = '';

  if (provider === 'free') {
    runFree(prompt, addMessage('Generating free image...', 'assistant'));
  } else {
    run('/api/generate', { prompt, conversationId },
      addMessage('Connecting to fal Agent...', 'assistant'));
  }
});

document.querySelectorAll('[data-prompt]').forEach(button => {
  button.addEventListener('click', () => {
    input.value = button.dataset.prompt;
    input.focus();
  });
});

document.querySelector('#new-chat').addEventListener('click', () => {
  if (busy || pending.length || send.disabled) {
    alert('Finish or resolve the current task first.');
    return;
  }
  conversationId = null;
  responseId = null;
  answerAttempt = null;
  chat.replaceChildren();
  input.value = '';
  input.focus();
});