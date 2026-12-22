// The classroom browser can support modules while lacking optional chaining.
// A nomodule-only polyfill would leave Chromium 69 with an empty screen.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const esbuild = require('esbuild');
const babel = require('@babel/core');
const acorn = require('acorn');

const assets = path.resolve('dist/assets');
const source = 'import "core-js/stable"; import "./scripts/legacy-shim.js"; import "./dist/assets/index.js";';
const bundled = esbuild.buildSync({
  stdin: { contents: source, resolveDir: process.cwd() },
  bundle: true, format: 'iife', target: 'chrome60', write: false, minify: true,
  define: { 'import.meta.url': 'document.baseURI' },
  logOverride: { 'duplicate-case': 'silent' }
});
const { code } = babel.transformSync(bundled.outputFiles[0].text, {
  presets: [[require.resolve('@babel/preset-env'), { targets: { ie: '11' }, modules: false }]],
  babelrc: false, configFile: false, compact: true, comments: false
});
acorn.parse(code, { ecmaVersion: 5, allowReserved: true });
fs.writeFileSync(path.join(assets, 'legacy.js'), code);
const html = fs.readFileSync('dist/index.html', 'utf8');
const entry = /<script type="module"[^>]* src="(\/assets\/index\.js\?v=[\w-]+)"><\/script>/;
if (!entry.test(html)) throw new Error('Cannot locate the versioned app entry');
const result = html.replace(entry, (_, url) => {
  const fallback = url.replace('index.js', 'legacy.js');
  return `<script>
    (function () {
      var s = document.createElement('script');
      var modern = !!(window.crypto && window.crypto.randomUUID && Array.prototype.at && Object.hasOwn);
      if (modern) s.type = 'module';
      s.src = modern ? '${url}' : '${fallback}';
      function boot() { document.head.appendChild(s); }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
      else boot();
    }());
  </script>`;
});
fs.writeFileSync('dist/index.html', result);

// The lesson iframe has its own JS realm, so it cannot rely on the host's polyfills.
const wk = path.resolve('dist/wukong');
const lesson = fs.readFileSync(path.join(wk, 'lesson-v5.html'), 'utf8');
const sources = [];
const legacyLesson = lesson.replace(/<script(?: src="([\w.-]+\.js)(?:\?[^"]*)?")?>([\s\S]*?)<\/script>/g, (_, src, body) => {
  sources.push(src ? fs.readFileSync(path.join(wk,src),'utf8') : body);
  return '';
});
if (sources.length !== 5) throw Error('Check classroom lesson dependencies');
const legacyScript = esbuild.buildSync({
  stdin: {contents: 'import "core-js/stable";\n' + sources.join('\n;\n'), resolveDir: process.cwd()},
  format:'iife', bundle:true, write:false, minify:true,target:'chrome60'
});
const output = babel.transformSync(legacyScript.outputFiles[0].text, {
  presets:[[require.resolve('@babel/preset-env'),{targets:{ie:'11'},modules:false}]],
  babelrc:false,configFile:false,compact:true,comments:false
}).code;
acorn.parse(output, {ecmaVersion:5,allowReserved:true});
const ttSource = fs.readFileSync('dist/teacher-tools/teacher-tools.js','utf8');
acorn.parse(ttSource, {ecmaVersion:5});
const ttHash = crypto.createHash('sha256').update(ttSource).digest('hex').slice(0, 10);
const ttHtmlPath = path.resolve('dist/teacher-tools/index.html');
const ttHtml = fs.readFileSync(ttHtmlPath, 'utf8').replace(/(src|href)=(["'])teacher-tools\.js(?:\?v=[^"']*)?\2/g, `$1=$2teacher-tools.js?v=${ttHash}$2`);
fs.writeFileSync(ttHtmlPath, ttHtml);
fs.writeFileSync(path.join(wk,'lesson-v5-legacy.js'),output);
fs.writeFileSync(path.join(wk,'lesson-v5-legacy.html'),legacyLesson.replace('</body>','<script src="lesson-v5-legacy.js"></script></body>'));
