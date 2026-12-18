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

app.post('/api/summarize', async (req, res) => {
  const transcript = typeof req.body?.transcript === 'string' ? req.body.transcript.trim() : '';
  if (!transcript) return res.status(400).json({ error: 'Вставьте текст встречи, чтобы начать обработку.' });
  if (transcript.length > 30000) return res.status(413).json({ error: 'Текст слишком большой. Ограничьте его 30 000 символами.' });
  if (!process.env.OPENAI_API_KEY) return res.status(500).json({ error: 'На сервере не настроен OPENAI_API_KEY.' });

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
    res.status(502).json({ error: 'Не удалось обработать встречу. Проверьте подключение и повторите запрос.' });
  }
});

app.get('*', (_, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.listen(port, () => console.log(`Meeting Brief is running at http://localhost:${port}`));
