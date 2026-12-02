/* MTU Study Hub: course, textbook and learning-site lists
   Used by courses.html and learn.html.

   The lists now live in the back end, in backend/app/seed_data/resources.json.
   To add a resource, copy one entry in that file and restart the server.
     GET /api/resources/courses?college=CBAS
     GET /api/resources/textbooks
     GET /api/resources/topics
     GET /api/resources/sites?topic=tech

   BEFORE YOU PUBLISH: click every link once. Websites move pages around, and
   a broken link makes the whole hub look careless.
*/
(function () {
  'use strict';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text !== undefined) { n.textContent = text; }
    return n;
  }

  function row(item, tags, kind) {
    var r = el('div', 'index-row');
    r.appendChild(el('h3', '', item.name));

    var body = el('div');
    body.appendChild(el('p', '', item.desc));
    var meta = el('div', 'meta');
    tags.forEach(function (t) { if (t) { meta.appendChild(el('span', '', t)); } });
    body.appendChild(meta);
    r.appendChild(body);

    var actions = el('div', 'row-actions');
    // Only real web links get a button (blocks "javascript:" links).
    if (/^https?:\/\//i.test(item.url)) {
      var a = el('a', 'go', 'Visit site');
      a.href = item.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.setAttribute('aria-label', 'Visit ' + item.name + ' (opens in a new tab)');
      actions.appendChild(a);
      if (window.HubSaved && kind) {
        // The web address is the id: these lists have no other unique number.
        actions.appendChild(HubSaved.button({ kind: kind, id: item.url, title: item.name, subtitle: item.desc, url: item.url }));
      }
    }
    r.appendChild(actions);
    return r;
  }

  function chips(container, options, onPick) {
    var buttons = [];
    options.forEach(function (o, i) {
      var b = el('button', 'btn neo small', o.name);
      b.type = 'button';
      b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      b.addEventListener('click', function () {
        buttons.forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        onPick(o.id);
      });
      buttons.push(b);
      container.appendChild(b);
    });
  }

  function paint(container, rows, emptyText) {
    container.innerHTML = '';
    if (rows.length === 0) { container.appendChild(el('p', 'index-empty', emptyText)); return; }
    rows.forEach(function (r) { container.appendChild(r); });
  }

  /* Show a message (with a "Try again" button) when the server cannot be reached. */
  function paintError(container, err, retry) {
    container.innerHTML = '';
    var p = el('p', 'index-empty', err.message + ' ');
    var b = el('button', 'btn neo small', 'Try again');
    b.type = 'button';
    b.addEventListener('click', retry);
    p.appendChild(b);
    container.appendChild(p);
  }

  /* Several quick clicks on the chips: only the newest answer is allowed to paint. */
  function latestOnly() {
    var n = 0;
    return function (promise, ok, bad) {
      var mine = ++n;
      promise.then(function (d) { if (mine === n) { ok(d); } }, function (e) { if (mine === n) { bad(e); } });
    };
  }

  /* courses.html */
  var courseList = document.getElementById('courseList');
  if (courseList) {
    var COLLEGES = [
      { id: 'all', name: 'All colleges' },
      { id: 'CBAS', name: 'CBAS' },
      { id: 'CHMS', name: 'CHMS' },
      { id: 'CAHS', name: 'CAHS' }
    ];
    var coursesOnly = latestOnly();
    var showCourses = function (id) {
      coursesOnly(HubAPI.get('/api/resources/courses', { college: id === 'all' ? '' : id }), function (d) {
        // The server already includes courses marked "All" when a college is chosen.
        paint(courseList, d.items.map(function (c) {
          return row(c, [c.by, c.college === 'All' ? 'Any college' : c.college, c.cost], 'course');
        }), 'No courses listed for this college yet.');
      }, function (err) { paintError(courseList, err, function () { showCourses(id); }); });
    };
    chips(document.getElementById('collegeChips'), COLLEGES, showCourses);
    showCourses('all');

    var bookList = document.getElementById('bookList');
    var showBooks = function () {
      HubAPI.get('/api/resources/textbooks').then(function (d) {
        paint(bookList, d.items.map(function (b) { return row(b, [b.by, b.cost], 'book'); }), 'No textbook libraries listed yet.');
      }, function (err) { paintError(bookList, err, showBooks); });
    };
    showBooks();
  }

  /* learn.html */
  var siteList = document.getElementById('siteList');
  if (siteList) {
    var topicName = {};
    var sitesOnly = latestOnly();
    var showSites = function (id) {
      sitesOnly(HubAPI.get('/api/resources/sites', { topic: id === 'all' ? '' : id }), function (d) {
        paint(siteList, d.items.map(function (s) { return row(s, [topicName[s.topic], s.cost], 'site'); }),
          'No sites listed for this topic yet.');
      }, function (err) { paintError(siteList, err, function () { showSites(id); }); });
    };

    var startLearn = function () {
      HubAPI.get('/api/resources/topics').then(function (d) {
        d.items.forEach(function (t) { topicName[t.id] = t.name; });
        chips(document.getElementById('topicChips'), [{ id: 'all', name: 'All topics' }].concat(d.items), showSites);
        showSites('all');
      }, function (err) { paintError(siteList, err, startLearn); });
    };
    startLearn();
  }
})();
