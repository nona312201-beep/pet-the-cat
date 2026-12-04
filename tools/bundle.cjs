// 將遊戲 ES 模組打成能由離線 HTML 直接執行的單一指令碼。
const path = require('node:path');
const { buildSync } = require('esbuild');

const result = buildSync({
  absWorkingDir: path.resolve(__dirname, '..'),
  entryPoints: ['web/app/main.js'],
  bundle: true,
  charset: 'utf8',
  format: 'iife',
  minify: false,
  write: false,
});

process.stdout.write(result.outputFiles[0].contents);
