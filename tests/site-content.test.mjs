import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requiredPages, tokenizeHtml } from '../scripts/security-policy.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = 'https://votebettertogether.com';
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const parsed = new Map(requiredPages.map(file => [file, tokenizeHtml(read(file)).filter(t => !t.closing)]));
const attrs = (file, tag) => parsed.get(file).filter(t => t.name === tag).map(t => t.attributes);
const route = pathname => pathname.endsWith('/') ? pathname.slice(1) + 'index.html' : pathname.slice(1);

test('every internal navigation and asset URL resolves, including fragments and legacy aliases', () => {
  for (const [file, tokens] of parsed) {
    for (const token of tokens) {
      for (const key of ['href', 'src']) {
        if (!token.attributes.has(key)) continue;
        const url = new URL(token.attributes.get(key), `${site}/${file}`);
        if (url.origin !== site) continue;
        const target = route(url.pathname);
        assert.ok(fs.existsSync(path.join(root, target)), `${file}: missing ${target}`);
        if (url.hash) assert.ok(parsed.get(target)?.some(t => t.attributes.get('id') === decodeURIComponent(url.hash.slice(1))), `${file}: missing fragment ${url}`);
      }
    }
  }
  for (const match of read('assets/site.css').matchAll(/url\(([^)]+)\)/g)) {
    assert.ok(fs.existsSync(path.join(root, 'assets', match[1])), `missing CSS asset ${match[1]}`);
  }
});

test('public pages have unique headings, accurate canonical URLs and social previews', () => {
  const titles = new Set();
  for (const file of requiredPages.filter(f => f === 'index.html' || f.endsWith('/index.html') || f === '404.html')) {
    const tokens = parsed.get(file);
    assert.equal(tokens.filter(t => t.name === 'h1').length, 1, `${file}: one h1`);
    const ids = tokens.map(t => t.attributes.get('id')).filter(Boolean);
    assert.equal(new Set(ids).size, ids.length, `${file}: unique IDs`);
    const title = tokens.find(t => t.name === 'title').text;
    assert.ok(!titles.has(title), `${file}: duplicate title`); titles.add(title);
    assert.equal(attrs(file, 'link').find(a => a.get('rel') === 'canonical').get('href'), `${site}/${file.replace(/index\.html$/, '')}`);
    const metas = attrs(file, 'meta');
    for (const name of ['description', 'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt']) assert.ok(metas.some(a => a.get('name') === name && a.get('content')), `${file}: ${name}`);
    for (const image of attrs(file, 'img')) assert.ok(image.has('alt') && image.has('width') && image.has('height'), `${file}: accessible image with reserved dimensions`);
  }
});

test('sitemap indexes public documents and excludes auth, errors and duplicate aliases', () => {
  const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.deepEqual(urls, ['', 'tr/', 'privacy/', 'tr/privacy/', 'terms/', 'tr/terms/', 'support/', 'tr/support/', 'delete-account/', 'tr/delete-account/', 'child-safety/', 'tr/child-safety/', 'kvkk/', 'acik-riza/'].map(p => `${site}/${p}`));
  for (const file of ['auth/confirm/index.html', '404.html']) assert.ok(attrs(file, 'meta').some(a => a.get('name') === 'robots' && a.get('content').includes('noindex')));
  assert.ok(read('robots.txt').includes(`Sitemap: ${site}/sitemap.xml`));
  // AdMob's authorized seller: exactly the owner's publisher account, DIRECT, Google's certification id.
  assert.equal(read('app-ads.txt'), 'google.com, pub-8547648770010342, DIRECT, f08c47fec0942fa0\n');
});

test('footer identifies the operator and exposes required support and identity destinations', () => {
  for (const file of requiredPages.filter(f => f === 'index.html' || f.endsWith('/index.html') || f === '404.html')) {
    const footer = read(file).split('<footer class="foot">')[1];
    // Turkish pages (lang="tr") carry the same identity in Turkish, and their About is the Turkish homepage's.
    const tr = read(file).includes('<html lang="tr">');
    assert.ok(footer.includes(tr
      ? 'Toronto’da, <span itemprop="alternateName">CRN Studio</span> adıyla faaliyet gösteren <span itemprop="legalName">1001062572 Ontario Inc.</span> tarafından yapılmıştır.'
      : 'Made in Toronto by <span itemprop="legalName">1001062572 Ontario Inc.</span>, operating as <span itemprop="alternateName">CRN Studio</span>.'), file);
    assert.ok(!footer.includes('linkedin.com/in/'), file + ': no founder LinkedIn (the owner, 29 Nov 2026)');
    const t = p => tr ? '/tr' + p : p;
    for (const url of [t('/#about'), t('/privacy/'), t('/terms/'), t('/support/'), t('/delete-account/'), t('/child-safety/'), '/kvkk/', 'mailto:support@votebettertogether.com', 'https://www.linkedin.com/company/vote-better-together/']) assert.ok(footer.includes(`href="${url}"`), `${file}: footer ${url}`);
  }
  // The operator is named in every footer (the owner, 26 Oct 2026: no
  // founder block on the homepage). Since 29 Nov 2026 the operator is the
  // corporation 1001062572 Ontario Inc., trade name CRN Studio; VOTEBT is gone.
  const home = read('index.html');
  assert.ok(home.includes('itemtype="https://schema.org/Organization"'));
  assert.ok(home.includes('itemprop="legalName">1001062572 Ontario Inc.'));
  for (const file of ['index.html', 'privacy/index.html', 'terms/index.html', 'kvkk/index.html', 'child-safety/index.html', 'support/index.html']) {
    const html = read(file);
    assert.ok(!/VOTEBT|sole proprietorship|şahıs işletmesi/i.test(html), file + ': no trace of the old sole proprietorship');
  }
  assert.ok(read('privacy/index.html').includes('Name: 1001062572 Ontario Inc., operating as CRN Studio'), 'privacy names the controller');
  assert.ok(read('kvkk/index.html').includes('Unvanı: 1001062572 Ontario Inc., operating as CRN Studio'), 'KVKK names the controller');
});

test('all published pages use the current App Store artwork, and the homepage links to both store listings', () => {
  const icon = '/assets/img/app-store-icon.png';
  assert.ok(fs.existsSync(path.join(root, icon.slice(1))), 'official iOS icon file is present');
  for (const file of requiredPages.filter(f => f === 'index.html' || f.endsWith('/index.html') || f === '404.html')) {
    const html = read(file);
    assert.ok(html.includes('href="' + icon + '" type="image/png"'), file + ': current favicon');
    assert.ok(html.includes('src="' + icon + '"'), file + ': current brand');
    assert.ok(!html.includes('/assets/img/og.jpg'), file + ': old social artwork no longer referenced');
  }
  const home = read('index.html');
  assert.ok(home.includes('src="' + icon + '" width="112"'), 'download section uses current iOS icon');
  assert.ok(home.includes('href="https://apps.apple.com/app/id6817733699"'), 'official App Store link');
  // Google Play, live since November 2026: the hero pill and the closing button both lead to the listing.
  const play = 'href="https://play.google.com/store/apps/details?id=com.ahmettceren.voteclaude.rn"';
  assert.equal(home.split(play).length - 1, 2, 'official Google Play link, in the hero and in the closing section');
  assert.ok(!/coming soon/i.test(home), 'no store is announced as coming soon');
  // Each store link carries that store's own badge, kept as the store supplies it, in the hero and the closing section.
  for (const [badge, alt] of [['/assets/img/badges/app-store.svg', 'Download on the App Store'], ['/assets/img/badges/google-play.png', 'Get it on Google Play']]) {
    assert.ok(fs.existsSync(path.join(root, badge.slice(1))), badge + ' is present');
    assert.equal(home.split('src="' + badge + '"').length - 1, 2, badge + ' in the hero and in the closing section');
    assert.ok(home.includes('alt="' + alt + '"'), badge + ' has the store\'s own words as its text');
  }
  assert.ok(read('terms/index.html').includes('Vote is available on iPhone and Android.'), 'terms name both platforms');
  assert.ok(!home.includes('The Vote app icon: two overlapping circles'), 'obsolete icon description removed');
  const manifest = JSON.parse(read('site.webmanifest'));
  assert.ok(manifest.icons.every(iconEntry => iconEntry.src === icon), 'manifest icon stays current');
});

test('every English page has a Turkish twin: hreflang both ways, a link each way, the language line on the English side only', () => {
  for (const dir of ['', 'privacy/', 'terms/', 'support/', 'delete-account/', 'child-safety/']) {
    const en = read(dir + 'index.html'), tr = read('tr/' + dir + 'index.html');
    assert.ok(tr.includes('<html lang="tr">') && en.includes('<html lang="en">'), dir + ': languages marked');
    for (const html of [en, tr]) {
      for (const [lang, href] of [['en', `${site}/${dir}`], ['tr', `${site}/tr/${dir}`], ['x-default', `${site}/${dir}`]]) assert.ok(html.includes(`<link rel="alternate" hreflang="${lang}" href="${href}">`), `${dir}: hreflang ${lang}`);
    }
    assert.ok(en.includes(`href="/tr/${dir}" lang="tr" hreflang="tr">Türkçe</a>`), dir + ': Türkçe link to the twin');
    assert.ok(tr.includes(`href="/${dir}?lang=en" lang="en" hreflang="en">English</a>`), dir + ': English link to the twin, chosen');
    assert.ok(en.includes("location.replace('/tr'+location.pathname"), dir + ': language line on the English page');
    assert.ok(!tr.includes("location.replace('/tr'+location.pathname"), dir + ': no redirect on the Turkish page');
    if (dir) assert.ok(!tr.includes('<script'), dir + ': no script on the Turkish document');
    // No English words left in the Turkish page's own chrome.
    for (const word of ['Skip to content', 'All rights reserved', 'Privacy Policy</a>\n', 'On this page']) assert.ok(!tr.includes(word), `${dir}: Turkish chrome (${word})`);
  }
  // The Turkish legal pages are the app's Turkish texts, word for word.
  assert.ok(read('tr/privacy/index.html').includes('<h1>Gizlilik Politikası</h1>'));
  assert.ok(read('tr/terms/index.html').includes('<h1>Kullanım Koşulları</h1>'));
  assert.ok(read('tr/terms/index.html').includes('Topluluk Kuralları'));
});

test('Turkish visitors get the Turkish homepage, and each homepage names the other', () => {
  const home = read('index.html'), tr = read('tr/index.html');
  assert.ok(tr.includes('<html lang="tr">'), 'the Turkish homepage is marked Turkish');
  for (const html of [home, tr]) {
    for (const [lang, href] of [['en', `${site}/`], ['tr', `${site}/tr/`], ['x-default', `${site}/`]]) assert.ok(html.includes(`<link rel="alternate" hreflang="${lang}" href="${href}">`), `hreflang ${lang}`);
  }
  // The English homepage sends a browser whose first language is Turkish to /tr/; the Turkish page's English link opts out.
  assert.ok(home.includes("location.replace('/tr'+location.pathname"), 'language redirect on the English homepage');
  assert.ok(home.includes('href="/tr/" lang="tr" hreflang="tr">Türkçe</a>'), 'Türkçe link on the English homepage');
  assert.ok(tr.includes('href="/?lang=en" lang="en" hreflang="en">English</a>'), 'English link on the Turkish homepage opts out of the redirect');
  for (const homepage of [home, tr]) {
    assert.ok(homepage.includes('id="ad-measurement"'), 'measurement choice on each homepage');
    assert.ok(homepage.includes('data-ad-allow') && homepage.includes('data-ad-decline'), 'both choices are available');
  }
  for (const file of ['auth/confirm/index.html', 'privacy/index.html', 'tr/privacy/index.html', 'support/index.html', 'delete-account/index.html']) {
    assert.ok(!read(file).includes('googletagmanager.com'), `${file}: no measurement code or permissions`);
  }
  for (const store of ['https://apps.apple.com/app/id6817733699', 'https://play.google.com/store/apps/details?id=com.ahmettceren.voteclaude.rn']) assert.equal(tr.split(`href="${store}"`).length - 1, 2, store);
  for (const img of [...tr.matchAll(/src="(\/assets\/img\/screen-[^"]+)"/g)].map(m => m[1])) assert.ok(img.endsWith('-tr.webp'), `${img}: Turkish screens on the Turkish page`);
});

test('photo checks are described as the Privacy Policy describes them: automatic for clear cases, a person otherwise', () => {
  // The legal texts (Photos; Moderation): a new dating photo stays private until accepted, by a complete
  // low-risk automatic check (Google Cloud Vision, while on) or by a person. No page may say a person checks every photo.
  for (const file of ['index.html', 'tr/index.html', 'child-safety/index.html', 'tr/child-safety/index.html']) {
    const html = read(file);
    assert.ok(!/checks every new profile photo|checked by a person|classified automatically|bir insan kontrol eder|insanlar bakar|otomatik olarak sınıflandırılmaz/.test(html), `${file}: no claim that a person checks every photo`);
  }
  for (const file of ['child-safety/index.html', 'tr/child-safety/index.html']) assert.ok(read(file).includes('Google Cloud Vision'), `${file}: names the automatic check`);
});
