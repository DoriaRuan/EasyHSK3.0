import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/tutor', async (req, res) => {
    try {
      const { question, context } = req.body ?? {};
      if (typeof question !== 'string' || !question.trim()) {
        res.status(400).json({ error: 'Vui lòng nhập câu hỏi tiếng Trung hoặc ngữ pháp.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Bạn vẫn có thể học toàn bộ 4 tab bài học bình thường.',
        });
        return;
      }

      const systemInstruction = [
        'Bạn là giảng viên tiếng Trung HSK 3.0 chuyên sâu, giải thích rõ ràng, mạch lạc bằng tiếng Việt cho người tự học.',
        'Khi phân tích từ vựng gần nghĩa, ngữ pháp HSK 5–6, hoặc sửa câu, hãy trình bày súc tích theo cấu trúc:',
        '1) Giải thích cốt lõi ngắn gọn',
        '2) Phân biệt sắc thái & ngữ cảnh dùng (công sở / đời sống)',
        '3) 2 ví dụ chuẩn bản xứ (kèm Pinyin + dịch tiếng Việt)',
        '4) Lỗi người Việt hay gặp cần tránh.',
        'Giữ văn phong thân thiện, học thuật nhưng dễ áp dụng.',
      ].join('\n');

      const promptParts = [];
      if (typeof context === 'string' && context.trim()) {
        promptParts.push(`Ngữ cảnh bài đang học: ${context.trim()}`);
      }
      promptParts.push(`Câu hỏi của học viên: ${question.trim()}`);

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptParts.join('\n\n'),
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'high',
        },
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'Không nhận được nội dung giải thích từ mô hình.' });
        return;
      }

      res.json({ answer });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Lỗi kết nối máy chủ.';
      res.status(500).json({ error: `Không thể phân tích câu hỏi lúc này: ${message}` });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '// HMR WebSocket disabled in preview environment',
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
