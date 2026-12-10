import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { ROOT_DIR } from '../src/config.js';

const { richText } = await import(pathToFileURL(path.join(ROOT_DIR, 'public/js/views/rich-text.js')));

test('plain text becomes headings, lists, steps and the closing action', () => {
  const html = richText('Intro.\n\nSeñales\n· Una\n· Dos\n\nPasos\n1. Detente. No escribas.\n2. Avisa.\n\nQué hacer · Reporta.', (t) => `<aside>${t}</aside>`);
  assert.equal(html, '<p>Intro.</p><h2>Señales</h2><ul><li>Una</li><li>Dos</li></ul>'
    + '<h2>Pasos</h2><ol start="1"><li><b>Detente.</b> No escribas.</li><li>Avisa.</li></ol><aside>Reporta.</aside>');
});

test('pasted text does not produce false headings or bold fragments', () => {
  assert.equal(richText('- Una\n- Dos'), '<ul><li>Una</li><li>Dos</li></ul>');
  assert.equal(richText('Revisa quién lo envía y\nsi lo esperabas.'), '<p>Revisa quién lo envía y</p><p>si lo esperabas.</p>');
  assert.equal(richText('1. Llama a la ext. 123'), '<ol start="1"><li>Llama a la ext. 123</li></ol>');
});

test('markup typed by an editor is shown as text, never as HTML', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const html = richText([`${evil}\n· ${evil}`, `1. ${evil}`, `«${evil}`, `En lugar de: ${evil}`, `Aviso · ${evil}`, evil].join('\n\n'));
  assert.ok(!html.includes('<img'), html);
  assert.equal(html.split('&lt;img').length - 1, 7);
});

test('no published text is lost in the new layout', () => {
  const { news } = JSON.parse(readFileSync(path.join(ROOT_DIR, 'server/db/seed/content.json'), 'utf8'));
  const letters = (s) => s.replace(/[^\p{L}]/gu, '');
  for (const item of news) {
    const shown = letters(richText(item.body).replace(/<[^>]+>/g, ' ').replace(/&[#a-z0-9]+;/g, ' '));
    assert.equal(shown, letters(item.body), `entry ${item.id}`);
  }
});
