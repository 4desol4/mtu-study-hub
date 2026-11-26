/* MTU Study Hub: discussion page script

  I need the backend devs to read this please.
   HOW POSTS ARE STORED RIGHT NOW
   Posts live in this browser's localStorage, so they only show on this device.
   That is fine for a demo. To share posts between everyone, replace load() and
   save() below with Firebase (Firestore) calls.

   SECURITY NOTE
   Everything a user types is added to the page with textContent, never
   innerHTML. That stops people from injecting HTML or scripts (XSS) through
   a post. Keep doing this when you connect Firebase.
*/
(function () {
  'use strict';

  var KEY = 'hub-discussion-v2';

  var CATS = [
    { id: 'online-courses', name: 'Online courses', desc: 'Share courses you have tried and ask which ones are worth your time.' },
    { id: 'exams', name: 'Exams', desc: 'Revision plans, timetables, tips and how to handle exam stress.' },
    { id: 'past-questions', name: 'Past questions', desc: 'Ask for a paper, or get help working through one.' },
    { id: 'general', name: 'General questions', desc: 'Anything about studying and life at MTU.' },
    { id: 'events', name: 'Events and hackathons', desc: 'Find teammates and talk about events worth going to.' }
  ];

  var state = { cat: 'all', sort: 'new', q: '' };
  var posts = load();
  var openThreads = {};
  var likedByMe = {};

  function $(id) { return document.getElementById(id); }
  var catList = $('catList'), catTitle = $('catTitle'), catDesc = $('catDesc');
  var threadsEl = $('threads'), emptyEl = $('emptyState'), statusEl = $('status');
  var filterText = $('filterText'), sortBy = $('sortBy');
  var postForm = $('postForm'), formError = $('formError'), compose = $('compose');
  var postCat = $('postCat'), eventField = $('eventField'), postDate = $('postDate');

  /* for the storage  */
  function seed() {
    var now = Date.now();
    var h = 3600 * 1000;
    return [
      { id: 's1', sample: true, cat: 'exams', title: 'How do you revise for a test in one week?', author: 'Sample student',
        time: now - 5 * h, helpful: 3, eventDate: '',
        body: 'I keep reading my notes but nothing sticks. Any method that worked for you?',
        replies: [{ author: 'Sample student', time: now - 3 * h, body: 'Try writing out what you remember from a blank page, then check your notes.' }] },
      { id: 's2', sample: true, cat: 'online-courses', title: 'Is CS50 too hard for a beginner?', author: 'Sample student',
        time: now - 26 * h, helpful: 4, eventDate: '',
        body: 'I want to start learning to code this month. Would you start with CS50 or something lighter?', replies: [] },
      { id: 's3', sample: true, cat: 'past-questions', title: 'Anyone have 200 Level Data Structures past questions?', author: 'Sample student',
        time: now - 30 * h, helpful: 2, eventDate: '',
        body: 'Looking for the last two sessions, so I can see how the questions are set.', replies: [] },
      { id: 's4', sample: true, cat: 'events', title: 'Looking for teammates for an online hackathon', author: 'Sample student',
        time: now - 48 * h, helpful: 5, eventDate: '2026-12-12',
        body: 'I can do the front end. Need one person for design and one for the back end.',
        replies: [{ author: 'Sample student', time: now - 40 * h, body: 'I can help with design. Send me the details.' }] },
      { id: 's5', sample: true, cat: 'general', title: 'Where is the best quiet place to study on campus?', author: 'Sample student',
        time: now - 72 * h, helpful: 1, eventDate: '', body: 'The library is full in the evenings. Any other good spots?', replies: [] }
    ];
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var data = JSON.parse(raw);
        if (Array.isArray(data)) { return data; }
      }
    } catch (e) { /* ignore and use sample posts */ }
    return seed();
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(posts)); } catch (e) { /* storage full or blocked */ }
  }

  /* ---------- helpers ---------- */
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) { node.className = cls; }
    if (text !== undefined) { node.textContent = text; }
    return node;
  }

  function ago(t) {
    var s = Math.floor((Date.now() - t) / 1000);
    if (s < 60) { return 'just now'; }
    var m = Math.floor(s / 60);
    if (m < 60) { return m + (m === 1 ? ' minute ago' : ' minutes ago'); }
    var h = Math.floor(m / 60);
    if (h < 24) { return h + (h === 1 ? ' hour ago' : ' hours ago'); }
    var d = Math.floor(h / 24);
    return d + (d === 1 ? ' day ago' : ' days ago');
  }

  function prettyDate(iso) {
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) { return ''; }
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function catById(id) {
    for (var i = 0; i < CATS.length; i++) { if (CATS[i].id === id) { return CATS[i]; } }
    return null;
  }

  function newId() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- category menu ---------- */
  function renderCats() {
    catList.innerHTML = '';
    var entries = [{ id: 'all', name: 'All posts' }].concat(CATS);
    entries.forEach(function (c) {
      var count = c.id === 'all' ? posts.length : posts.filter(function (p) { return p.cat === c.id; }).length;
      var li = document.createElement('li');
      var b = el('button', 'cat-btn');
      b.type = 'button';
      b.setAttribute('aria-pressed', state.cat === c.id ? 'true' : 'false');
      b.appendChild(el('span', '', c.name));
      b.appendChild(el('span', 'n', String(count)));
      b.addEventListener('click', function () { setCategory(c.id); });
      li.appendChild(b);
      catList.appendChild(li);
    });

    var current = catById(state.cat);
    catTitle.textContent = current ? current.name : 'All posts';
    catDesc.textContent = current ? current.desc : 'Every conversation, newest first.';
  }

  function setCategory(id) {
    state.cat = id;
    try {
      history.replaceState(null, '', id === 'all' ? location.pathname : '#' + id);
    } catch (e) { /* some browsers block this on local files: ignore */ }
    if (id !== 'all') { postCat.value = id; toggleEventField(); }
    statusEl.textContent = '';
    render();
  }

  /* ---------- form ---------- */
  function setupForm() {
    CATS.forEach(function (c) {
      var o = el('option', '', c.name);
      o.value = c.id;
      postCat.appendChild(o);
    });
    postCat.value = state.cat !== 'all' ? state.cat : 'general';
    toggleEventField();
    postCat.addEventListener('change', toggleEventField);
  }

  function toggleEventField() { eventField.hidden = postCat.value !== 'events'; }

  postForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var title = $('postTitle').value.trim();
    var body = $('postBody').value.trim();
    var name = $('postName').value.trim();
    var cat = postCat.value;

    if (!title) { formError.textContent = 'Add a title so people know what the post is about.'; return; }
    if (!body) { formError.textContent = 'Add some details so people can respond.'; return; }
    formError.textContent = '';

    posts.push({
      id: newId(), cat: cat, title: title, body: body, author: name || 'Anonymous',
      time: Date.now(), helpful: 0, replies: [], eventDate: cat === 'events' ? postDate.value : ''
    });
    save();

    $('postTitle').value = '';
    $('postBody').value = '';
    postDate.value = '';
    compose.open = false;

    filterText.value = ''; state.q = '';
    setCategory(state.cat === 'all' ? 'all' : cat);
    statusEl.textContent = 'Posted in ' + catById(cat).name + '.';
  });

  /* ---------- threads ---------- */
  function visiblePosts() {
    var q = state.q.toLowerCase();
    var list = posts.filter(function (p) {
      if (state.cat !== 'all' && p.cat !== state.cat) { return false; }
      if (q && (p.title + ' ' + p.body).toLowerCase().indexOf(q) === -1) { return false; }
      return true;
    });
    list.sort(function (a, b) {
      if (state.sort === 'helpful') { return b.helpful - a.helpful || b.time - a.time; }
      if (state.sort === 'replies') { return b.replies.length - a.replies.length || b.time - a.time; }
      return b.time - a.time;
    });
    return list;
  }

  function buildThread(p) {
    var art = el('article', 'thread glass');

    var head = el('div', 'thread-head');
    var c = catById(p.cat);
    if (c && state.cat === 'all') { head.appendChild(el('span', 'tag', c.name)); }
    if (p.sample) { head.appendChild(el('span', 'tag quiet', 'Sample')); }
    head.appendChild(el('span', '', p.author));
    head.appendChild(el('span', '', ago(p.time)));
    art.appendChild(head);

    art.appendChild(el('h3', 'thread-title', p.title));
    if (p.eventDate && prettyDate(p.eventDate)) {
      art.appendChild(el('p', 'event-date', 'Event date: ' + prettyDate(p.eventDate)));
    }
    art.appendChild(el('p', 'thread-body', p.body));

    var actions = el('div', 'thread-actions');

    var helpful = el('button', 'btn neo small', 'Helpful (' + p.helpful + ')');
    helpful.type = 'button';
    helpful.setAttribute('aria-pressed', likedByMe[p.id] ? 'true' : 'false');
    helpful.addEventListener('click', function () {
      if (likedByMe[p.id]) { p.helpful = Math.max(0, p.helpful - 1); likedByMe[p.id] = false; }
      else { p.helpful += 1; likedByMe[p.id] = true; }
      save(); render();
    });
    actions.appendChild(helpful);

    var repliesBtn = el('button', 'btn neo small', 'Replies (' + p.replies.length + ')');
    repliesBtn.type = 'button';
    var isOpen = !!openThreads[p.id];
    repliesBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    repliesBtn.setAttribute('aria-pressed', isOpen ? 'true' : 'false');
    actions.appendChild(repliesBtn);
    art.appendChild(actions);

    var box = el('div', 'replies');
    box.hidden = !isOpen;

    p.replies.forEach(function (r) {
      var rep = el('div', 'reply');
      var who = el('div', 'who');
      who.appendChild(el('span', '', r.author));
      who.appendChild(el('span', '', ago(r.time)));
      rep.appendChild(who);
      rep.appendChild(el('p', '', r.body));
      box.appendChild(rep);
    });

    var rf = el('form', 'reply-form');
    rf.noValidate = true;
    var ta = el('textarea', 'neo-inset');
    ta.maxLength = 600;
    ta.placeholder = 'Write a reply';
    ta.setAttribute('aria-label', 'Your reply');
    var row = el('div', 'row');
    var nm = el('input', 'neo-inset');
    nm.type = 'text'; nm.maxLength = 30; nm.placeholder = 'Your name (optional)';
    nm.setAttribute('aria-label', 'Your name (optional)');
    var send = el('button', 'btn btn-primary small', 'Reply');
    send.type = 'submit';
    row.appendChild(nm); row.appendChild(send);
    rf.appendChild(ta); rf.appendChild(row);
    rf.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = ta.value.trim();
      if (!text) { ta.focus(); return; }
      p.replies.push({ author: nm.value.trim() || 'Anonymous', time: Date.now(), body: text });
      openThreads[p.id] = true;
      save(); render();
    });
    box.appendChild(rf);
    art.appendChild(box);

    repliesBtn.addEventListener('click', function () {
      openThreads[p.id] = !openThreads[p.id];
      box.hidden = !openThreads[p.id];
      repliesBtn.setAttribute('aria-expanded', openThreads[p.id] ? 'true' : 'false');
      repliesBtn.setAttribute('aria-pressed', openThreads[p.id] ? 'true' : 'false');
    });

    return art;
  }

  function render() {
    renderCats();
    threadsEl.innerHTML = '';
    var list = visiblePosts();
    list.forEach(function (p) { threadsEl.appendChild(buildThread(p)); });
    emptyEl.hidden = list.length > 0;
  }

  filterText.addEventListener('input', function () { state.q = filterText.value.trim(); render(); });
  sortBy.addEventListener('change', function () { state.sort = sortBy.value; render(); });

  /* ---------- start ---------- */
  var fromHash = location.hash.replace('#', '');
  if (catById(fromHash)) { state.cat = fromHash; }
  setupForm();
  render();
})();
