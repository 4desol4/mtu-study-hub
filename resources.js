/* MTU Study Hub: course, textbook and learning-site lists
   Used by courses.html and learn.html. To add a resource, copy one line and edit it.

   BEFORE YOU PUBLISH: click every link once. Websites move pages around, and
   a broken link makes the whole hub look careless.
   Also I got most of these sites from ones I've visited before and also some from Claude sooooo. I guess you can also 
   add more if you want to help.
*/
(function () {
  'use strict';

  /* ---------- Online courses, by college (courses.html) ---------- */
  var COURSES = [
    { name: 'CS50: Introduction to Computer Science', by: 'Harvard', college: 'CBAS', cost: 'Free',
      desc: 'A famous first course in programming and problem solving, with video lectures and exercises.',
      url: 'https://cs50.harvard.edu/x/' },
    { name: 'Introduction to Algorithms', by: 'MIT OpenCourseWare', college: 'CBAS', cost: 'Free',
      desc: 'Lecture videos, notes and problem sets on how to design and compare algorithms.',
      url: 'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/' },
    { name: 'Responsive Web Design', by: 'freeCodeCamp', college: 'CBAS', cost: 'Free',
      desc: 'Learn HTML and CSS by building real pages, with a certificate when you finish the projects.',
      url: 'https://www.freecodecamp.org/learn/' },
    { name: 'Networking and cybersecurity courses', by: 'Cisco Networking Academy', college: 'CBAS', cost: 'Free',
      desc: 'Entry courses on networks and cybersecurity, a good match for Cyber Security and Computer Science students.',
      url: 'https://www.netacad.com/' },
    { name: 'Biology', by: 'Khan Academy', college: 'CBAS', cost: 'Free',
      desc: 'Cells, genetics, evolution and more, explained with short videos and practice questions.',
      url: 'https://www.khanacademy.org/science/biology' },
    { name: 'Chemistry', by: 'Khan Academy', college: 'CBAS', cost: 'Free',
      desc: 'From atoms and bonding to reactions and equilibrium, with exercises after each topic.',
      url: 'https://www.khanacademy.org/science/chemistry' },

    { name: 'Microeconomics', by: 'Khan Academy', college: 'CHMS', cost: 'Free',
      desc: 'Supply, demand, markets and decision making, step by step.',
      url: 'https://www.khanacademy.org/economics-finance-domain/microeconomics' },
    { name: 'Finance and capital markets', by: 'Khan Academy', college: 'CHMS', cost: 'Free',
      desc: 'Interest, stocks, bonds and how money moves, useful for Accounting and Economics.',
      url: 'https://www.khanacademy.org/economics-finance-domain/core-finance' },
    { name: 'Business and management courses', by: 'Saylor Academy', college: 'CHMS', cost: 'Free',
      desc: 'Complete college-style courses in business, with free certificates for some.',
      url: 'https://learn.saylor.org/' },
    { name: 'Fundamentals of Digital Marketing', by: 'Google', college: 'CHMS', cost: 'Free',
      desc: 'A practical course on online advertising, social media and analytics, good for Mass Communication.',
      url: 'https://learndigital.withgoogle.com/digitalgarage' },

    { name: 'Health and medicine', by: 'Khan Academy', college: 'CAHS', cost: 'Free',
      desc: 'Human body systems, diseases and clinical topics in short, clear lessons.',
      url: 'https://www.khanacademy.org/science/health-and-medicine' },
    { name: 'Health emergency and public health courses', by: 'OpenWHO', college: 'CAHS', cost: 'Free',
      desc: 'Courses from the World Health Organization on outbreaks, infection control and public health.',
      url: 'https://openwho.org/' },
    { name: 'Human anatomy and physiology textbooks', by: 'OpenStax', college: 'CAHS', cost: 'Free',
      desc: 'A full, free college textbook with diagrams, review questions and chapter summaries.',
      url: 'https://openstax.org/subjects/science' },

    { name: 'Learning How to Learn', by: 'Coursera', college: 'All', cost: 'Free to audit',
      desc: 'Research-based study techniques that help any student remember more in less time.',
      url: 'https://www.coursera.org/learn/learning-how-to-learn' },
    { name: 'Free skills courses', by: 'IBM SkillsBuild', college: 'All', cost: 'Free',
      desc: 'Short courses on AI, data, cybersecurity and workplace skills, with digital badges.',
      url: 'https://skillsbuild.org/' }
  ];

  /* ---------- Free textbook libraries (courses.html) ---------- */
  var TEXTBOOKS = [
    { name: 'OpenStax', by: 'Rice University', cost: 'Free',
      desc: 'Peer-reviewed college textbooks in science, maths, business and social science. Read online or download.',
      url: 'https://openstax.org/' },
    { name: 'LibreTexts', by: 'LibreTexts', cost: 'Free',
      desc: 'A huge library of open textbooks across chemistry, biology, computing, health and more.',
      url: 'https://libretexts.org/' },
    { name: 'Open Textbook Library', by: 'University of Minnesota', cost: 'Free',
      desc: 'A searchable catalogue of open textbooks, with reviews from lecturers.',
      url: 'https://open.umn.edu/opentextbooks' },
    { name: 'Directory of Open Access Books', by: 'DOAB', cost: 'Free',
      desc: 'Thousands of academic books that publishers have made free to read.',
      url: 'https://www.doabooks.org/' },
    { name: 'NCBI Bookshelf', by: 'US National Library of Medicine', cost: 'Free',
      desc: 'Free medical and health textbooks, handy for Allied Health students.',
      url: 'https://www.ncbi.nlm.nih.gov/books/' },
    { name: 'Internet Archive', by: 'Internet Archive', cost: 'Free to borrow',
      desc: 'Borrow digital copies of many textbooks, the same way you would from a library.',
      url: 'https://archive.org/' }
  ];

  /* ---------- Learning sites, by topic (learn.html) ---------- */
  var TOPICS = [
    { id: 'tech', name: 'Tech and cybersecurity' },
    { id: 'science', name: 'Science and maths' },
    { id: 'business', name: 'Business and communication' },
    { id: 'health', name: 'Health' },
    { id: 'study', name: 'Study skills' },
    { id: 'events', name: 'Hackathons and events' }
  ];

  var SITES = [
    { name: 'freeCodeCamp', topic: 'tech', cost: 'Free',
      desc: 'Learn to code by doing, with certificates and a large community.', url: 'https://www.freecodecamp.org/' },
    { name: 'TryHackMe', topic: 'tech', cost: 'Free and paid',
      desc: 'Beginner-friendly, hands-on cybersecurity lessons you complete in your browser.', url: 'https://tryhackme.com/' },
    { name: 'The Odin Project', topic: 'tech', cost: 'Free',
      desc: 'A full web development path built around real projects.', url: 'https://www.theodinproject.com/' },
    { name: 'W3Schools', topic: 'tech', cost: 'Free',
      desc: 'Quick references and examples for HTML, CSS, JavaScript, SQL and Python.', url: 'https://www.w3schools.com/' },

    { name: 'Khan Academy', topic: 'science', cost: 'Free',
      desc: 'Maths, biology, chemistry and physics explained from the basics up.', url: 'https://www.khanacademy.org/' },
    { name: 'MIT OpenCourseWare', topic: 'science', cost: 'Free',
      desc: 'Lecture notes, videos and exams from real MIT courses.', url: 'https://ocw.mit.edu/' },
    { name: 'PhET Simulations', topic: 'science', cost: 'Free',
      desc: 'Interactive science and maths simulations that make hard ideas easier to see.', url: 'https://phet.colorado.edu/' },

    { name: 'Saylor Academy', topic: 'business', cost: 'Free',
      desc: 'Full courses in business, economics and communication, with free certificates.', url: 'https://learn.saylor.org/' },
    { name: 'Google Digital Garage', topic: 'business', cost: 'Free',
      desc: 'Practical lessons on marketing, careers and working online.', url: 'https://learndigital.withgoogle.com/digitalgarage' },
    { name: 'Alison', topic: 'business', cost: 'Free, paid certificate',
      desc: 'Short courses on business, accounting and office skills.', url: 'https://alison.com/' },

    { name: 'OpenWHO', topic: 'health', cost: 'Free',
      desc: 'Courses from the World Health Organization on public health and emergencies.', url: 'https://openwho.org/' },
    { name: 'Khan Academy: Health and medicine', topic: 'health', cost: 'Free',
      desc: 'Body systems, diseases and clinical topics in short lessons.', url: 'https://www.khanacademy.org/science/health-and-medicine' },

    { name: 'Coursera: Learning How to Learn', topic: 'study', cost: 'Free to audit',
      desc: 'Study methods that are backed by research on how memory works.', url: 'https://www.coursera.org/learn/learning-how-to-learn' },
    { name: 'Anki', topic: 'study', cost: 'Free on computer and Android',
      desc: 'Flashcards that show you each card just before you would forget it.', url: 'https://apps.ankiweb.net/' },
    { name: 'Google Scholar', topic: 'study', cost: 'Free',
      desc: 'Search research papers and see how to cite them for your projects.', url: 'https://scholar.google.com/' },
    { name: 'Zotero', topic: 'study', cost: 'Free',
      desc: 'Collect sources and build your reference list automatically.', url: 'https://www.zotero.org/' },

    { name: 'Devpost', topic: 'events', cost: 'Free',
      desc: 'Find online and in-person hackathons, with prizes and team-finding.', url: 'https://devpost.com/hackathons' },
    { name: 'Major League Hacking', topic: 'events', cost: 'Free',
      desc: 'Student hackathons around the world, many of them online.', url: 'https://mlh.io/' }
  ];

  /* ---------- Page code ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text !== undefined) { n.textContent = text; }
    return n;
  }

  function row(item, tags) {
    var r = el('div', 'index-row');
    r.appendChild(el('h3', '', item.name));

    var body = el('div');
    body.appendChild(el('p', '', item.desc));
    var meta = el('div', 'meta');
    tags.forEach(function (t) { if (t) { meta.appendChild(el('span', '', t)); } });
    body.appendChild(meta);
    r.appendChild(body);

    var a = el('a', 'go', 'Visit site');
    a.href = item.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.setAttribute('aria-label', 'Visit ' + item.name + ' (opens in a new tab)');
    r.appendChild(a);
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

  /* courses.html */
  var courseList = document.getElementById('courseList');
  if (courseList) {
    var COLLEGES = [
      { id: 'all', name: 'All colleges' },
      { id: 'CBAS', name: 'CBAS' },
      { id: 'CHMS', name: 'CHMS' },
      { id: 'CAHS', name: 'CAHS' }
    ];
    var showCourses = function (id) {
      var rows = COURSES.filter(function (c) { return id === 'all' || c.college === id || c.college === 'All'; })
        .map(function (c) { return row(c, [c.by, c.college === 'All' ? 'Any college' : c.college, c.cost]); });
      paint(courseList, rows, 'No courses listed for this college yet.');
    };
    chips(document.getElementById('collegeChips'), COLLEGES, showCourses);
    showCourses('all');

    paint(document.getElementById('bookList'),
      TEXTBOOKS.map(function (b) { return row(b, [b.by, b.cost]); }), '');
  }

  /* learn.html */
  var siteList = document.getElementById('siteList');
  if (siteList) {
    var TOPIC_CHIPS = [{ id: 'all', name: 'All topics' }].concat(TOPICS);
    var topicName = {};
    TOPICS.forEach(function (t) { topicName[t.id] = t.name; });
    var showSites = function (id) {
      var rows = SITES.filter(function (s) { return id === 'all' || s.topic === id; })
        .map(function (s) { return row(s, [topicName[s.topic], s.cost]); });
      paint(siteList, rows, 'No sites listed for this topic yet.');
    };
    chips(document.getElementById('topicChips'), TOPIC_CHIPS, showSites);
    showSites('all');
  }
})();
