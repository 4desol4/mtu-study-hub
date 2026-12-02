/* MTU Study Hub: past questions page

   Colleges, departments and programs come from the back end (GET /api/catalog), and the
   list of papers comes from GET /api/past-questions, which the server filters for us.
   Students can also upload a PDF (POST /api/past-questions). It stays hidden until a
   moderator approves it.

   To change colleges, departments or programs, edit backend/app/seed_data/catalog.json.

   Everything shown on the page is added with textContent, never innerHTML,
   so a strange file name can never run as code.
*/
(function () {
  'use strict';

  var catalog = null;   // { levels, semesters, colleges } from the server
  var requestNo = 0;    // lets us ignore an old answer that arrives after a newer one
  var LIMIT = 500;
  var MAX_UPLOAD_MB = 10;   // keep the same as MAX_UPLOAD_MB on the server

  function $(id) { return document.getElementById(id); }
  var fLevel = $('fLevel'), fCollege = $('fCollege'), fDept = $('fDept'), fProgram = $('fProgram'), fSearch = $('fSearch');
  var resultsEl = $('results'), countEl = $('resultCount'), titleEl = $('resultTitle');

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text !== undefined) { n.textContent = text; }
    return n;
  }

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
    return catalog.colleges.filter(function (c) { return c.code === code; })[0];
  }

  /* College > Department > Program drop-downs that fill each other. Used by the filters and the upload form. */
  function cascade(collegeSel, deptSel, programSel, t, onChange) {
    collegeSel.addEventListener('change', function () {
      var c = collegeByCode(collegeSel.value);
      if (c) {
        fill(deptSel, t.dept, Object.keys(c.departments).map(function (d) { return { value: d, label: d }; }));
        deptSel.disabled = false;
      } else {
        fill(deptSel, t.deptFirst, []); deptSel.disabled = true;
      }
      fill(programSel, t.programFirst, []); programSel.disabled = true;
      if (onChange) { onChange(); }
    });

    deptSel.addEventListener('change', function () {
      var c = collegeByCode(collegeSel.value);
      if (c && deptSel.value) {
        fill(programSel, t.program, c.departments[deptSel.value].map(function (p) { return { value: p, label: p }; }));
        programSel.disabled = false;
      } else {
        fill(programSel, t.programFirst, []); programSel.disabled = true;
      }
      if (onChange) { onChange(); }
    });
  }

  /* ---------- the list ---------- */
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

    var actions = el('div', 'row-actions');
    // Only real web links get a button. This blocks "javascript:" links even if one were ever stored.
    var hasLink = p.url && /^https?:\/\//i.test(p.url);
    if (hasLink) {
      var a = el('a', 'go', 'Open paper');
      a.href = p.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.setAttribute('aria-label', 'Open ' + p.code + ' paper (opens in a new tab)');
      actions.appendChild(a);
    } else {
      actions.appendChild(el('span', 'go tag quiet', 'File not added yet'));
    }
    if (window.HubSaved) {
      actions.appendChild(HubSaved.button({
        kind: 'pq', id: p.id, title: p.code + ' ' + p.title,
        subtitle: [p.level + ' Level', p.department, p.session, p.semester + ' semester'].join(' \u00b7 '),
        url: hasLink ? p.url : 'past-questions.html'
      }));
    }
    r.appendChild(actions);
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

  function showMessage(text, retry) {
    resultsEl.innerHTML = '';
    var p = el('p', 'index-empty', text);
    resultsEl.appendChild(p);
    if (retry) {
      var b = el('button', 'btn neo small', 'Try again');
      b.type = 'button';
      b.addEventListener('click', retry);
      p.appendChild(document.createTextNode(' '));
      p.appendChild(b);
    }
  }

  function search() {
    var mine = ++requestNo;
    var q = fSearch.value.trim();
    var filtered = !!(fLevel.value || fCollege.value || fDept.value || fProgram.value || q);

    HubAPI.get('/api/past-questions', {
      level: fLevel.value, college: fCollege.value, department: fDept.value,
      program: fProgram.value, q: q, limit: LIMIT
    }).then(function (d) {
      if (mine !== requestNo) { return; }
      titleEl.textContent = describe();
      countEl.textContent = d.total === 1 ? '1 past question'
        : d.total + ' past questions' + (d.total > d.items.length ? ' (showing the first ' + d.items.length + ')' : '');

      resultsEl.innerHTML = '';
      if (d.items.length === 0) {
        showMessage(!filtered
          ? 'No past questions have been added yet. Be the first: use the upload form below.'
          : 'No past questions match this selection yet. Try a different level or department, or ask for it in the discussion.');
        return;
      }
      d.items.forEach(function (p) { resultsEl.appendChild(row(p)); });
    }, function (err) {
      if (mine !== requestNo) { return; }
      countEl.textContent = '';
      showMessage(err.message, search);
    });
  }

  /* ---------- upload form ---------- */
  function setupUpload() {
    var form = $('uploadForm');
    var uLevel = $('uLevel'), uCollege = $('uCollege'), uDept = $('uDept'), uProgram = $('uProgram');
    var uCode = $('uCode'), uTitle = $('uTitle'), uSession = $('uSession'), uSemester = $('uSemester'), uFile = $('uFile');
    var msg = $('uploadMsg');
    var sending = false;

    var texts = {
      dept: 'Choose a department', deptFirst: 'Choose a college first',
      program: 'Choose a program', programFirst: 'Choose a department first'
    };
    function resetLists() {
      fill(uLevel, 'Choose a level', catalog.levels.map(function (l) { return { value: l, label: l + ' Level' }; }));
      fill(uCollege, 'Choose a college', catalog.colleges.map(function (c) { return { value: c.code, label: c.code + ' - ' + c.name }; }));
      fill(uDept, texts.deptFirst, []); uDept.disabled = true;
      fill(uProgram, texts.programFirst, []); uProgram.disabled = true;
      fill(uSemester, 'Choose a semester', catalog.semesters.map(function (s) { return { value: s, label: s + ' semester' }; }));
    }
    resetLists();
    cascade(uCollege, uDept, uProgram, texts);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) { return; }

      var code = uCode.value.trim(), title = uTitle.value.trim(), session = uSession.value.trim();
      var file = uFile.files && uFile.files[0];
      var years = /^(\d{4})\/(\d{4})$/.exec(session);

      if (!uLevel.value || !uCollege.value || !uDept.value || !uProgram.value) { msg.textContent = 'Choose the level, college, department and program.'; return; }
      if (!/^[A-Za-z]{2,5} ?\d{3}$/.test(code)) { msg.textContent = 'The course code should look like CSC 201.'; return; }
      if (!title) { msg.textContent = 'Add the course title.'; return; }
      if (!years || Number(years[2]) !== Number(years[1]) + 1) { msg.textContent = 'The session should be two years in a row, like 2023/2024.'; return; }
      if (!uSemester.value) { msg.textContent = 'Choose the semester.'; return; }
      if (!file) { msg.textContent = 'Choose the PDF file to upload.'; return; }
      if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) { msg.textContent = 'Only PDF files can be uploaded.'; return; }
      // Check the size BEFORE uploading, so nobody waits on slow Wi-Fi only to be told it is too big.
      if (file.size > MAX_UPLOAD_MB * 1024 * 1024) { msg.textContent = 'That file is ' + (file.size / 1048576).toFixed(1) + ' MB. The limit is ' + MAX_UPLOAD_MB + ' MB. Try compressing the PDF first.'; return; }

      var fd = new FormData();
      fd.append('level', uLevel.value);
      fd.append('college', uCollege.value);
      fd.append('department', uDept.value);
      fd.append('program', uProgram.value);
      fd.append('code', code);
      fd.append('title', title);
      fd.append('session', session);
      fd.append('semester', uSemester.value);
      fd.append('file', file);

      sending = true;
      var submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      msg.textContent = 'Uploading... On slow Wi-Fi this can take a minute. Please keep this page open.';

      HubAPI.upload('/api/past-questions', fd).then(function () {
        form.reset();
        resetLists();
        msg.textContent = 'Thank you! Your paper was sent. It will appear here once a moderator has checked it.';
      }, function (err) {
        msg.textContent = err.message;   // everything they filled in stays in the form
      }).then(function () {
        sending = false;
        submit.disabled = false;
      });
    });
  }

  /* ---------- start ---------- */
  function start() {
    showMessage('Loading past questions...');
    HubAPI.get('/api/catalog').then(function (c) {
      catalog = c;
      fill(fLevel, 'All levels', c.levels.map(function (l) { return { value: l, label: l + ' Level' }; }));
      fill(fCollege, 'All colleges', c.colleges.map(function (x) { return { value: x.code, label: x.code + ' - ' + x.name }; }));
      fill(fDept, 'Choose a college first', []); fDept.disabled = true;
      fill(fProgram, 'Choose a department first', []); fProgram.disabled = true;

      cascade(fCollege, fDept, fProgram,
        { dept: 'All departments', deptFirst: 'Choose a college first', program: 'All programs', programFirst: 'Choose a department first' },
        search);
      fLevel.addEventListener('change', search);
      fProgram.addEventListener('change', search);
      var timer = null;
      fSearch.addEventListener('input', function () {   // wait until they stop typing
        clearTimeout(timer);
        timer = setTimeout(search, 300);
      });

      setupUpload();
      search();
    }, function (err) {
      countEl.textContent = '';
      showMessage(err.message, start);
    });
  }

  start();
})();
