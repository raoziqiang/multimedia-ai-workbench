import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const port = Number(process.env.PORT || 4173);
const publicDir = join(process.cwd(), 'public');
const mimeTypes = {
  '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon'
};

const send = (res, status, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(Buffer.isBuffer(body) || typeof body === 'string' ? body : JSON.stringify(body));
};

async function parseBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks).toString('utf8');
  if (body.length > 7_000_000) throw new Error('请求过大，请使用小于 5 MB 的图片预览。');
  return JSON.parse(body || '{}');
}

function demoResult({ fileName, mimeType, size, tasks = [], question = '', mediaInfo = {} }) {
  const kind = mimeType?.split('/')[0] || 'file';
  const taskNames = tasks.length ? tasks.join('、') : '综合理解';
  const suggestions = {
    image: ['识别画面主体与场景', '提取文字并核验关键信息', '标注潜在风险或异常区域'],
    video: ['抽取关键帧并做场景分段', '转录音轨并生成带时间戳摘要', '识别人物、动作和事件节点'],
    audio: ['语音转写与说话人分离', '提炼议题、行动项与情绪趋势', '生成可检索的时间戳索引'],
    application: ['提取正文与版面结构', '识别表格、章节和关键实体', '建立可问答的知识条目']
  };
  return {
    mode: 'demo',
    overview: `已接收 ${fileName || '未命名文件'}。当前以“${taskNames}”编排分析任务；尚未配置模型网关，因此以下内容是可执行的分析计划，不是 AI 生成结论。`,
    facts: [
      `类型：${mimeType || '未知'} · 大小：${size ? `${(size / 1024 / 1024).toFixed(2)} MB` : '未提供'}`,
      mediaInfo.duration ? `时长：${mediaInfo.duration.toFixed(1)} 秒` : null,
      mediaInfo.width ? `画面：${mediaInfo.width} × ${mediaInfo.height}` : null,
      question ? `分析问题：${question}` : '分析问题：未指定（将使用综合理解）'
    ].filter(Boolean),
    plan: suggestions[kind] || suggestions.application,
    nextStep: kind === 'image'
      ? '设置 AI_BASE_URL、AI_API_KEY 与 AI_MODEL 后，图片将直接发送至 OpenAI 兼容的视觉模型。'
      : '请在 Open WebUI 中为该媒体类型绑定转写、帧抽取或文档解析工具；工作台已保留任务编排入口。'
  };
}

async function analyze(payload) {
  const { fileName, mimeType, size, tasks, question, preview, mediaInfo } = payload;
  const hasVisionInput = mimeType?.startsWith('image/') && preview?.startsWith('data:image/');
  const baseUrl = process.env.AI_BASE_URL?.replace(/\/$/, '');
  const apiKey = process.env.AI_API_KEY;

  if (!baseUrl || !apiKey || !hasVisionInput) return demoResult(payload);

  const taskText = tasks?.length ? tasks.join('、') : '综合理解';
  const prompt = [
    '你是一位严谨的多媒体内容分析师。',
    `请针对这张图片执行：${taskText}。`,
    question ? `用户问题：${question}` : '',
    '用中文回答，输出：1) 概要；2) 可观察的证据；3) 不确定性或需要人工复核的点。不要臆测。'
  ].filter(Boolean).join('\n');

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: process.env.AI_MODEL || 'gpt-4.1-mini', temperature: 0.2,
      messages: [{ role: 'user', content: [
        { type: 'text', text: prompt }, { type: 'image_url', image_url: { url: preview } }
      ] }]
    })
  });
  if (!response.ok) throw new Error(`模型网关返回 ${response.status}：${(await response.text()).slice(0, 300)}`);
  const data = await response.json();
  return {
    mode: 'live', overview: data.choices?.[0]?.message?.content || '模型未返回可读文本。',
    facts: [`类型：${mimeType}`, `文件：${fileName || '未命名'}`], plan: [],
    nextStep: '可继续追问，或更换分析任务重新运行。'
  };
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (req.method === 'POST' && url.pathname === '/api/analyze') return send(res, 200, await analyze(await parseBody(req)));
    if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
    const requested = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const safePath = normalize(join(publicDir, requested));
    if (!safePath.startsWith(publicDir) || !(await stat(safePath)).isFile()) return send(res, 404, 'Not found', 'text/plain');
    return send(res, 200, await readFile(safePath), mimeTypes[extname(safePath)] || 'application/octet-stream');
  } catch (error) {
    send(res, error instanceof SyntaxError ? 400 : 500, { error: error.message || '服务异常' });
  }
}).listen(port, () => console.log(`MediaLens 已启动：http://localhost:${port}`));
