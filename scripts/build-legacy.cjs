// The classroom browser can support modules while lacking optional chaining.
// A nomodule-only polyfill would leave Chromium 69 with an empty screen.
const fs = require('node:fs');
const path = require('node:path');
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
