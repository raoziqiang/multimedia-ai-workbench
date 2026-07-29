const $ = (s) => document.querySelector(s);
const fileInput = $('#fileInput'), dropzone = $('#dropzone'), fileCard = $('#fileCard');
let selectedFile = null, previewData = null, mediaInfo = {};

function prettyBytes(bytes) { return bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`; }
function typeLabel(file) { const root = file.type.split('/')[0]; return ({image:'IMG', video:'VID', audio:'AUD'})[root] || (file.name.split('.').pop() || 'FILE').toUpperCase().slice(0, 4); }
function clear() { selectedFile = null; previewData = null; mediaInfo = {}; fileInput.value = ''; fileCard.classList.add('hidden'); $('#preview').classList.add('hidden'); $('#preview').innerHTML = ''; $('#analyze').disabled = true; $('#results').classList.add('hidden'); }
function setFile(file) {
  if (!file) return; selectedFile = file; mediaInfo = {}; $('#fileName').textContent = file.name; $('#fileMeta').textContent = `${file.type || '未知类型'} · ${prettyBytes(file.size)}`; $('#fileType').textContent = typeLabel(file); fileCard.classList.remove('hidden'); $('#analyze').disabled = false;
  const preview = $('#preview'); preview.innerHTML = ''; preview.classList.add('hidden');
  if (file.type.startsWith('image/')) { const reader = new FileReader(); reader.onload = () => { previewData = reader.result; const img = new Image(); img.onload = () => { mediaInfo = { width: img.naturalWidth, height: img.naturalHeight }; }; img.src = reader.result; preview.append(img); preview.classList.remove('hidden'); }; reader.readAsDataURL(file); }
  if (file.type.startsWith('video/') || file.type.startsWith('audio/')) { const element = document.createElement(file.type.startsWith('video/') ? 'video' : 'audio'); element.controls = true; element.preload = 'metadata'; element.src = URL.createObjectURL(file); element.onloadedmetadata = () => { mediaInfo.duration = element.duration; if (element.videoWidth) Object.assign(mediaInfo, { width: element.videoWidth, height: element.videoHeight }); }; preview.append(element); preview.classList.remove('hidden'); }
}
fileInput.addEventListener('change', (e) => setFile(e.target.files[0]));
['dragenter','dragover'].forEach((name) => dropzone.addEventListener(name, (e) => { e.preventDefault(); dropzone.classList.add('drag'); }));
['dragleave','drop'].forEach((name) => dropzone.addEventListener(name, (e) => { e.preventDefault(); dropzone.classList.remove('drag'); }));
dropzone.addEventListener('drop', (e) => setFile(e.dataTransfer.files[0])); $('#clearFile').addEventListener('click', clear);
$('#tasks').addEventListener('click', (e) => { if (e.target.matches('.task')) e.target.classList.toggle('active'); });
$('#analyze').addEventListener('click', async () => {
  if (!selectedFile) return; const button = $('#analyze'); button.disabled = true; button.querySelector('span').textContent = '分析中…';
  try { const response = await fetch('/api/analyze', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ fileName:selectedFile.name, mimeType:selectedFile.type, size:selectedFile.size, preview:previewData, mediaInfo, question:$('#question').value.trim(), tasks:[...document.querySelectorAll('.task.active')].map((x) => x.dataset.task) }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error); render(data); }
  catch (error) { render({ mode:'error', overview:`分析未能完成：${error.message}`, facts:[], plan:[], nextStep:'检查模型网关配置后重试。' }); }
  finally { button.disabled = false; button.querySelector('span').textContent = '运行分析'; }
});
function render(data) { $('#modeBadge').textContent = data.mode === 'live' ? '实时模型' : data.mode === 'error' ? '需要处理' : '演示模式'; $('#overview').textContent = data.overview; $('#facts').replaceChildren(...data.facts.map((x) => Object.assign(document.createElement('li'), { textContent:x }))); $('#plan').replaceChildren(...data.plan.map((x) => Object.assign(document.createElement('li'), { textContent:x }))); $('#nextStep').textContent = `下一步：${data.nextStep}`; $('#results').classList.remove('hidden'); $('#results').scrollIntoView({ behavior:'smooth', block:'nearest' }); }
