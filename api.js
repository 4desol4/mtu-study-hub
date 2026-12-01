/* MTU Study Hub: talks to the back end (the Python API in /backend)
   Every page that needs data loads this file before its own script.

   WHERE IS THE API?
   - Open the site at http://localhost:8000 (the back end serves the pages too): nothing to set.
   - Pages opened from another localhost port, such as VS Code Live Server (:5500): the API is
     assumed to be on port 8000 of the same machine. That site address must be in CORS_ORIGINS.
   - Site hosted somewhere else (GitHub Pages, Netlify...): put the API address in API_URL below,
     for example 'https://mtu-study-hub-api.onrender.com', and add the site's address to CORS_ORIGINS.
   - Do not double-click the .html files: browsers block that. Start the back end and use the address above.
*/
(function () {
  'use strict';

  var API_URL = '';   // leave '' unless the API is on a different address from the site

  var BASE = API_URL;
  if (!BASE && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port !== '8000') {
    BASE = 'http://' + location.hostname + ':8000';
  }

  /* A random id for this browser, so "Helpful" counts once per person.
     It is not a login and holds no personal data. */
  function makeId() {
    try { if (window.crypto && crypto.randomUUID) { return crypto.randomUUID(); } } catch (e) { /* use fallback */ }
    var bytes = new Uint8Array(16), id = '';
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    for (var i = 0; i < bytes.length; i++) { id += ('0' + bytes[i].toString(16)).slice(-2); }
    return id;
  }

  var clientId = null;
  try { clientId = localStorage.getItem('hub-client'); } catch (e) { /* storage blocked */ }
  if (!clientId || !/^[A-Za-z0-9_-]{8,64}$/.test(clientId)) {
    clientId = makeId();
    try { localStorage.setItem('hub-client', clientId); } catch (e) { /* just use it for this visit */ }
  }

  /* Turn whatever went wrong into one sentence a student can read. */
  function friendly(status, body) {
    var d = body && body.detail;
    if (typeof d === 'string') { return d; }
    if (Array.isArray(d) && d.length) {
      var field = d[0].loc && d[0].loc.length ? String(d[0].loc[d[0].loc.length - 1]) : '';
      var msg = String(d[0].msg || 'Please check what you typed.').replace(/^Value error, /, '');
      return field && field !== 'body' ? field + ': ' + msg : msg;
    }
    if (status === 429) { return 'Too many requests. Please wait a minute and try again.'; }
    if (status >= 500) { return 'The server had a problem. Please try again in a moment.'; }
    return 'Something went wrong (error ' + status + ').';
  }

  function request(method, path, options) {
    options = options || {};
    var headers = { 'X-Client-Id': clientId };
    var init = { method: method, headers: headers };
    if (options.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.json);
    } else if (options.form) {
      init.body = options.form;   // FormData: the browser sets the multipart header itself
    }

    var url = BASE + path;
    if (options.query) {
      var parts = [];
      Object.keys(options.query).forEach(function (k) {
        var v = options.query[k];
        if (v !== undefined && v !== null && v !== '') { parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v)); }
      });
      if (parts.length) { url += '?' + parts.join('&'); }
    }

    return fetch(url, init).then(function (res) {
      if (res.status === 204) { return null; }
      return res.json().catch(function () { return null; }).then(function (body) {
        if (!res.ok) {
          var err = new Error(friendly(res.status, body));
          err.status = res.status;
          throw err;
        }
        return body;
      });
    }, function () {
      var err = new Error(location.protocol === 'file:'
        ? 'Cannot reach the server. Start the back end, then open the site at http://localhost:8000 instead of opening the file directly.'
        : 'Cannot reach the server. Check your internet connection and try again.');
      err.status = 0;
      throw err;
    });
  }

  window.HubAPI = {
    base: BASE,
    clientId: clientId,
    get: function (path, query) { return request('GET', path, { query: query }); },
    post: function (path, json) { return request('POST', path, { json: json }); },
    put: function (path) { return request('PUT', path); },
    del: function (path) { return request('DELETE', path); },
    upload: function (path, formData) { return request('POST', path, { form: formData }); }
  };
})();
