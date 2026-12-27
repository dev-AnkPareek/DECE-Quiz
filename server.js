import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.disable('x-powered-by');

const STATIC_FILES = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/style.css', 'style.css'],
  ['/app.js', 'app.js'],
  ['/questions.js', 'questions.js'],
]);

for (const [routePath, fileName] of STATIC_FILES) {
  app.get(routePath, (_req, res) => {
    res.sendFile(path.join(__dirname, fileName));
  });
}

app.use((req, res) => {
  if (req.method === 'GET' && !path.extname(req.path)) {
    return res.sendFile(path.join(__dirname, 'index.html'));
  }
  return res.status(404).send('Not found');
});

app.listen(PORT, HOST, () => {
  console.log(`DECE-1 Quiz running at http://${HOST}:${PORT}`);
});
