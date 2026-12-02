/* MTU Study Hub: student accounts and saved items
   Every page loads this file FIRST (before common.js), so the header knows who is logged in.

   ------------------------------------------------------------------------------------------
   IMPORTANT: FOR NOW, ACCOUNTS LIVE IN THIS BROWSER ONLY
   The back end does not have accounts yet, so everything here is stored in the browser
   (localStorage). That means:
     - An account made on one phone or laptop does not exist on another device.
     - Clearing the browser's data deletes the accounts and saved items on that device.
     - Anyone who uses the same browser could, with developer tools, see or wipe this data.
       Passwords are never stored as typed: only a salted PBKDF2-SHA256 hash is kept.
     - Nobody checks that the email or matric number really belongs to the person.
   This is fine for a demo and for saving your own bookmarks. It is NOT real security.

   HOW TO MOVE THIS TO THE BACK END LATER (no page has to change)
   Pages only ever call HubAuth.* and HubSaved.* below, and every action returns a Promise,
   just like a server call would. When the back end adds accounts, replace the insides of
   those functions with HubAPI calls (see ACCOUNTS-FOR-BACKEND.md) and keep the same names.
   ------------------------------------------------------------------------------------------

   SECURITY NOTES
   - Everything a user types is shown with textContent, never innerHTML.
   - The "next" page after logging in must be one of our own pages (no open redirect).
*/
(function () {
  'use strict';

  /* ---------- Settings: change these if MTU's formats are different ---------- */
  var CONFIG = {
    // The student email must end with one of these (sub-domains like student.mtu.edu.ng also count).
    EMAIL_DOMAINS: ['mtu.edu.ng'],
    // Matric number: 6 to 20 letters, digits, "/" or "-". Tighten this once you know MTU's exact format.
    MATRIC_PATTERN: /^[A-Za-z0-9\/-]{6,20}$/,
    MATRIC_HINT: 'Use your matric number as printed on your ID card (letters, numbers, / or -).',
    MIN_PASSWORD: 8,
    SESSION_DAYS: 30,
    MAX_FAILED_LOGINS: 5,          // after this many wrong passwords...
    LOCK_SECONDS: 60,              // ...wait this long before trying again
    PBKDF2_ITERATIONS: 150000,     // used when the browser has Web Crypto (https or localhost)
    FALLBACK_ITERATIONS: 30000     // slower pure-JavaScript version (e.g. http://192.168.x.x on a phone)
  };

  var KEY_ACCOUNTS = 'hub-accounts-v1';
  var KEY_SESSION = 'hub-session-v1';
  var KEY_LOCK = 'hub-login-lock-v1';
  var KEY_SAVED_PREFIX = 'hub-saved-v1:';

  /* ---------- Storage that never crashes the page ---------- */
  var memory = {};   // used if the browser blocks localStorage (some private modes)
  function readJSON(key, fallback) {
    var raw = null;
    try { raw = localStorage.getItem(key); } catch (e) { raw = memory[key] || null; }
    if (!raw) { return fallback; }
    try { return JSON.parse(raw); } catch (e) { return fallback; }   // damaged data: start fresh
  }
  function writeJSON(key, value) {
    var raw = JSON.stringify(value);
    try { localStorage.setItem(key, raw); } catch (e) {
      if (e && (e.name === 'QuotaExceededError' || e.code === 22)) {
        throw new Error('This browser is out of storage space. Remove some saved items and try again.');
      }
      memory[key] = raw;
    }
  }
  function removeKey(key) {
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
    delete memory[key];
  }

  /* ---------- Small helpers ---------- */
  function fail(message) { return Promise.reject(new Error(message)); }

  function randomBytes(n) {
    var b = new Uint8Array(n);
    (window.crypto || window.msCrypto).getRandomValues(b);
    return b;
  }
  function toHex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) { s += ('0' + bytes[i].toString(16)).slice(-2); }
    return s;
  }
  function fromHex(hex) {
    var out = new Uint8Array(hex.length / 2);
    for (var i = 0; i < out.length; i++) { out[i] = parseInt(hex.substr(i * 2, 2), 16); }
    return out;
  }
  function utf8(text) {
    if (window.TextEncoder) { return new TextEncoder().encode(text); }
    var s = unescape(encodeURIComponent(text)), b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) { b[i] = s.charCodeAt(i); }
    return b;
  }
  // Compares two hashes in the same amount of time whether they match early or late.
  function sameBytes(a, b) {
    if (a.length !== b.length) { return false; }
    var diff = 0;
    for (var i = 0; i < a.length; i++) { diff |= a[i] ^ b[i]; }
    return diff === 0;
  }

  /* ---------- Password hashing: PBKDF2 with SHA-256 ----------
     A hash is a one-way scramble: we can check a password against it, but cannot turn it
     back into the password. The random "salt" makes two equal passwords hash differently. */
  var SHA_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  function sha256(msg) {
    var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var len = msg.length, total = ((len + 9 + 63) >> 6) << 6;
    var m = new Uint8Array(total);
    m.set(msg); m[len] = 0x80;
    var bits = len * 8;
    m[total - 4] = (bits >>> 24) & 255; m[total - 3] = (bits >>> 16) & 255;
    m[total - 2] = (bits >>> 8) & 255; m[total - 1] = bits & 255;
    m[total - 5] = Math.floor(bits / 4294967296) & 255;
    var w = new Array(64);
    for (var off = 0; off < total; off += 64) {
      for (var t = 0; t < 16; t++) {
        w[t] = (m[off + t * 4] << 24) | (m[off + t * 4 + 1] << 16) | (m[off + t * 4 + 2] << 8) | m[off + t * 4 + 3];
      }
      for (t = 16; t < 64; t++) {
        var x = w[t - 15], y = w[t - 2];
        var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], k = h[7];
      for (t = 0; t < 64; t++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var t1 = (k + S1 + ((e & f) ^ (~e & g)) + SHA_K[t] + w[t]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + k) | 0;
    }
    var out = new Uint8Array(32);
    for (var i = 0; i < 8; i++) {
      out[i * 4] = h[i] >>> 24; out[i * 4 + 1] = (h[i] >>> 16) & 255;
      out[i * 4 + 2] = (h[i] >>> 8) & 255; out[i * 4 + 3] = h[i] & 255;
    }
    return out;
  }
  function hmac(key, data) {
    if (key.length > 64) { key = sha256(key); }
    var ipad = new Uint8Array(64 + data.length), opad = new Uint8Array(96);
    for (var i = 0; i < 64; i++) { var kb = key[i] || 0; ipad[i] = kb ^ 0x36; opad[i] = kb ^ 0x5c; }
    ipad.set(data, 64);
    opad.set(sha256(ipad), 64);
    return sha256(opad);
  }
  function pbkdf2Fallback(password, salt, iterations) {
    var block = new Uint8Array(salt.length + 4);
    block.set(salt); block[salt.length + 3] = 1;        // first (and only) 32-byte block
    var u = hmac(password, block), out = new Uint8Array(u);
    for (var i = 1; i < iterations; i++) {
      u = hmac(password, u);
      for (var j = 0; j < 32; j++) { out[j] ^= u[j]; }
    }
    return out;
  }
  function hasWebCrypto() {
    return !!(window.crypto && window.crypto.subtle && window.isSecureContext !== false);
  }
  function hashPassword(password, saltHex, iterations) {
    var pw = utf8(password), salt = fromHex(saltHex);
    if (hasWebCrypto()) {
      return crypto.subtle.importKey('raw', pw, 'PBKDF2', false, ['deriveBits'])
        .then(function (key) {
          return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iterations }, key, 256);
        })
        .then(function (bits) { return toHex(new Uint8Array(bits)); });
    }
    // Let the "Please wait" message paint before the slow work starts.
    return new Promise(function (resolve) {
      setTimeout(function () { resolve(toHex(pbkdf2Fallback(pw, salt, iterations))); }, 30);
    });
  }

  /* ---------- Checking what people type ---------- */
  var RESERVED_NAMES = /^(admin|administrator|moderator|mod|staff|mtu|support|anonymous|sample student|system)$/i;

  function cleanEmail(email) { return String(email || '').trim().toLowerCase(); }
  function cleanMatric(m) { return String(m || '').trim().toUpperCase(); }
  function cleanName(n) { return String(n || '').replace(/\s+/g, ' ').trim(); }

  function checkEmail(email) {
    if (!email) { return 'Enter your school email.'; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) { return 'That email address does not look right.'; }
    var domain = email.split('@')[1];
    var ok = CONFIG.EMAIL_DOMAINS.some(function (d) { return domain === d || domain.slice(-(d.length + 1)) === '.' + d; });
    return ok ? '' : 'Use your MTU school email (it ends with @' + CONFIG.EMAIL_DOMAINS[0] + ').';
  }
  function checkMatric(m) {
    if (!m) { return 'Enter your matric number.'; }
    return CONFIG.MATRIC_PATTERN.test(m) ? '' : 'That matric number does not look right. ' + CONFIG.MATRIC_HINT;
  }
  function checkName(n) {
    if (!n) { return 'Choose a display name. This is what other students see.'; }
    if (n.length < 2 || n.length > 30) { return 'Your display name should be 2 to 30 characters.'; }
    if (!/^[A-Za-z0-9 ._'-]+$/.test(n)) { return 'Use only letters, numbers, spaces and . _ \' - in your display name.'; }
    if (RESERVED_NAMES.test(n)) { return 'That name is reserved, so nobody can pretend to be staff. Please pick another.'; }
    if (n.indexOf('@') !== -1) { return 'Do not use your email as a display name.'; }
    return '';
  }
  function checkPassword(pw, email, matric) {
    if (!pw) { return 'Choose a password.'; }
    if (pw.length < CONFIG.MIN_PASSWORD) { return 'Your password needs at least ' + CONFIG.MIN_PASSWORD + ' characters.'; }
    if (pw.length > 128) { return 'That password is too long (128 characters at most).'; }
    var low = pw.toLowerCase();
    if ((email && low.indexOf(email.split('@')[0]) !== -1) || (matric && low.indexOf(matric.toLowerCase()) !== -1)) {
      return 'Do not put your email name or matric number in your password.';
    }
    if (/^(.)\1+$/.test(pw) || /^(password|12345678|123456789|qwerty123|mtu12345)/i.test(pw)) {
      return 'That password is too easy to guess. Try a short phrase, like "jollof at 7 is late".';
    }
    return '';
  }

  /* ---------- Accounts ---------- */
  function accounts() { return readJSON(KEY_ACCOUNTS, {}); }
  function saveAccounts(all) { writeJSON(KEY_ACCOUNTS, all); }
  function findBy(field, value) {
    var all = accounts();
    for (var id in all) { if (Object.prototype.hasOwnProperty.call(all, id) && all[id][field] === value) { return all[id]; } }
    return null;
  }
  function publicUser(a) {
    // What pages may see. The password hash and salt never leave this file.
    return a ? { id: a.id, email: a.email, matric: a.matric, displayName: a.displayName, created: a.created } : null;
  }

  function session() {
    var s = readJSON(KEY_SESSION, null);
    if (!s || !s.id || !(s.expires > Date.now())) { return null; }
    return s;
  }
  function currentAccount() {
    var s = session();
    if (!s) { return null; }
    var a = accounts()[s.id];
    if (!a) { removeKey(KEY_SESSION); return null; }   // account was deleted in another tab
    return a;
  }
  function startSession(a) {
    writeJSON(KEY_SESSION, { id: a.id, expires: Date.now() + CONFIG.SESSION_DAYS * 864e5 });
  }

  var listeners = [];
  function changed() {
    var u = publicUser(currentAccount());
    listeners.forEach(function (fn) { try { fn(u); } catch (e) { /* one bad listener must not break others */ } });
  }
  // Another tab logged in or out: update this tab too.
  window.addEventListener('storage', function (e) {
    if (!e.key || e.key === KEY_SESSION || e.key === KEY_ACCOUNTS || e.key.indexOf(KEY_SAVED_PREFIX) === 0) { changed(); }
  });

  function lockInfo() { return readJSON(KEY_LOCK, { fails: 0, until: 0 }); }
  function lockedSeconds() {
    var l = lockInfo();
    return l.until > Date.now() ? Math.ceil((l.until - Date.now()) / 1000) : 0;
  }
  function noteFailure() {
    var l = lockInfo();
    if (l.until && l.until <= Date.now()) { l = { fails: 0, until: 0 }; }
    l.fails += 1;
    if (l.fails >= CONFIG.MAX_FAILED_LOGINS) { l = { fails: 0, until: Date.now() + CONFIG.LOCK_SECONDS * 1000 }; }
    writeJSON(KEY_LOCK, l);
  }

  window.HubAuth = {
    config: CONFIG,
    localOnly: true,     // the account page shows a notice while this is true
    check: { email: checkEmail, matric: checkMatric, name: checkName, password: checkPassword },

    /* Who is logged in, right now (no waiting). null if nobody. */
    cached: function () { return publicUser(currentAccount()); },
    current: function () { return Promise.resolve(publicUser(currentAccount())); },
    onChange: function (fn) { listeners.push(fn); },

    signUp: function (form) {
      var email = cleanEmail(form.email), matric = cleanMatric(form.matric);
      var name = cleanName(form.displayName), pw = String(form.password || '');
      var problem = checkEmail(email) || checkMatric(matric) || checkName(name) || checkPassword(pw, email, matric);
      if (problem) { return fail(problem); }
      if (pw !== form.confirm) { return fail('The two passwords do not match.'); }
      if (findBy('email', email)) { return fail('An account with this email already exists on this device. Log in instead.'); }
      if (findBy('matric', matric)) { return fail('An account with this matric number already exists on this device.'); }

      var iterations = hasWebCrypto() ? CONFIG.PBKDF2_ITERATIONS : CONFIG.FALLBACK_ITERATIONS;
      var salt = toHex(randomBytes(16));
      return hashPassword(pw, salt, iterations).then(function (hash) {
        var all = accounts();
        var a = {
          id: toHex(randomBytes(12)), email: email, matric: matric, displayName: name,
          salt: salt, hash: hash, iterations: iterations, created: Date.now()
        };
        all[a.id] = a;
        saveAccounts(all);
        startSession(a);
        changed();
        return publicUser(a);
      });
    },

    /* Log in with the school email OR the matric number. */
    logIn: function (identifier, password) {
      var wait = lockedSeconds();
      if (wait) { return fail('Too many wrong tries. Please wait ' + wait + ' seconds and try again.'); }
      var id = String(identifier || '').trim();
      if (!id || !password) { return fail('Enter your email or matric number, and your password.'); }
      var a = id.indexOf('@') !== -1 ? findBy('email', cleanEmail(id)) : findBy('matric', cleanMatric(id));
      // Same message whether the account exists or the password is wrong, so nobody can probe for accounts.
      var wrong = 'That email/matric number and password do not match an account on this device.';
      // No account? Still do the full hash, so the answer takes the same time either way.
      var check = a ? hashPassword(password, a.salt, a.iterations)
        : hashPassword(password, toHex(randomBytes(16)), hasWebCrypto() ? CONFIG.PBKDF2_ITERATIONS : CONFIG.FALLBACK_ITERATIONS);
      return check.then(function (hash) {
        if (!a || !sameBytes(fromHex(hash), fromHex(a.hash))) { noteFailure(); throw new Error(wrong); }
        writeJSON(KEY_LOCK, { fails: 0, until: 0 });
        startSession(a);
        changed();
        return publicUser(a);
      });
    },

    logOut: function () {
      removeKey(KEY_SESSION);
      changed();
      return Promise.resolve();
    },

    updateDisplayName: function (newName) {
      var a = currentAccount();
      if (!a) { return fail('Please log in again.'); }
      var name = cleanName(newName), problem = checkName(name);
      if (problem) { return fail(problem); }
      var all = accounts();
      all[a.id].displayName = name;
      saveAccounts(all);
      changed();
      return Promise.resolve(publicUser(all[a.id]));
    },

    changePassword: function (oldPw, newPw, confirm) {
      var a = currentAccount();
      if (!a) { return fail('Please log in again.'); }
      var problem = checkPassword(newPw, a.email, a.matric);
      if (problem) { return fail(problem); }
      if (newPw !== confirm) { return fail('The two new passwords do not match.'); }
      return hashPassword(String(oldPw || ''), a.salt, a.iterations).then(function (hash) {
        if (!sameBytes(fromHex(hash), fromHex(a.hash))) { throw new Error('Your current password is not right.'); }
        var iterations = hasWebCrypto() ? CONFIG.PBKDF2_ITERATIONS : CONFIG.FALLBACK_ITERATIONS;
        var salt = toHex(randomBytes(16));
        return hashPassword(newPw, salt, iterations).then(function (newHash) {
          var all = accounts();
          all[a.id].salt = salt; all[a.id].hash = newHash; all[a.id].iterations = iterations;
          saveAccounts(all);
        });
      });
    },

    deleteAccount: function (password) {
      var a = currentAccount();
      if (!a) { return fail('Please log in again.'); }
      return hashPassword(String(password || ''), a.salt, a.iterations).then(function (hash) {
        if (!sameBytes(fromHex(hash), fromHex(a.hash))) { throw new Error('That password is not right, so nothing was deleted.'); }
        var all = accounts();
        delete all[a.id];
        saveAccounts(all);
        removeKey(KEY_SAVED_PREFIX + a.id);
        removeKey(KEY_SESSION);
        changed();
      });
    },

    /* Send someone to the login page, and bring them back here afterwards. */
    loginUrl: function (reason) {
      var here = (location.pathname.split('/').pop() || 'index.html') + location.hash;
      return 'account.html?next=' + encodeURIComponent(here) + (reason ? '&why=' + encodeURIComponent(reason) : '');
    },
    /* Only our own pages are allowed as "next" (stops links that bounce users to a fake site). */
    safeNext: function (next) {
      return /^[a-z-]+\.html(#[A-Za-z0-9_-]*)?$/.test(next || '') ? next : 'saved.html';
    },
    initial: function (name) { return (cleanName(name).charAt(0) || '?').toUpperCase(); }
  };

  /* ==========================================================
     Saved items ("bookmarks"), kept per account
     Item: { kind, id, title, subtitle, url, savedAt }
     ========================================================== */
  var KINDS = [
    { id: 'pq', name: 'Past questions', page: 'past-questions.html' },
    { id: 'course', name: 'Courses', page: 'courses.html' },
    { id: 'book', name: 'Textbooks', page: 'courses.html#textbooks' },
    { id: 'site', name: 'Learning sites', page: 'learn.html' },
    { id: 'post', name: 'Discussion posts', page: 'discussion.html' }
  ];
  var MAX_SAVED = 500;

  /* One listener repaints every Save button on the page; buttons removed from the page are dropped. */
  var liveButtons = [];
  window.HubAuth.onChange(function () {
    liveButtons = liveButtons.filter(function (x) { return document.body.contains(x.el); });
    liveButtons.forEach(function (x) { x.paint(); });
  });

  function savedKey() { var a = currentAccount(); return a ? KEY_SAVED_PREFIX + a.id : null; }
  function savedList() { var k = savedKey(); return k ? readJSON(k, []) : []; }
  function itemKey(kind, id) { return kind + ':' + id; }

  function short(text, n) { text = String(text || ''); return text.length > n ? text.slice(0, n - 1) + '…' : text; }

  window.HubSaved = {
    KINDS: KINDS,
    list: function (kind) {
      var all = savedList().slice().sort(function (a, b) { return b.savedAt - a.savedAt; });
      return Promise.resolve(kind && kind !== 'all' ? all.filter(function (x) { return x.kind === kind; }) : all);
    },
    isSaved: function (kind, id) {
      var key = itemKey(kind, id);
      return savedList().some(function (x) { return itemKey(x.kind, x.id) === key; });
    },
    save: function (item) {
      var k = savedKey();
      if (!k) { return fail('Log in to save items.'); }
      var list = savedList();
      if (list.length >= MAX_SAVED) { return fail('You have saved ' + MAX_SAVED + ' items. Remove some first.'); }
      var key = itemKey(item.kind, item.id);
      if (!list.some(function (x) { return itemKey(x.kind, x.id) === key; })) {
        list.push({
          kind: item.kind, id: String(item.id), title: short(item.title, 140), subtitle: short(item.subtitle, 200),
          url: /^https?:\/\//i.test(item.url || '') || /^[a-z-]+\.html(#[A-Za-z0-9_-]*)?$/.test(item.url || '') ? item.url : '',
          savedAt: Date.now()
        });
        try { writeJSON(k, list); } catch (e) { return fail(e.message); }
      }
      changed();
      return Promise.resolve(true);
    },
    remove: function (kind, id) {
      var k = savedKey();
      if (!k) { return fail('Log in to manage saved items.'); }
      var key = itemKey(kind, String(id));
      writeJSON(k, savedList().filter(function (x) { return itemKey(x.kind, x.id) !== key; }));
      changed();
      return Promise.resolve(false);
    },

    /* A ready-made "Save" button for any row. item = { kind, id, title, subtitle, url } */
    button: function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn neo small save-btn';
      function paint() {
        var on = !!window.HubAuth.cached() && window.HubSaved.isSaved(item.kind, item.id);
        b.textContent = on ? 'Saved' : 'Save';
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.setAttribute('aria-label', (on ? 'Remove from saved: ' : 'Save: ') + item.title);
      }
      paint();
      b.addEventListener('click', function () {
        if (!window.HubAuth.cached()) { location.href = window.HubAuth.loginUrl('save'); return; }
        var on = window.HubSaved.isSaved(item.kind, item.id);
        b.disabled = true;
        (on ? window.HubSaved.remove(item.kind, item.id) : window.HubSaved.save(item))
          .then(paint, function (err) { b.textContent = 'Could not save'; b.title = err.message; })
          .then(function () { b.disabled = false; });
      });
      liveButtons.push({ el: b, paint: paint });   // logging in/out, or saving in another tab, repaints it
      return b;
    }
  };
})();
