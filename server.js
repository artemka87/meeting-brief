import 'dotenv/config';
import express from 'express';
import OpenAI from 'openai';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const port = process.env.PORT || 3000;
const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const schema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    summary: { type: 'string' },
    tasks: {
      type: 'array', items: { type: 'object', additionalProperties: false, properties: {
        task: { type: 'string' }, owner: { type: ['string', 'null'] }, deadline: { type: ['string', 'null'] }
      }, required: ['task', 'owner', 'deadline'] }
    }
  }, required: ['summary', 'tasks']
};


function demoBrief(transcript) {
  const sentences = transcript.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).filter(Boolean);
  const tasks = [];
  const pattern = /(?:^|\s)([А-ЯЁ][а-яё]+)\s+(?:подготовит|проверит|сделает|создаст|отправит|соберёт|напишет|обновит|проведёт)\s+([^.!?]+)/g;
  for (const sentence of sentences) {
    let match;
    while ((match = pattern.exec(sentence))) {
      const deadline = /(?:до|к|в)\s+(пятниц[уы]|понедельник[а]?|вторник[а]?|сред[уы]|четверг[а]?|суббот[уы]|воскресень[яе]|\d{1,2}\s+[а-я]+)/i.exec(sentence)?.[0] || null;
      tasks.push({ task: `${match[0].trim()}.`, owner: match[1], deadline });
    }
  }
  const decisions = sentences.filter((x) => /договор|решили|согласовали|выпуст|запуск|обсуд/i.test(x)).slice(0, 3);
  return { summary: decisions.length ? decisions.join(' ') : `На встрече обсудили: ${sentences.slice(0, 2).join(' ')}`, tasks };
}
app.post('/api/summarize', async (req, res) => {
  const transcript = typeof req.body?.transcript === 'string' ? req.body.transcript.trim() : '';
  if (!transcript) return res.status(400).json({ error: 'Вставьте текст встречи, чтобы начать обработку.' });
  if (transcript.length > 30000) return res.status(413).json({ error: 'Текст слишком большой. Ограничьте его 30 000 символами.' });
  if (req.body?.demo === true) return res.json(demoBrief(transcript));
  if (!process.env.OPENAI_API_KEY) return res.status(500).json({ error: 'На сервере не настроен OPENAI_API_KEY. Включите демонстрационный режим или добавьте ключ.' });

  try {
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      input: [{ role: 'system', content: [{ type: 'input_text', text: 'Ты аккуратный секретарь встреч. Составь краткое резюме на русском языке и список только тех задач, которые явно обсуждались. Не выдумывай ответственных и сроки: если их не называли, верни null. Если задач нет, верни пустой массив. Отвечай только JSON по заданной схеме.' }] }, { role: 'user', content: [{ type: 'input_text', text: transcript }] }],
      text: { format: { type: 'json_schema', name: 'meeting_brief', strict: true, schema } }
    });
    const result = JSON.parse(response.output_text);
    res.json(result);
  } catch (error) {
    console.error(error);
    if (error?.status === 401) return res.status(401).json({ error: 'Ключ API не принят. Проверьте OPENAI_API_KEY на сервере.' });
    if (error?.status === 402 || error?.code === 'insufficient_quota') return res.status(402).json({ error: 'На API-ключе закончился лимит. Пополните баланс или добавьте ключ с доступными токенами.' });
    res.status(502).json({ error: 'Не удалось обработать встречу. Проверьте подключение и повторите запрос.' });
  }
});

app.get('*', (_, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.listen(port, () => console.log(`Meeting Brief is running at http://localhost:${port}`));

