/* A friend's link (the app's bt_friend_link_create): https://votebettertogether.com/f/#<token>. Where Vote is installed the
   phone opens the app itself; this page is what everyone else sees: get Vote, then open it with the same token. The token
   stands behind the #, so it is never sent to a server; the page sends nothing and keeps nothing. */
(function () {
  'use strict';
  var STRINGS = __STRINGS__;
  var own = function (tag) { return Object.prototype.hasOwnProperty.call(STRINGS, tag); };
  function pick(tags) {
    for (var i = 0; i < tags.length; i++) {
      var tag = String(tags[i] || ''), lower = tag.toLowerCase();
      if (own(tag)) return tag;
      if (/^zh-(hant|tw|hk|mo)/.test(lower)) return 'zh-Hant';
      if (/^zh/.test(lower)) return 'zh-Hans';
      if (own(lower.split('-')[0])) return lower.split('-')[0];
    }
    return 'en';
  }
  var lang = pick(navigator.languages || [navigator.language]);
  var t = STRINGS[lang];
  var found = /^#([0-9a-f]{32})$/i.exec(location.hash || '');
  document.addEventListener('DOMContentLoaded', function () {
    var $ = function (id) { return document.getElementById(id); };
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $('fl-title').textContent = found ? t.title : t.brokenTitle;
    $('fl-text').textContent = found ? t.text : t.brokenText;
    var open = $('fl-open');
    open.textContent = t.open;
    open.hidden = !found;
    if (found) open.href = 'vote-rn://f/#' + found[1].toLowerCase();
  });
})();
