import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const distSingleDir = path.join(root, 'dist-single');
const outFile = path.join(root, 'teachmate-bd-complete.html');

function toBase64(filePath) {
  return fs.readFileSync(filePath).toString('base64');
}

function escapeInlineScript(code) {
  return code
    .replace(/<\/script/gi, '<\\/script')
    .replace(/<\/head/gi, '<\\/head')
    .replace(/<\/body/gi, '<\\/body')
    .replace(/<!--/g, '<\\!--');
}

function escapeInlineStyle(css) {
  return css.replace(/<\/style/gi, '<\\/style');
}

function patchEmbeddedModuleBridge(html) {
  // Allow Blob URL / file:// standalone postMessage origins inside embedded iframe copies
  return html
    .replace(
      /if\s*\(\s*event\.origin\s*!==\s*ORIGIN\s*\)\s*return;/g,
      "if (ORIGIN !== 'null' && event.origin !== ORIGIN && event.origin !== 'null' && !String(event.origin || '').startsWith('blob:')) return;"
    )
    .replace(
      /postMessage\(\s*(\{[\s\S]*?source:\s*'teachmate-legacy'[\s\S]*?\})\s*,\s*ORIGIN\s*\)/g,
      "postMessage($1, (ORIGIN === 'null' || !ORIGIN) ? '*' : ORIGIN)"
    );
}

console.log('Building single-file Vite bundle...');
execSync('npx vite build --config vite.config.single.ts', {
  cwd: root,
  stdio: 'inherit',
});

let html = fs.readFileSync(path.join(distSingleDir, 'index.html'), 'utf8');

// 1. Prepare and inject embedded HTML modules into the REAL <head> BEFORE inlining JS/CSS
//    (inlined JS libraries like html2canvas/react contain literal "</head>" strings!)
const lessonTrackerPath = path.join(root, 'public', 'modules', 'lesson-tracker.html');
const sdPath = path.join(root, 'public', 'sd.html');

const embeddedBase64 = {};
if (fs.existsSync(lessonTrackerPath)) {
  const patched = patchEmbeddedModuleBridge(fs.readFileSync(lessonTrackerPath, 'utf8'));
  embeddedBase64['/modules/lesson-tracker.html'] = Buffer.from(patched, 'utf8').toString('base64');
}
if (fs.existsSync(sdPath)) {
  const patched = patchEmbeddedModuleBridge(fs.readFileSync(sdPath, 'utf8'));
  embeddedBase64['/sd.html'] = Buffer.from(patched, 'utf8').toString('base64');
}

const bootstrapScript = `<script>
(function () {
  var encoded = ${JSON.stringify(embeddedBase64)};
  var decoded = {};
  function decodeUtf8(b64) {
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(bytes);
    return decodeURIComponent(escape(bin));
  }
  for (var key in encoded) {
    if (Object.prototype.hasOwnProperty.call(encoded, key)) {
      decoded[key] = decodeUtf8(encoded[key]);
    }
  }
  window.__TEACHMATE_EMBEDDED_MODULES__ = decoded;
  window.__TEACHMATE_STANDALONE_SINGLE_FILE__ = true;
})();
</script>`;

if (!html.includes('</head>')) {
  throw new Error('Could not find </head> in dist-single/index.html');
}
html = html.replace('</head>', () => `${bootstrapScript}\n</head>`);

// 2. Inline favicon & apple-touch-icon as data URIs; remove external manifest link
const faviconPath = path.join(root, 'public', 'favicon.svg');
if (fs.existsSync(faviconPath)) {
  const faviconUri = `data:image/svg+xml;base64,${toBase64(faviconPath)}`;
  html = html.replace(
    /(<link\b[^>]*rel=["']icon["'][^>]*href=["'])[^"']+(["'][^>]*>)/i,
    (_m, pre, post) => `${pre}${faviconUri}${post}`
  );
}

const touchIconPath = path.join(root, 'public', 'apple-touch-icon.png');
if (fs.existsSync(touchIconPath)) {
  const touchUri = `data:image/png;base64,${toBase64(touchIconPath)}`;
  html = html.replace(
    /(<link\b[^>]*rel=["']apple-touch-icon["'][^>]*href=["'])[^"']+(["'][^>]*>)/i,
    (_m, pre, post) => `${pre}${touchUri}${post}`
  );
}

html = html.replace(/<link\b[^>]*rel=["']manifest["'][^>]*>\s*/gi, '');
html = html.replace(/<link\b[^>]*rel=["']modulepreload["'][^>]*>\s*/gi, '');

// 3. Inline built CSS files LAST so their text cannot interfere with <head> replacement
html = html.replace(
  /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
  (full, href) => {
    if (/^https?:\/\//i.test(href)) return full;
    const clean = href.replace(/^\.?\//, '');
    const cssPath = path.join(distSingleDir, clean);
    if (!fs.existsSync(cssPath)) return full;
    const css = escapeInlineStyle(fs.readFileSync(cssPath, 'utf8'));
    return `<style>\n${css}\n</style>`;
  }
);

// 4. Move built module JS files right before </body> so <head> stays clean & bootstrap executes first
const inlineModuleTags = [];
html = html.replace(
  /<script\b[^>]*type=["']module["'][^>]*src=["']([^"']+)["'][^>]*><\/script>\s*/gi,
  (full, src) => {
    if (/^https?:\/\//i.test(src)) return full;
    const clean = src.replace(/^\.?\//, '');
    const jsPath = path.join(distSingleDir, clean);
    if (!fs.existsSync(jsPath)) return full;
    const js = escapeInlineScript(fs.readFileSync(jsPath, 'utf8'));
    inlineModuleTags.push(`<script type="module">\n${js}\n</script>`);
    return '';
  }
);
if (inlineModuleTags.length > 0) {
  if (!html.includes('</body>')) {
    throw new Error('Could not find </body> in dist-single/index.html');
  }
  const lastBodyClose = html.lastIndexOf('</body>');
  html =
    html.slice(0, lastBodyClose) +
    inlineModuleTags.join('\n') +
    '\n' +
    html.slice(lastBodyClose);
}

fs.writeFileSync(outFile, html, 'utf8');
fs.rmSync(distSingleDir, { recursive: true, force: true });

const stats = fs.statSync(outFile);
console.log(
  `Created ${path.relative(root, outFile)} (${(stats.size / (1024 * 1024)).toFixed(2)} MB)`
);
