(() => {
  const panel = document.getElementById('ad-measurement');
  const allow = panel.querySelector('[data-ad-allow]');
  const decline = panel.querySelector('[data-ad-decline]');
  const status = panel.querySelector('[role="status"]');
  const key = 'vote-ad-measurement';
  let choice;
  let loaded = false;

  try { choice = localStorage.getItem(key); } catch {}

  function update() {
    allow.disabled = choice === 'allowed';
    decline.disabled = choice === 'declined';
    status.textContent = choice === 'allowed' ? status.dataset.allowed
      : choice === 'declined' ? status.dataset.declined : '';
  }

  function loadContainer() {
    if (loaded || document.documentElement.dataset.voteRedirecting ||
        location.protocol !== 'https:' || window.top !== window.self) return;
    // Do not hand unexpected URL parameters or fragments to advertising scripts.
    const allowedParams = /^(lang|twclid|utm_(source|medium|campaign|term|content|id))$/;
    const allowedHashes = ['', '#main', '#how', '#more', '#safety', '#about', '#ad-measurement'];
    if (!allowedHashes.includes(location.hash)) return;
    for (const [name, value] of new URLSearchParams(location.search)) {
      if (!allowedParams.test(name) || !/^[\w .~+-]{1,256}$/.test(value)) return;
    }

    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-TR3Z7MFN';
    document.head.append(script);
  }

  function setChoice(value) {
    choice = value;
    try { localStorage.setItem(key, value); } catch {}
    update();
    if (value === 'allowed') loadContainer();
    else if (loaded) location.reload();
  }

  allow.addEventListener('click', () => setChoice('allowed'));
  decline.addEventListener('click', () => setChoice('declined'));
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    choice = event.newValue;
    update();
    if (choice !== 'allowed' && loaded) location.reload();
  });
  update();
  panel.hidden = false;
  if (choice === 'allowed') loadContainer();
})();
