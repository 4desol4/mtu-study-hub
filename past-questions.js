/* MTU Study Hub: past questions page
   Reads colleges and papers from data.js and filters them as the student picks.
   Everything shown on the page is added with textContent, never innerHTML,
   so a strange file name can never run as code.
*/
(function () {
  'use strict';

  var HUB = window.HUB;
  var all = HUB.PAST_QUESTIONS.filter(function (p) { return HUB.SHOW_SAMPLES || !p.sample; });

  function $(id) { return document.getElementById(id); }
  var fLevel = $('fLevel'), fCollege = $('fCollege'), fDept = $('fDept'), fProgram = $('fProgram'), fSearch = $('fSearch');
  var resultsEl = $('results'), countEl = $('resultCount'), titleEl = $('resultTitle');

  function fill(select, placeholder, items) {
    select.innerHTML = '';
    var first = document.createElement('option');
    first.value = ''; first.textContent = placeholder;
    select.appendChild(first);
    items.forEach(function (item) {
      var o = document.createElement('option');
      o.value = item.value; o.textContent = item.label;
      select.appendChild(o);
    });
  }

  function collegeByCode(code) {
    return HUB.COLLEGES.filter(function (c) { return c.code === code; })[0];
  }

  function setupLists() {
    fill(fLevel, 'All levels', HUB.LEVELS.map(function (l) { return { value: l, label: l + ' Level' }; }));
    fill(fCollege, 'All colleges', HUB.COLLEGES.map(function (c) { return { value: c.code, label: c.code + ' - ' + c.name }; }));
    fill(fDept, 'Choose a college first', []); fDept.disabled = true;
    fill(fProgram, 'Choose a department first', []); fProgram.disabled = true;
  }

  fCollege.addEventListener('change', function () {
    var c = collegeByCode(fCollege.value);
    if (c) {
      fill(fDept, 'All departments', Object.keys(c.departments).map(function (d) { return { value: d, label: d }; }));
      fDept.disabled = false;
    } else {
      fill(fDept, 'Choose a college first', []); fDept.disabled = true;
    }
    fill(fProgram, 'Choose a department first', []); fProgram.disabled = true;
    render();
  });

  fDept.addEventListener('change', function () {
    var c = collegeByCode(fCollege.value);
    if (c && fDept.value) {
      fill(fProgram, 'All programs', c.departments[fDept.value].map(function (p) { return { value: p, label: p }; }));
      fProgram.disabled = false;
    } else {
      fill(fProgram, 'Choose a department first', []); fProgram.disabled = true;
    }
    render();
  });

  [fLevel, fProgram].forEach(function (s) { s.addEventListener('change', render); });
  fSearch.addEventListener('input', render);

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text !== undefined) { n.textContent = text; }
    return n;
  }

  function row(p) {
    var r = el('div', 'index-row');

    var h = el('h3', '', p.code);
    if (p.sample) { h.appendChild(el('span', 'tag quiet', 'Sample')); }
    r.appendChild(h);

    var body = el('div');
    body.appendChild(el('p', '', p.title));
    var meta = el('div', 'meta');
    [p.level + ' Level', p.college, p.department, p.session + ' session', p.semester + ' semester'].forEach(function (m) {
      meta.appendChild(el('span', '', m));
    });
    body.appendChild(meta);
    r.appendChild(body);

    if (p.url) {
      var a = el('a', 'go', 'Open paper');
      a.href = p.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      r.appendChild(a);
    } else {
      r.appendChild(el('span', 'go tag quiet', 'File not added yet'));
    }
    return r;
  }

  function describe() {
    var parts = [];
    if (fLevel.value) { parts.push(fLevel.value + ' Level'); }
    if (fCollege.value) { parts.push(fCollege.value); }
    if (fDept.value) { parts.push(fDept.value); }
    if (fProgram.value) { parts.push(fProgram.value); }
    return parts.length ? parts.join(' / ') : 'All past questions';
  }

  function render() {
    var q = fSearch.value.trim().toLowerCase();
    var list = all.filter(function (p) {
      if (fLevel.value && p.level !== fLevel.value) { return false; }
      if (fCollege.value && p.college !== fCollege.value) { return false; }
      if (fDept.value && p.department !== fDept.value) { return false; }
      if (fProgram.value && p.program !== fProgram.value) { return false; }
      if (q && (p.code + ' ' + p.title).toLowerCase().indexOf(q) === -1) { return false; }
      return true;
    }).sort(function (a, b) {
      return a.level.localeCompare(b.level) || a.code.localeCompare(b.code);
    });

    titleEl.textContent = describe();
    countEl.textContent = list.length === 1 ? '1 past question' : list.length + ' past questions';

    resultsEl.innerHTML = '';
    if (list.length === 0) {
      resultsEl.appendChild(el('p', 'index-empty',
        all.length === 0
          ? 'No past questions have been added yet. The first batch is coming from the student librarian.'
          : 'No past questions match this selection yet. Try a different level or department, or ask for it in the discussion.'));
      return;
    }
    list.forEach(function (p) { resultsEl.appendChild(row(p)); });
  }

  setupLists();
  render();
})();
