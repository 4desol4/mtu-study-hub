/* MTU Study Hub: shared script (runs on every page)
   1. Builds the header and footer, so you edit the menu in ONE place (PAGES below)
   2. Dark / light theme toggle (remembers your choice)
   3. Animated sky: stars and shooting stars (dark), clouds and light specks (light)
   4. The account button in the header ("Log in", or your initial and display name)
      auth.js must load BEFORE this file so we know who is logged in.
*/
(function () {
  'use strict';

  var root = document.documentElement;

  /* ---------- 1. Header and footer ---------- */
  var PAGES = [
    ['index.html', 'Home'],
    ['past-questions.html', 'Past questions'],
    ['courses.html', 'Courses and books'],
    ['learn.html', 'Learn online'],
    ['discussion.html', 'Discussion'],
    ['saved.html', 'Saved']
  ];

  var current = (location.pathname.split('/').pop() || 'index.html');

  var BOOK_ICON =
    '<svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M16 8c-3-2.2-7-2.8-11-2v18c4-.8 8-.2 11 2 3-2.2 7-2.8 11-2V6c-4-.8-8-.2-11 2z"/><path d="M16 8v18"/></svg>';
  var SUN_ICON =
    '<svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var MOON_ICON =
    '<svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M21 14.5A9 9 0 1 1 11.5 3a7 7 0 0 0 9.5 11.5z"/></svg>';

  var headerSlot = document.getElementById('siteHeader');
  if (headerSlot) {
    var header = document.createElement('header');
    header.className = 'site-header';
    var links = PAGES.map(function (p) {
      return '<a href="' + p[0] + '"' + (p[0] === current ? ' aria-current="page"' : '') + '>' + p[1] + '</a>';
    }).join('');
    header.innerHTML =
      '<div class="container header-inner">' +
        '<a class="brand" href="index.html">' + BOOK_ICON + '<span>MTU Study Hub</span></a>' +
        '<nav class="nav" aria-label="Main">' + links + '</nav>' +
        '<div class="header-tools">' +
          '<a id="accountLink" class="account-chip neo" href="account.html"></a>' +
          '<button id="themeToggle" class="theme-toggle neo" type="button" aria-label="Switch to light mode" aria-pressed="true">' +
            SUN_ICON + MOON_ICON +
          '</button>' +
        '</div>' +
      '</div>';
    headerSlot.replaceWith(header);   // replaceWith keeps the header a direct child of <body>, so it can stick

    // On phones the menu is one line you swipe sideways: make sure the current page is in view.
    var nav = header.querySelector('.nav'), here = header.querySelector('.nav [aria-current="page"]');
    if (nav && here && nav.scrollWidth > nav.clientWidth) {
      nav.scrollLeft = here.offsetLeft - (nav.clientWidth - here.offsetWidth) / 2;
    }
  }

  /* A bar at the top when the device loses its connection, so a failed load makes sense. */
  var offlineBar = document.createElement('div');
  offlineBar.className = 'offline-bar';
  offlineBar.setAttribute('role', 'status');
  offlineBar.textContent = 'You are offline. Pages will load again when your connection comes back.';
  function paintOnline() { offlineBar.hidden = navigator.onLine !== false; }
  paintOnline();
  document.body.insertBefore(offlineBar, document.body.firstChild);
  window.addEventListener('online', paintOnline);
  window.addEventListener('offline', paintOnline);

  var footerSlot = document.getElementById('siteFooter');
  if (footerSlot) {
    var footer = document.createElement('footer');
    footer.className = 'site-footer';
    footer.innerHTML =
      '<div class="container"><span>MTU Study Hub</span></div>';
    footerSlot.replaceWith(footer);
  }

  /* ---------- 4. Account button ---------- */
  var accountLink = document.getElementById('accountLink');
  function paintAccount() {
    if (!accountLink) { return; }
    var user = window.HubAuth ? window.HubAuth.cached() : null;
    accountLink.textContent = '';
    if (current === 'account.html') { accountLink.setAttribute('aria-current', 'page'); }
    if (user) {
      var dot = document.createElement('span');
      dot.className = 'avatar';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = window.HubAuth.initial(user.displayName);
      var nm = document.createElement('span');
      nm.className = 'account-name';
      nm.textContent = user.displayName;        // textContent: a name can never run as code
      accountLink.appendChild(dot);
      accountLink.appendChild(nm);
      accountLink.setAttribute('aria-label', 'Your account: ' + user.displayName);
    } else {
      accountLink.textContent = 'Log in';
      accountLink.setAttribute('aria-label', 'Log in or create an account');
    }
  }
  paintAccount();
  if (window.HubAuth) { window.HubAuth.onChange(paintAccount); }

  /* ---------- 2. Theme toggle ---------- */
  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem('hub-theme', theme); } catch (e) { /* storage blocked: ignore */ }
    var btn = document.getElementById('themeToggle');
    if (btn) {
      btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
      btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    }
  }

  var toggle = document.getElementById('themeToggle');
  if (toggle) {
    applyTheme(root.getAttribute('data-theme') || 'dark');
    toggle.addEventListener('click', function () {
      applyTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
  }

  /* ---------- 3. Animated sky ---------- */
  var sky = document.getElementById('sky');
  if (sky) {
    var rand = function (min, max) { return min + Math.random() * (max - min); };
    var layer = function (cls) {
      var d = document.createElement('div');
      d.className = 'layer ' + cls;
      sky.appendChild(d);
      return d;
    };

    // Dark mode: a field of twinkling stars
    var stars = layer('stars');
    for (var i = 0; i < 90; i++) {
      var s = document.createElement('span');
      var size = rand(1, 2.6);
      s.style.left = rand(0, 100) + '%';
      s.style.top = rand(0, 100) + '%';
      s.style.width = size + 'px';
      s.style.height = size + 'px';
      s.style.setProperty('--d', rand(3, 7).toFixed(1) + 's');
      s.style.setProperty('--dl', (-rand(0, 7)).toFixed(1) + 's');
      stars.appendChild(s);
    }

    // Dark mode: shooting stars appear every few seconds
    var shooting = layer('shooting');
    var spawnShot = function () {
      if (root.getAttribute('data-theme') === 'dark' && !document.hidden) {
        var shot = document.createElement('i');
        shot.className = 'shot';
        shot.style.top = rand(2, 45) + '%';
        shot.style.left = rand(35, 100) + '%';
        shot.style.setProperty('--len', rand(120, 240).toFixed(0) + 'px');
        shot.addEventListener('animationend', function () { shot.remove(); });
        shooting.appendChild(shot);
      }
      setTimeout(spawnShot, rand(1800, 5200));
    };
    setTimeout(spawnShot, 1200);

    // Light mode: slow clouds
    var clouds = layer('clouds');
    for (var c = 0; c < 5; c++) {
      var cloud = document.createElement('div');
      cloud.className = 'cloud';
      cloud.style.top = rand(2, 70) + '%';
      cloud.style.setProperty('--w', rand(260, 520).toFixed(0) + 'px');
      cloud.style.setProperty('--t', rand(90, 160).toFixed(0) + 's');
      cloud.style.setProperty('--dl', (-rand(0, 120)).toFixed(0) + 's');
      clouds.appendChild(cloud);
    }

    // Light mode: tiny specks of light drifting upward
    var pollen = layer('pollen');
    for (var p = 0; p < 26; p++) {
      var mote = document.createElement('span');
      mote.style.left = rand(0, 100) + '%';
      mote.style.setProperty('--s', rand(4, 10).toFixed(0) + 'px');
      mote.style.setProperty('--t', rand(14, 28).toFixed(0) + 's');
      mote.style.setProperty('--dl', (-rand(0, 28)).toFixed(0) + 's');
      mote.style.setProperty('--x', rand(-60, 60).toFixed(0) + 'px');
      pollen.appendChild(mote);
    }
  }
})();
