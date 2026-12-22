import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const words = JSON.parse(read('src/friend-link.json'));
const token = '0123456789abcdef0123456789abcdef';
function open(hash, languages = ['en-US']) {
  const nodes = {}, listeners = {};
  const node = id => (nodes[id] ??= { textContent: '', hidden: true, href: '/' });
  const documentElement = {};
  vm.runInNewContext(read('src/friend-link.js').replace('__STRINGS__', () => JSON.stringify(words)), {
    location: { hash }, navigator: { languages },
    document: { documentElement, getElementById: node, addEventListener: (n, f) => { listeners[n] = f; } }
  });
  listeners.DOMContentLoaded();
  return { nodes, documentElement };
}
test('a whole link opens the app with its token', () => {
  const { nodes } = open('#' + token);
  assert.equal(nodes['fl-open'].href, 'vote-rn://f/#' + token);
  assert.equal(nodes['fl-open'].hidden, false);
  assert.equal(nodes['fl-title'].textContent, words.en.title);
});
test('anything else opens nothing', () => {
  for (const hash of ['', '#', '#x', '#' + token + '0', '#javascript:alert(1)', '#' + token + '&x=1']) {
    const { nodes } = open(hash);
    assert.deepEqual([hash, nodes['fl-open'].hidden, nodes['fl-open'].href], [hash, true, '/']);
    assert.equal(nodes['fl-title'].textContent, words.en.brokenTitle);
  }
});
test('in the visitor’s language, Arabic from the right', () => {
  assert.equal(open('#' + token, ['tr-TR']).nodes['fl-title'].textContent, words.tr.title);
  assert.equal(open('#' + token, ['zh-TW']).documentElement.lang, 'zh-Hant');
  assert.equal(open('#' + token, ['ar']).documentElement.dir, 'rtl');
  for (const w of Object.values(words)) assert.deepEqual(Object.keys(w), Object.keys(words.en));
});
test('both copies of the Apple file hand /f/ to the app', () => {
  for (const f of ['apple-app-site-association', '.well-known/apple-app-site-association']) {
    const d = JSON.parse(read(f)).applinks.details[0];
    assert.deepEqual(d.paths, ['/auth/confirm/*', '/f/*']);
    assert.deepEqual(d.components.map(c => c['/']), ['/auth/confirm/*', '/f/*']);
  }
});
