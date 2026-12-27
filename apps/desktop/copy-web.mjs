import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(__dirname, '../web/dist');
const dest = path.resolve(__dirname, 'web-dist');

if (!fs.existsSync(path.join(src, 'index.html'))) {
  console.error('找不到 apps/web/dist/index.html，请先运行 npm run build:web');
  process.exit(1);
}

fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(src, dest, { recursive: true });
console.log('已复制网页构建产物到 apps/desktop/web-dist');
