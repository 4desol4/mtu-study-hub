/* MTU Study Hub: shared data
   This is the ONLY PLACE to edit colleges, departments, programs and past questions.
   Later the back end (Firebase) can replace PAST_QUESTIONS, but the shape stays the same.

   I couldn't rememebr the full programs and departments in CAS, so maybe you guys can edit it later.
*/
window.HUB = {

  // true  = show the example past questions marked "Sample" (good for demos)
  // false = hide them. Set this to false once real papers are added.
  SHOW_SAMPLES: true,

  LEVELS: ['100', '200', '300', '400', '500'],

  COLLEGES: [
    {
      code: 'CBAS',
      name: 'College of Basic and Applied Science',
      departments: {
        'Biochemistry': ['B.Sc. Biochemistry'],
        'Computer Science': ['B.Sc. Computer Science'],
        'Software Engineering': ['B.Sc. Software Engineering'],
        'Cyber Security': ['B.Sc. Cyber Security'],
        'Mathematics': ['B.Sc. Mathematics'],
        'Biology': ['B.Sc. Biology'],
        'Industrial Chemistry': ['B.Sc. Industrial Chemistry'],
        'Chemistry': ['B.Sc. Chemistry'],
        'Biotechnology': ['B.Sc. Biotechnology'],
        'Microbiology': ['B.Sc. Microbiology'],
        'Physics with Electronics': ['B.Sc. Physics with Electronics']
      }
    },
    {
      code: 'CHMS',
      name: 'College of Humanities and Management Sciences',
      departments: {
        'Accounting': ['B.Sc. Accounting'],
        'Finance': ['B.Sc. Finance'],
        'Business Administration': ['B.Sc. Business Administration'],
        'Economics': ['B.Sc. Economics'],
        'Mass Communication': ['B.Sc. Mass Communication'],
        'Peace and Conflict': ['B.Sc. Peace and Conflict'],
        'Philosophy and Religion': ['B.Sc. Philosophy and Religion'],
        'International Relations': ['B.Sc. International Relations'],
        'International Relations Personal Management': ['B.Sc. International Relations Personal Management'],
      }
    },
    {
      code: 'CAHS',
      name: 'College of Allied Health Sciences',
      departments: {
        'Anatomy': ['B.Sc. Anatomy'],
        'Medical Laboratory Science': ['B.MLS Medical Laboratory Science'],
        'Nursing Science': ['B.NSc. Nursing Science'],
        'Physiology': ['B.Sc. Physiology'],
        'Public Health': ['B.Sc. Public Health']
      }
    }
  ],

  /* PAST QUESTIONS
     One entry per paper. Copy this shape for each new one:
       {
         level: '200',
         college: 'CBAS',                       // CBAS, CHMS or CAHS
         department: 'Computer Science',        // must match a department name above
         program: 'B.Sc. Computer Science',     // must match a program name above
         code: 'CSC 201',
         title: 'Data Structures',
         session: '2023/2024',
         semester: 'First',
         url: 'papers/csc201-2023.pdf'          // where the file lives
       }
     The entries below are SAMPLES (sample: true) so you can see how the page looks. */
  PAST_QUESTIONS: [
    { level: '200', college: 'CBAS', department: 'Computer Science', program: 'B.Sc. Computer Science',
      code: 'CSC 201', title: 'Data Structures', session: '2023/2024', semester: 'First', url: '', sample: true },
    { level: '200', college: 'CBAS', department: 'Computer Science', program: 'B.Sc. Computer Science',
      code: 'CSC 202', title: 'Computer Architecture', session: '2023/2024', semester: 'Second', url: '', sample: true },
    { level: '100', college: 'CHMS', department: 'Accounting', program: 'B.Sc. Accounting',
      code: 'ACC 101', title: 'Principles of Accounting', session: '2022/2023', semester: 'First', url: '', sample: true },
    { level: '300', college: 'CAHS', department: 'Nursing Science', program: 'B.NSc. Nursing Science',
      code: 'NSC 301', title: 'Medical-Surgical Nursing', session: '2022/2023', semester: 'Second', url: '', sample: true }
  ]
};
