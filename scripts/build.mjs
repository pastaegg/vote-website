#!/usr/bin/env node
/* Builds votebettertogether.com: static pages, one hash-pinned auth script,
   no third-party assets or trackers.

     node scripts/build.mjs                         rebuild from src/
     node scripts/build.mjs ../vote-bettertogether-rn
       first copies the app's canonical legal text
       (www/app/i18n/legal/en.js) into src/legal-en.js, then rebuilds

   The website keeps a reviewed copy of the app's English legal drafts.
   The optional import replaces it: review changes and retain the factual
   corrections documented in README.md before committing.
   Only the website sections in WEB below are written here (a summary,
   this website, contact). */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { languageScript } from './security-policy.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appRepo = process.argv[2];
if (appRepo) {
  const src = path.resolve(appRepo, 'www/app/i18n/legal/en.js');
  fs.copyFileSync(src, path.join(root, 'src/legal-en.js'));
  console.log(`Copied legal text from ${src}`);
}
const legal = (await import(pathToFileURL(path.join(root, 'src/legal-en.js')).href + `?t=${Date.now()}`)).default;
/* The KVKK Aydınlatma Metni and Açık Rıza Metni exist only in Turkish (the
   app's www/app/i18n/legal/tr.js, copied word for word). */
const kvkk = (await import(pathToFileURL(path.join(root, 'src/legal-tr-kvkk.js')).href + `?t=${Date.now()}`)).default;

const SITE = 'https://votebettertogether.com';
const NAME = 'Vote: Better Together';
const EMAIL = 'support@votebettertogether.com';
const YEAR = 2026;
/* The values the app's legal text leaves open ({controllerName} …), the same
   as the app's build (mobile/eas.json in the app repo); an environment
   variable overrides one. */
const VALUES = {
  controllerName: process.env.LEGAL_CONTROLLER_NAME || '1001062572 Ontario Inc., operating as CRN Studio',
  controllerAddress: process.env.LEGAL_CONTROLLER_ADDRESS || 'Toronto, Ontario, Canada',
  contact: process.env.SUPPORT_CONTACT || EMAIL,
  hostingRegion: process.env.LEGAL_HOSTING_REGION || 'Canada (Central)'
};
const fill = t => String(t).replace(/\{(controllerName|controllerAddress|contact|hostingRegion)\}/g, (_, k) => VALUES[k]);
/* A section's text: blank lines part paragraphs, single line breaks stay. */
const toHtml = t => fill(t).split(/\n{2,}/).map(par => `<p>${linkEmail(esc(par)).replaceAll('\n', '<br>')}</p>`).join('');
const rowsOf = doc => Object.values(doc.sections).map(([h, t]) => [fill(h), toHtml(t)]);

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[‘’“”"']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const linkEmail = s => s.replaceAll(EMAIL, `<a href="mailto:${EMAIL}">${EMAIL}</a>`);
const read = f => fs.readFileSync(path.join(root, 'src', f), 'utf8');

// The app icon (the 1.1.2 Eros painting), small, beside the name.
const MARK = '<img src="/assets/img/app-store-icon.png" width="34" height="34" alt="" decoding="async">';

const digest = value => crypto.createHash('sha256').update(value).digest('base64');
const cssBytes = fs.readFileSync(path.join(root, 'assets/site.css'));
const cssIntegrity = `sha256-${digest(cssBytes)}`;
const cssHref = `/assets/site.css?v=${crypto.createHash('sha256').update(cssBytes).digest('hex').slice(0,16)}`;
// GitHub Pages does not apply custom response headers from this repository.
// Put the policies before *any* resource; header-only controls are documented
// in SECURITY.md rather than represented by ineffective http-equiv tags.
const policy = (script = "'none'", connect = "'none'") =>
  `default-src 'none'; script-src ${script}; script-src-attr 'none'; style-src 'self'; style-src-attr 'none'; font-src 'self'; img-src 'self'; manifest-src 'self'; connect-src ${connect}; object-src 'none'; frame-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'; upgrade-insecure-requests`;
const securityHead = csp => `<meta name="referrer" content="no-referrer">\n<meta http-equiv="Content-Security-Policy" content="${esc(csp).replaceAll('&#39;', "'")}">\n`;

/* The two homepages name each other (hreflang); Turkish visitors are sent to
   /tr/ by the English homepage's one pinned line (languageScript). */
const ALTERNATES = `<link rel="alternate" hreflang="en" href="${SITE}/">\n<link rel="alternate" hreflang="tr" href="${SITE}/tr/">\n<link rel="alternate" hreflang="x-default" href="${SITE}/">\n`;

function layout({ file, title, description, current = '', body, head = '', csp = policy(), lang = 'en' }) {
  const tr = lang === 'tr';
  const home = tr ? '/tr/' : '/';
  const url = SITE + '/' + file.replace(/index\.html$/, '');
  const fullTitle = title ? `${title} · ${NAME}` : tr ? `${NAME} · Aşkın gözü kördür, topluluğun değil` : `${NAME} · People help people find people`;
  const link = (href, label, cls = '') =>
    `<a href="${href}"${cls ? ` class="${cls}"` : ''}${current === href ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
${securityHead(csp)}${head}<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0F1310" media="(prefers-color-scheme: dark)">
<meta name="color-scheme" content="light dark">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(title || NAME)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/assets/img/app-store-icon.png">
<meta property="og:image:width" content="1024">
<meta property="og:image:height" content="1024">
<meta property="og:image:alt" content="Vote: Better Together official App Store icon">
<meta property="og:locale" content="${lang === 'tr' ? 'tr_TR' : 'en_CA'}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title || NAME)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE}/assets/img/app-store-icon.png">
<meta name="twitter:image:alt" content="Vote: Better Together official App Store icon">
<link rel="icon" href="/assets/img/app-store-icon.png" type="image/png" sizes="1024x1024">
<link rel="apple-touch-icon" href="/assets/img/app-store-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/assets/fonts/fraunces-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${cssHref}" integrity="${cssIntegrity}" crossorigin="anonymous">
</head>
<body>
<a class="skip" href="#main">${tr ? 'İçeriğe geç' : 'Skip to content'}</a>
<header class="top">
  <div class="wrap">
    <a class="brand" href="${home}" aria-label="${NAME}, ${tr ? 'ana sayfa' : 'home'}">${MARK}<span>Vote<small>Better Together</small></span></a>
    <nav class="nav" aria-label="${tr ? 'Ana menü' : 'Main'}">
${tr ? `      ${link('/tr/#how', 'Nasıl çalışır', 'hide-sm')}
      ${link('/kvkk/', 'KVKK')}
      ${link('/privacy/', 'Gizlilik', 'hide-sm')}
      ${link('/support/', 'Destek')}
      <a href="/?lang=en" lang="en" hreflang="en">English</a>` : `      ${link('/#how', 'How it works', 'hide-sm')}
      ${link('/privacy/', 'Privacy')}
      ${link('/terms/', 'Terms', 'hide-sm')}
      ${link('/support/', 'Support')}
      <a href="/tr/" lang="tr" hreflang="tr">Türkçe</a>`}
    </nav>
  </div>
</header>
<main id="main" tabindex="-1">
${body}
</main>
<footer class="foot">
  <div class="wrap">
${tr ? `    <div class="foot-identity" id="about" itemscope itemtype="https://schema.org/Organization"><p>© ${YEAR} <span itemprop="name">${NAME}</span>. Tüm hakları saklıdır.</p><p>Toronto’da, <span itemprop="alternateName">CRN Studio</span> adıyla faaliyet gösteren <span itemprop="legalName">1001062572 Ontario Inc.</span> tarafından yapılmıştır.</p><a href="mailto:${EMAIL}" itemprop="email">${EMAIL}</a></div>
    <nav aria-label="Alt menü">
      <a href="/tr/">Ana sayfa</a>
      <a href="/tr/#about">Hakkımızda</a>
      <a href="/kvkk/">KVKK Aydınlatma Metni</a>
      <a href="/acik-riza/">Açık Rıza Metni</a>
      <a href="/privacy/" lang="en">Privacy Policy</a>
      <a href="/terms/" lang="en">Terms of Use</a>
      <a href="/support/" lang="en">Support</a>
      <a href="/child-safety/" lang="en">Child safety</a>
      <a href="/delete-account/" lang="en">Delete your account</a>
    </nav>
    <nav class="foot-social" aria-label="LinkedIn">
      <a href="https://www.linkedin.com/company/vote-better-together/" rel="noopener noreferrer">LinkedIn</a>
    </nav>` : `    <div class="foot-identity" id="about" itemscope itemtype="https://schema.org/Organization"><p>© ${YEAR} <span itemprop="name">${NAME}</span>. All rights reserved.</p><p>Made in Toronto by <span itemprop="legalName">1001062572 Ontario Inc.</span>, operating as <span itemprop="alternateName">CRN Studio</span>.</p><a href="mailto:${EMAIL}" itemprop="email">${EMAIL}</a></div>
    <nav aria-label="Footer">
      <a href="/">Home</a>
      <a href="/#about">About</a>
      <a href="/privacy/">Privacy Policy</a>
      <a href="/terms/">Terms of Use</a>
      <a href="/support/">Support</a>
      <a href="/child-safety/">Child safety</a>
      <a href="/delete-account/">Delete your account</a>
      <a href="/kvkk/" lang="tr">KVKK Aydınlatma Metni</a>
    </nav>
    <nav class="foot-social" aria-label="LinkedIn">
      <a href="https://www.linkedin.com/company/vote-better-together/" rel="noopener noreferrer">Company LinkedIn</a>
    </nav>`}
  </div>
</footer>
</body>
</html>
`;
}

/* A document page: header, table of contents, then parts of sections. */
function docPage({ file, title, description, lead, current, intro = '', parts, after = '', updated = '', lang = 'en', version = legal.version }) {
  const tr = lang === 'tr';
  const used = new Set();
  const id = h => { let s = slug(h) || 'section', n = s, i = 2; while (used.has(n)) n = `${s}-${i++}`; used.add(n); return n; };
  const toc = [];
  const html = parts.map(part => {
    const rows = part.rows.map(([h, p]) => {
      const sid = id(h);
      toc.push([sid, h]);
      return `<section id="${sid}"><h2>${esc(h)}</h2>${p.startsWith('<') ? p : `<p>${linkEmail(esc(p))}</p>`}</section>`;
    }).join('\n');
    return `${part.title ? `<h2 class="part">${esc(part.title)}</h2>` : ''}${part.lead ? `<p class="part-lead">${esc(part.lead)}</p>` : ''}\n${rows}`;
  }).join('\n');
  const body = `<header class="doc-head"><div class="wrap">
  <p class="eyebrow">${NAME}</p>
  <h1>${esc(title)}</h1>
  <p class="lead">${lead}</p>
  <div class="meta">${tr ? `<span>Sürüm ${esc(version)}</span><span>Türkçe</span><span>18 yaş ve üzeri içindir</span>` : `<span>${updated ? `Last updated ${esc(updated)}` : `Version ${esc(version)}`}</span><span>English</span><span>For people 18 and older</span>`}</div>
</div></header>
<div class="doc"><div class="wrap doc-grid">
${intro ? `<div class="doc-intro">${intro}</div>` : ''}
<nav class="toc" aria-label="${tr ? 'Bu sayfada' : 'On this page'}"><b>${tr ? 'Bu sayfada' : 'On this page'}</b><ol>${toc.map(([sid, h]) => `<li><a href="#${sid}">${esc(h)}</a></li>`).join('')}</ol></nav>
<div class="doc-body">
${html}
${after}
</div>
</div></div>`;
  return layout({ file, title, description, current, body, lang });
}

/* Website-only sections. The other sections use the reviewed legal copy. */
const WEB = {
  privacyIntro: [
    ['Privacy at a glance', `<ul><li>Choose audiences for profile sections and photos.</li><li>Community summaries do not name the members who voted on your pairs.</li><li>Use the helper setup to vote without appearing in Discover or pairs, subject to reader eligibility.</li><li>Photo links are short-lived; an issued link or a photo already on a screen may remain visible for a time.</li><li>Export your data or request account deletion in Settings. <a href="/delete-account/">Account deletion instructions</a> explain retained data and the email option.</li></ul>`]
  ],
  privacyOutro: [
    ['Türkiye: KVKK', '<p lang="tr">Türkiye’deki kişiler için <a href="/kvkk/">KVKK Aydınlatma Metni</a> ve <a href="/acik-riza/">Açık Rıza Metni</a> Türkçe ve bağlayıcıdır.</p>'],
    ['This website', '<p>votebettertogether.com sets no cookies and uses no analytics, ads or trackers. It is hosted on GitHub Pages, which may keep technical logs such as IP addresses to keep the service secure.</p>']
  ],
  termsOutro: [
    ['Privacy', '<p>How Vote handles your information is described in the <a href="/privacy/">Privacy Policy</a>.</p>'],
    ['Contact', `<p>Questions about these terms: <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>`]
  ]
};

const pages = {};

pages['index.html'] = layout({
  file: 'index.html',
  csp: policy(`'sha256-${digest(languageScript)}'`),
  head: `<script>${languageScript}</script>\n<meta name="google-site-verification" content="QsnZOQgOm-0g0jdixJW8R7ctzlFytoEGCBxh9Opx0Fk">\n${ALTERNATES}`,
  description: 'Vote: Better Together is a Toronto-based social dating startup. Meet people, vote on potential couples, and connect only when both people choose to.',
  body: read('home.html').replaceAll('{{MARK}}', MARK)
});

pages['tr/index.html'] = layout({
  file: 'tr/index.html',
  lang: 'tr',
  head: ALTERNATES,
  description: 'Vote: Better Together, Toronto merkezli bir tanışma uygulaması. Topluluk çiftleri okur, yakışan iki kişi tanıştırılır; sohbet ancak ikisi de evet derse açılır.',
  body: read('home-tr.html').replaceAll('{{MARK}}', MARK)
});

pages['privacy/index.html'] = docPage({
  file: 'privacy/index.html',
  title: 'Privacy Policy',
  current: '/privacy/',
  description: 'What Vote stores, who can see it, and how you export or delete your data.',
  lead: 'What Vote stores, who can see it, and how you stay in control.',
  intro: '<p class="note">This website’s policy is available in English. The app has its own language options.</p>',
  parts: [
    { rows: WEB.privacyIntro },
    { title: 'The policy', rows: rowsOf(legal.docs.privacy) },
    { title: 'More about your privacy', rows: WEB.privacyOutro }
  ]
});

pages['terms/index.html'] = docPage({
  file: 'terms/index.html',
  title: 'Terms of Use',
  current: '/terms/',
  description: 'The terms for using Vote: Better Together, including subscriptions and the community guidelines.',
  lead: 'The terms for using Vote, and the community guidelines everyone agrees to.',
  intro: '<p class="note">Vote is available on iPhone and Android. Subscription purchases apply only where offered. These terms are available in English on this website.</p>',
  parts: [
    { title: 'Terms', rows: rowsOf(legal.docs.terms) },
    { title: legal.docs.guidelines.title, rows: rowsOf(legal.docs.guidelines) },
    { title: 'Also', rows: WEB.termsOutro }
  ]
});

pages['support/index.html'] = docPage({
  file: 'support/index.html',
  title: 'Support',
  current: '/support/',
  description: 'Get help with Vote: account, sign-in, safety, reporting someone, appeals and deleting your account.',
  lead: 'Email us for help with Vote. If you have access to the app, you can also use Settings › Help &amp; support.',
  intro: `<div class="cards">
  <a href="mailto:${EMAIL}"><b>E-mail us</b><span>${EMAIL}</span></a>
  <a href="/delete-account/"><b>Delete your account</b><span>In the app, or by e-mail</span></a>
  <a href="/privacy/"><b>Privacy Policy</b><span>What Vote stores and who sees it</span></a>
  <a href="/terms/"><b>Terms of Use</b><span>Including subscriptions and refunds</span></a>
</div>`,
  parts: [
    { rows: rowsOf(legal.docs.support) },
    { title: 'Staying safe', rows: [
      ['Keep it on Vote', 'Chat here until you’re comfortable. Be wary of anyone who rushes you off the app.'],
      ['Meet in public', 'For first dates, choose a public place and tell a friend where you’ll be.'],
      ['Never send money', 'Report anyone who asks for money, gift cards or crypto.'],
      ['Trust your instincts', 'Use the safety menu to unmatch, block or report a concern, or email support if you cannot use the app.']
    ] },
    { title: 'Contact', rows: [
      ['Who operates Vote', 'Vote: Better Together is independently developed and operated by 1001062572 Ontario Inc., operating as CRN Studio, a corporation incorporated in Ontario and based in Toronto, Ontario, Canada.'],
      ['If you can’t use the app', `<p>Write to <a href="mailto:${EMAIL}">${EMAIL}</a>. Send it from the e-mail address of your Vote account if you can, or tell us how you sign in (Apple, Google or e-mail), so we can find your account.</p>`]
    ] }
  ]
});

pages['child-safety/index.html'] = docPage({
  file: 'child-safety/index.html',
  title: 'Child Safety Standards',
  current: '',
  description: 'Vote: Better Together is for adults 18 and older. How Vote prohibits child sexual abuse and exploitation, how to report it, and what Vote does.',
  lead: 'Vote is for adults only. Nothing sexual involving a minor is allowed, and we act on every report.',
  updated: '26 October 2026',
  intro: `<p class="note">To raise a child safety concern outside the app, email <a href="mailto:${EMAIL}">${EMAIL}</a> with “Child safety” in the subject. Please do not attach or forward any image. If a child or anyone else is in immediate danger, contact local emergency services first: Vote cannot send help.</p>`,
  parts: [{ rows: [
    ['Our standard', '<p>Vote: Better Together is operated by 1001062572 Ontario Inc., operating as CRN Studio, a corporation in Toronto, Ontario, Canada. Our <a href="/terms/">Terms of Use</a> and Community guidelines forbid anything sexual involving a minor, in dating or in Community. This covers child sexual abuse and exploitation (CSAE) and child sexual abuse material (CSAM), and an adult seeking sexual contact with a minor. We have zero tolerance: it leads to removal.</p>'],
    ['Adults only', '<p>Vote is only for people aged 18 or over. The app checks your age from your birth date when you join. Members can report someone who may be under 18, and those reports are handled first. When we learn that an account belongs to someone under 18, we close it and delete its data, except what we must keep for safety or by law. A photo that shows anyone under 18, even with the member, is turned down.</p>'],
    ['Every new profile photo is checked by a person', '<p>A person on Vote’s team checks every new profile photo before anyone else sees it. Until then it shows as “In review”. Vote uses no automated face recognition, and no profile photo is classified automatically.</p>'],
    ['How to report in the app', '<p>On any profile, pair, introduction or chat, open the menu and choose Report. Reports can also be made about a chat photo and about Community profiles, rooms, posts, comments and messages. “Underage” is one of the reasons you can choose. Reports are confidential: the person is never told who reported them. By default, reporting someone also blocks them.</p><p>You can also block from the same menu. A block works at once and both ways, and a match, chat or introduction it ended stays closed. If you can’t open the app, email <a href="mailto:' + EMAIL + '">' + EMAIL + '</a> with “Child safety” in the subject.</p>'],
    ['What Vote does when a report arrives', '<p>People on Vote’s team review reports; decisions are never made by software alone. A report that a member may be under 18 is urgent and is posted to the safety team at once. In summary:</p><ul><li>The account is paused at once while the report is checked.</li><li>The content is removed from view, and the account is banned. The ban list stops the same e-mail address, sign-in or phone from starting again.</li><li>Evidence is preserved: a reported chat photo is kept while the report is active, and the safety team keeps a copy of the last 20 messages, the reported profile’s text and the IDs of its photos. This copy is kept for 90 days after the report is closed, and longer if the safety team must keep it for a legal or safety reason. Only the safety team can open it, and every opening is recorded.</li><li>Staff do not copy, forward or share the material. Nothing is sent anywhere except through an authority’s own reporting system.</li><li>Confirmed child sexual abuse material is reported the same day to Cybertip.ca (the Canadian Centre for Child Protection), the organisation designated under Canada’s law on mandatory reporting of Internet child pornography. Where that law applies, the police are also notified and the related data is preserved for the period it sets. For members in the United States, the report goes to the NCMEC CyberTipline. In other countries, it goes to the national hotline or to the police.</li></ul>'],
    ['Compliance', '<p>Vote follows the child safety laws that apply to it, including Canadian law on reporting child sexual abuse material. When an authority asks for information, Vote asks for the legal process that applies, and gives only what that process requires.</p>'],
    ['Child safety contact', `<p>Email <a href="mailto:${EMAIL}">${EMAIL}</a> with “Child safety” in the subject. In the app, you can also use Settings › Help &amp; support and choose “Safety”. Read more in the <a href="/terms/">Terms of Use</a>, the <a href="/privacy/">Privacy Policy</a> and <a href="/support/">Support</a>.</p>`]
  ] }]
});

pages['delete-account/index.html'] = docPage({
  file: 'delete-account/index.html',
  title: legal.docs.deletion.title,
  current: '',
  description: 'How to delete your Vote: Better Together account and data, in the app or by e-mail, and what is deleted or kept.',
  lead: 'In the app at any time, or by e-mail if you can’t sign in.',
  intro: `<p class="note">To request deletion without opening the app, email <a href="mailto:${EMAIL}">${EMAIL}</a> with “Account deletion” in the subject. Don’t send your password or a sign-in code. <a href="/privacy/">Read the Privacy Policy</a> for more about retained data.</p>`,
  parts: [{ rows: rowsOf(legal.docs.deletion) }]
});

/* The KVKK texts for people in Türkiye, in Turkish only (the Privacy
   Policy's Türkiye section says they are linked here). */
pages['kvkk/index.html'] = docPage({
  file: 'kvkk/index.html',
  lang: 'tr',
  version: kvkk.version,
  title: kvkk.docs.kvkk.title,
  current: '',
  description: '6698 sayılı KVKK uyarınca Vote: Better Together kullanıcılarına yönelik aydınlatma metni.',
  lead: 'Kişisel verilerinizin nasıl işlendiği ve KVKK kapsamındaki haklarınız.',
  intro: '<p class="note">Bu metin Türkçe olarak bağlayıcıdır. Özel nitelikli veriler için <a href="/acik-riza/">Açık Rıza Metni</a>’ne, genel bilgi için <a href="/privacy/">Privacy Policy</a> sayfasına bakabilirsiniz.</p>',
  parts: [{ rows: rowsOf(kvkk.docs.kvkk) }]
});

pages['acik-riza/index.html'] = docPage({
  file: 'acik-riza/index.html',
  lang: 'tr',
  version: kvkk.version,
  title: kvkk.docs.consent.title,
  current: '',
  description: 'Vote: Better Together özel nitelikli kişisel veriler için açık rıza metni (KVKK m. 6).',
  lead: 'Özel nitelikli bilgileriniz için isteğe bağlı açık rıza.',
  intro: '<p class="note">Bu metin Türkçe olarak bağlayıcıdır. Açık rıza uygulama içinde verilir ve Ayarlar’dan dilediğiniz zaman geri alınabilir. Ayrıntılar: <a href="/kvkk/">KVKK Aydınlatma Metni</a>.</p>',
  parts: [{ rows: rowsOf(kvkk.docs.consent) }]
});

/* The page Vote's sign-up and password-reset emails link to (the app
   repo's supabase/templates): it hands the link to the app, or confirms a
   sign-up here on a computer (src/email-link.js, words in
   src/email-link.json). The email page's script: inline, pinned by its hash
   in a Content-Security-Policy that lets it talk only to Vote's sign-in
   service (Supabase Auth). Not indexed; the app repo's deploy checks it is
   published before the emails point here (data-vote-email-link). */
const linkWords = JSON.parse(read('email-link.json'));
// JSON in an inline script must not be able to close its HTML script element.
const scriptJson = value => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
const linkScript = read('email-link.js').replace('__STRINGS__', () => scriptJson(linkWords));
const linkHash = digest(linkScript);
pages['auth/confirm/index.html'] = layout({
  file: 'auth/confirm/index.html',
  title: 'Email link',
  description: 'Opens Vote to confirm your email or choose a new password.',
  csp: policy(`'sha256-${linkHash}'`, 'https://usuyyubmjwayrliadrax.supabase.co/auth/v1/verify https://usuyyubmjwayrliadrax.supabase.co/auth/v1/logout'),
  head: `<meta name="robots" content="noindex, nofollow, noarchive">
<script>${linkScript}</script>
`,
  body: `<section class="closing linkpage" data-vote-email-link><div class="wrap">
<div class="mark">${MARK}</div>
<h1 id="lp-title">${esc(linkWords.en.opening)}</h1>
<p class="lead" id="lp-text">${esc(linkWords.en.openHint)}</p>
<div class="cta"><a class="btn solid" id="lp-open" href="/" hidden>${esc(linkWords.en.open)}</a><button class="btn solid" id="lp-confirm" type="button" hidden>${esc(linkWords.en.confirm)}</button><button class="btn" id="lp-here" type="button" hidden>${esc(linkWords.en.here)}</button></div>
<noscript><p class="lead">Open this email on your phone, in Vote.</p></noscript>
</div></section>`
});

/* The flat addresses (privacy.html …) some listings and older builds use
   lead to the pages. */
const moved = to => `<!doctype html><html lang="en"><head><meta charset="utf-8">${securityHead(policy())}<title>${NAME}</title><link rel="canonical" href="${SITE}${to}"><meta http-equiv="refresh" content="0; url=${to}"></head><body><p><a href="${to}">${SITE}${to}</a></p></body></html>\n`;
for (const p of ['privacy', 'terms', 'support', 'delete-account']) pages[`${p}.html`] = moved(`/${p}/`);

pages['404.html'] = layout({
  file: '404.html',
  title: 'Page not found',
  description: 'This page doesn’t exist.',
  head: '<meta name="robots" content="noindex, follow">',
  body: `<section class="closing linkpage no-border"><div class="wrap"><div class="mark">${MARK}</div><h1>Nothing here.</h1><p class="lead">This page doesn’t exist, or it moved.</p><div class="cta"><a class="btn solid" href="/">Go home</a><a class="btn" href="/support/">Support</a></div></div></section>`
});

for (const [file, html] of Object.entries(pages)) {
  const out = path.join(root, file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
}

const urls = ['', 'tr/', 'privacy/', 'terms/', 'support/', 'delete-account/', 'child-safety/', 'kvkk/', 'acik-riza/'];
fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${SITE}/${u}</loc></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(root, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
// Google AdMob's authorized sellers file (app-ads.txt, the IAB standard):
// the one AdMob publisher account that may sell the app's ad space (the
// owner's AdMob account, 23 Oct 2026; the app's App ID carries the same id).
fs.writeFileSync(path.join(root, 'app-ads.txt'), 'google.com, pub-8547648770010342, DIRECT, f08c47fec0942fa0\n');
fs.writeFileSync(path.join(root, 'site.webmanifest'), JSON.stringify({
  name: NAME, short_name: 'Vote', start_url: '/', display: 'browser', background_color: '#FFFFFF', theme_color: '#FFFFFF',
  icons: [{ src: '/assets/img/app-store-icon.png', sizes: '1024x1024', type: 'image/png' }]
}, null, 2) + '\n');

const securityTxt = `Contact: mailto:${EMAIL}
Expires: 2027-04-04T00:00:00Z
Preferred-Languages: en, tr
Canonical: ${SITE}/.well-known/security.txt
Policy: https://github.com/pastaegg/vote-website/blob/main/SECURITY.md
`;
fs.mkdirSync(path.join(root, '.well-known'), { recursive: true });
fs.writeFileSync(path.join(root, '.well-known/security.txt'), securityTxt);
fs.writeFileSync(path.join(root, 'security.txt'), securityTxt);

console.log(`Built ${Object.keys(pages).length} pages (legal text version ${legal.version})`);
