const form = document.querySelector('#prompt-form');
const input = document.querySelector('#prompt');
const chat = document.querySelector('#chat');
const send = document.querySelector('#send');
const providerSelect = document.querySelector('#provider');

const referenceRow = document.createElement('div');
referenceRow.style.gridColumn = '1 / -1';
const referenceLabel = document.createElement('label');
referenceLabel.htmlFor = 'reference-url';
referenceLabel.textContent = 'Reference image URL (optional, for editing)';
const referenceInput = document.createElement('input');
referenceInput.id = 'reference-url';
referenceInput.type = 'url';
referenceInput.placeholder = 'https://...';
Object.assign(referenceInput.style, {
  display: 'block',
  width: '100%',
  marginTop: '8px',
  padding: '12px',
  background: '#211d2b',
  color: 'white',
  border: '1px solid #494157',
  borderRadius: '12px',
  font: 'inherit'
});
const fileLabel = document.createElement('label');
fileLabel.htmlFor = 'reference-file';
fileLabel.textContent = 'Or choose a local image (PNG, JPG, WebP; max 10 MB)';
fileLabel.style.display = 'block';
fileLabel.style.marginTop = '12px';

const fileInput = document.createElement('input');
fileInput.id = 'reference-file';
fileInput.type = 'file';
fileInput.accept = 'image/png,image/jpeg,image/webp';
fileInput.style.display = 'block';
fileInput.style.marginTop = '8px';
fileInput.style.maxWidth = '100%';

const uploadButton = document.createElement('button');
uploadButton.type = 'button';
uploadButton.textContent = 'Upload reference';
uploadButton.style.marginTop = '8px';

const uploadStatus = document.createElement('p');
uploadStatus.setAttribute('role', 'status');
uploadStatus.style.margin = '8px 0 0';

fileInput.addEventListener('change', () => {
  referenceInput.value = '';
  uploadStatus.textContent = fileInput.files.length
    ? 'Image selected. Click Upload reference.'
    : '';
});

uploadButton.onclick = async () => {
  if (busy || pending.length || send.disabled) return;
  const file = fileInput.files[0];
  if (!file) {
    uploadStatus.textContent = 'Choose an image first.';
    return;
  }
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
      file.size > 10 * 1024 * 1024) {
    uploadStatus.textContent = 'Choose a PNG, JPG or WebP file up to 10 MB.';
    return;
  }
  busy = true;
  send.disabled = true;
  providerSelect.disabled = true;
  uploadButton.disabled = true;
  fileInput.disabled = true;
  uploadStatus.textContent = 'Uploading image to fal…';
  try {
    const response = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': file.type },
      body: file
    });
    const data = await response.json();
    if (!response.ok || !data.url) {
      throw new Error(data.error || 'Upload failed');
    }
    referenceInput.value = data.url;
    uploadStatus.textContent = 'Image attached. Enter your editing instructions.';
    input.focus();
  } catch (error) {
    uploadStatus.textContent = error.message;
  } finally {
    busy = false;
    send.disabled = false;
    providerSelect.disabled = false;
    uploadButton.disabled = false;
    fileInput.disabled = false;
  }
};

referenceRow.append(referenceLabel, referenceInput, fileLabel, fileInput, uploadButton, uploadStatus);
form.insertBefore(referenceRow, input);

function updateProvider() {
  const isFree = providerSelect.value === 'free';
  referenceRow.hidden = isFree;
  referenceInput.disabled = isFree;
  if (isFree) {
    referenceInput.value = '';
    fileInput.value = '';
    uploadStatus.textContent = '';
  }
}
providerSelect.addEventListener('change', updateProvider);
updateProvider();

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

  const finished = data.status === 'completed' || data.phase === 'finished';
  const hasImages = (data.media || []).some(file => file.mimeType?.startsWith('image/'));
  if (data.error) {
    reply.textContent = data.error;
  } else if (finished && hasImages) {
    reply.textContent = 'Completed. Your image is ready.';
  } else {
    reply.textContent = `Status: ${data.phase || data.status || 'working'}\n${data.text || ''}`;
  }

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

      const download = document.createElement('a');
      download.href = file.url;
      download.target = '_blank';
      download.rel = 'noopener noreferrer';
      download.className = 'download-image';
      download.textContent = 'Download image';

      download.onclick = async (event) => {
        event.preventDefault();
        if (download.dataset.busy === 'true') return;
        download.dataset.busy = 'true';
        download.textContent = 'Downloading…';
        try {
          const response = await fetch(file.url);
          if (!response.ok) throw new Error('Download failed');
          const blob = await response.blob();
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          const ext = blob.type === 'image/png' ? 'png'
            : blob.type === 'image/webp' ? 'webp'
            : blob.type === 'image/gif' ? 'gif' : 'jpg';
          link.href = url;
          link.download = `creative-studio-${Date.now()}.${ext}`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 30000);
          download.textContent = 'Download image';
        } catch {
          download.textContent = 'Open image to save';
          download.onclick = null;
        } finally {
          download.dataset.busy = 'false';
        }
      };
      reply.appendChild(download);

      const edit = document.createElement('button');
      edit.type = 'button';
      edit.textContent = 'Edit this image';
      edit.onclick = () => {
        if (busy || pending.length || send.disabled) return;
        providerSelect.value = 'fal';
        updateProvider();
        referenceInput.value = file.url;
        fileInput.value = '';
        uploadStatus.textContent = 'Generated image attached.';
        input.placeholder = 'Describe what you want to change...';
        input.focus();
        form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
      reply.appendChild(edit);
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
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Request failed');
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
    reply.textContent = error.message || 'Connection interrupted. Check the server.';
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

  const provider = providerSelect.value;
  const referenceUrl = provider === 'fal' ? referenceInput.value.trim() : '';
  if (provider === 'fal' && fileInput.files.length && !referenceUrl) {
    alert('Upload the selected reference image first.');
    return;
  }
  if (referenceUrl) {
    try {
      const url = new URL(referenceUrl);
      if (url.protocol !== 'https:' || url.username || url.password) {
        throw new Error('Invalid URL');
      }
    } catch {
      alert('Enter a valid HTTPS image URL.');
      return;
    }
  }
  responseId = null;
  const message = addMessage(prompt + (referenceUrl ? '\n[Reference image attached]' : ''), 'user');
  if (referenceUrl) {
    const preview = document.createElement('img');
    preview.src = referenceUrl;
    preview.alt = 'Reference image';
    preview.style.maxHeight = '180px';
    message.appendChild(preview);
  }
  input.value = '';
  referenceInput.value = '';
  fileInput.value = '';
  uploadStatus.textContent = '';
  input.placeholder = 'Describe your idea or ask for a revision...';

  if (provider === 'free') {
    runFree(prompt, addMessage('Generating free image...', 'assistant'));
  } else {
    run('/api/generate', { prompt, conversationId, referenceUrl },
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
  referenceInput.value = '';
  fileInput.value = '';
  uploadStatus.textContent = '';
  input.value = '';
  input.placeholder = 'Describe your idea or ask for a revision...';
  input.focus();
});