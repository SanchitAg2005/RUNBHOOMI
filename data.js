/* ==========================================================================
   RUNBHOOMI 2026-27 — Official Brochure Structure (Clean, No Example Data)
   Source: ARKA JAIN University Annual Sports Meet Rules & Regulations
   ========================================================================== */

window.RUNBHOOMI_CONFIG = {
  // Set your MongoDB Express/Node API base URL here when ready (e.g. 'https://api.yourdomain.com')
  API_BASE_URL: ''
};

window.RUNBHOOMI_SCHOOLS = [
  {
    code: 'SOET',
    name: 'School of Engineering & IT',
    shortName: 'Engineering & IT',
    colorName: 'Red',
    hex: '#ef4444',
    badgeClass: 'badge-soet',
    dotClass: 'dot-soet',
    logo: 'logo/engit.png',
    inaugurationMarks: 0,
    points: 0
  },
  {
    code: 'SOCM',
    name: 'School of Commerce & Management',
    shortName: 'Commerce & Mgmt',
    colorName: 'Green',
    hex: '#10b981',
    badgeClass: 'badge-socm',
    dotClass: 'dot-socm',
    logo: 'logo/image.png',
    inaugurationMarks: 0,
    points: 0
  },
  {
    code: 'SOHL',
    name: 'School of Humanities, Emversity, Law, Biotech & Optometry',
    shortName: 'Humanities & Law+',
    colorName: 'White',
    hex: '#475569',
    badgeClass: 'badge-sohl',
    dotClass: 'dot-sohl',
    logo: 'logo/image.png',
    inaugurationMarks: 0,
    points: 0
  },
  {
    code: 'SOPN',
    name: 'School of Pharmacy with Nursing',
    shortName: 'Pharmacy & Nursing',
    colorName: 'Blue',
    hex: '#3b82f6',
    badgeClass: 'badge-sopn',
    dotClass: 'dot-sopn',
    logo: 'logo/image.png',
    inaugurationMarks: 0,
    points: 0
  },
  {
    code: 'FAC',
    name: 'Faculty',
    shortName: 'Faculty',
    colorName: 'Yellow',
    hex: '#f59e0b',
    badgeClass: 'badge-fac',
    dotClass: 'dot-fac',
    logo: 'logo/image.png',
    inaugurationMarks: 0,
    points: 0
  }
];

window.RUNBHOOMI_EVENTS = [
  {
    id: 'cricket-boys',
    name: 'Cricket (Boys)',
    sport: 'Cricket',
    type: 'Team',
    category: 'Boys',
    format: 'League cum Knockout • 8 Overs (10 Overs Final)',
    venue: 'Main Cricket Ground',
    status: 'UPCOMING',
    coordinators: { male: 'To be announced', female: 'To be announced' },
    about: 'ICC T20 guidelines with Tennis Ball. 11 active + 4 reserve players. Max 3 teams per School. Impact Player allowed; Super Over on tie.',
    rules: [
      'All rules as per ICC T20 guidelines; matches played with TENNIS BALL.',
      '8 overs per innings in League/Knockout & Semi-Finals; 10 overs in Final.',
      'Max 2 overs per bowler (3 overs in Final); max 2 bouncers per over.',
      '11 active players + max 4 reserve players; playing 11 named before toss.',
      '10-minute grace period (5+5 min: -2 pts then -5 pts, total -7 pts) before walkover.'
    ],
    liveMatch: {
      matchTitle: 'Scheduled • Main Cricket Ground',
      teamA: { school: 'SOHL', name: 'Team A', score: '—', detail: '' },
      teamB: { school: 'SOHL', name: 'Team B', score: '—', detail: '' },
      note: 'Awaiting match start'
    },
    bracket: { qf: [], sf: [], final: [] }
  },
  {
    id: 'cricket-girls',
    name: 'Cricket (Girls)',
    sport: 'Cricket',
    type: 'Team',
    category: 'Girls',
    format: 'League cum Knockout • Tennis Ball',
    venue: 'Main Cricket Ground',
    status: 'UPCOMING',
    coordinators: { male: 'To be announced', female: 'To be announced' },
    about: 'Girls Cricket tournament under ICC T20 Tennis Ball rules. Girls may participate in up to 2 Team Events.',
    rules: [
      'Tennis Ball T20-style format with 8 overs per innings.',
      'Uniform School Dress Code mandatory.',
      'Student ID card mandatory for all participants.'
    ],
    liveMatch: {
      matchTitle: 'Scheduled • Main Cricket Ground',
      teamA: { school: 'SOHL', name: 'Team A', score: '—', detail: '' },
      teamB: { school: 'SOHL', name: 'Team B', score: '—', detail: '' },
      note: 'Awaiting match start'
    },
    bracket: { qf: [], sf: [], final: [] }
  },
  {
    id: 'football-boys',
    name: 'Football (Boys & Girls)',
    sport: 'Football',
    type: 'Team',
    category: 'Boys / Girls',
    format: 'Knockout • 40 Mins (20+20)',
    venue: 'University Football Field',
    status: 'UPCOMING',
    coordinators: { male: 'To be announced', female: 'To be announced' },
    about: 'Standard FIFA knockout tournament. 11 active (10+1 GK), max 15 squad, 3 substitutions. 10-min extra time + 5 penalties on tie.',
    rules: [
      '2 halves of 20 minutes each with a 5-minute half-time break.',
      'Max 15 players in squad; 11 active; 3 standard substitutions allowed.',
      'Level score: 10 mins extra time (5+5), then 5 penalties each.',
      'Referee decision is final and binding; leaving field = disqualification.'
    ],
    liveMatch: {
      matchTitle: 'Scheduled • Football Field',
      teamA: { school: 'SOHL', name: 'Team A', score: '—', detail: '' },
      teamB: { school: 'SOHL', name: 'Team B', score: '—', detail: '' },
      note: 'Awaiting match start'
    },
    bracket: { qf: [], sf: [], final: [] }
  },
  {
    id: 'volleyball-boys',
    name: 'Volleyball (Boys & Girls)',
    sport: 'Volleyball',
    type: 'Team',
    category: 'Boys / Girls',
    format: 'League cum Knockout • Best of 3 Sets',
    venue: 'Volleyball Court',
    status: 'UPCOMING',
    coordinators: { male: 'To be announced', female: 'To be announced' },
    about: 'VFI rules. Max 12 players (6 active). Best of 3 sets of 21 points (25 points in Semi-Finals & Final). Continuous point rules apply.',
    rules: [
      'Best of 3 sets: 21 points in League/Knockout, 25 points in SF & Final.',
      'Service change counts as a point (continuous point rules).',
      'Online ball during play and service is considered right.'
    ],
    liveMatch: {
      matchTitle: 'Scheduled • Volleyball Court',
      teamA: { school: 'SOHL', name: 'Team A', score: '—', detail: '' },
      teamB: { school: 'SOHL', name: 'Team B', score: '—', detail: '' },
      note: 'Awaiting match start'
    },
    bracket: { qf: [], sf: [], final: [] }
  },
  {
    id: 'basketball-boys',
    name: 'Basketball (Boys & Girls)',
    sport: 'Basketball',
    type: 'Team',
    category: 'Boys / Girls',
    format: '4 Quarters × 10 Mins • Size-7',
    venue: 'Basketball Arena',
    status: 'UPCOMING',
    coordinators: { male: 'To be announced', female: 'To be announced' },
    about: 'Full-court international rules. Max 12 players (5 active), rolling substitutions. 4 quarters of 10 mins (7 mins for Girls).',
    rules: [
      '4 quarters of 10 mins each (Boys) / 7 mins each (Girls); 5-min break after Q2.',
      '5 personal fouls per player; after 4 team fouls, 2 free shots awarded.',
      'Tie-breaker: 5-minute overtime periods until winner is decided.'
    ],
    liveMatch: {
      matchTitle: 'Scheduled • Basketball Arena',
      teamA: { school: 'SOHL', name: 'Team A', score: '—', detail: '' },
      teamB: { school: 'SOHL', name: 'Team B', score: '—', detail: '' },
      note: 'Awaiting match start'
    },
    bracket: { qf: [], sf: [], final: [] }
  },
  {
    id: 'handball-boys',
    name: 'Handball (Boys & Girls)',
    sport: 'Handball',
    type: 'Team',
    category: 'Boys / Girls',
    format: '2 Periods × 30 Mins • 7 Players',
    venue: 'Handball Court',
    status: 'UPCOMING',
    coordinators: { male: 'To be announced', female: 'To be announced' },
    about: '7-a-side (1 GK + 6 outfield). Max 3 steps for 3 seconds without dribbling. Only GK allowed in goal area.',
    rules: [
      'Two periods of 30 minutes each.',
      'Outfield players may touch ball above the knee only.',
      'Max 3 steps for up to 3 seconds without dribbling.'
    ],
    liveMatch: {
      matchTitle: 'Scheduled • Handball Court',
      teamA: { school: 'SOHL', name: 'Team A', score: '—', detail: '' },
      teamB: { school: 'SOHL', name: 'Team B', score: '—', detail: '' },
      note: 'Awaiting match start'
    },
    bracket: { qf: [], sf: [], final: [] }
  },
  {
    id: 'tug-of-war',
    name: 'Tug of War (Boys & Girls)',
    sport: 'Tug of War',
    type: 'Team',
    category: 'Boys / Girls',
    format: 'Knockout • Best of 3 Pulls',
    venue: 'Central Lawn',
    status: 'UPCOMING',
    coordinators: { male: 'To be announced', female: 'To be announced' },
    about: 'Ultimate test of team strength and coordination. Girls can participate in Tug of War in addition to 2 other team events.',
    rules: [
      'Best of 3 pulls; teams switch sides after each pull.',
      'No sitting or locking the rope around body parts.',
      'Winner: 100 pts, Runner-up: 50 pts.'
    ],
    liveMatch: {
      matchTitle: 'Scheduled • Central Lawn',
      teamA: { school: 'SOHL', name: 'Team A', score: '—', detail: '' },
      teamB: { school: 'SOHL', name: 'Team B', score: '—', detail: '' },
      note: 'Awaiting match start'
    },
    bracket: { qf: [], sf: [], final: [] }
  },
  {
    id: 'table-tennis',
    name: 'Table Tennis (Singles & Doubles)',
    sport: 'Table Tennis',
    type: 'Individual / Team',
    category: 'Boys / Girls',
    format: 'Group + Knockout • Best of 5 (Men) / 3 (Women)',
    venue: 'Indoor Sports Complex',
    status: 'UPCOMING',
    coordinators: { male: 'To be announced', female: 'To be announced' },
    about: 'ABC vs XYZ team format (5 matches for Men, 3 for Women) plus Singles & Doubles categories.',
    rules: [
      'Men: 5 matches (S, S, D, S, S), each best of 5 games.',
      'Women: 3 matches (S, D, S), each best of 3 games.',
      'Disqualification from 2 matches results in automatic event disqualification.'
    ],
    liveMatch: {
      matchTitle: 'Scheduled • Indoor Complex',
      teamA: { school: 'SOHL', name: 'Player/Team A', score: '—', detail: '' },
      teamB: { school: 'SOHL', name: 'Player/Team B', score: '—', detail: '' },
      note: 'Awaiting match start'
    },
    bracket: { qf: [], sf: [], final: [] }
  },
  {
    id: 'chess',
    name: 'Chess (Team & Individual)',
    sport: 'Chess',
    type: 'Team / Individual',
    category: 'All',
    format: '30-Min Straight Finish • 5-Board Team',
    venue: 'Academic Block Hall',
    status: 'UPCOMING',
    coordinators: { male: 'To be announced', female: 'To be announced' },
    about: '5-member mixed teams with fixed board order. 30-min chess clocks, touch-to-move strictly enforced. 5-min blitz tie-breaker.',
    rules: [
      '30 minutes straight finish; press clock with same hand used to move.',
      'Touch-to-move strictly followed; illegal move = 20-second penalty.',
      'Win = 1 pt, Draw = 0.5 pt, Loss = 0 pt. Tie-breaker: 5-min blitz.'
    ],
    liveMatch: {
      matchTitle: 'Scheduled • Academic Block',
      teamA: { school: 'SOHL', name: 'Team A', score: '—', detail: '' },
      teamB: { school: 'SOHL', name: 'Team B', score: '—', detail: '' },
      note: 'Awaiting match start'
    },
    bracket: { qf: [], sf: [], final: [] }
  },
  {
    id: 'athletics',
    name: 'Athletics (100m, 200m, 400m, Relay, Throws)',
    sport: 'Athletics',
    type: 'Individual',
    category: 'Boys / Girls',
    format: 'Heats & Finals • Open for All',
    venue: 'University Athletics Track',
    status: 'UPCOMING',
    coordinators: { male: 'To be announced', female: 'To be announced' },
    about: 'Includes 100m, 200m, 400m, 4×100m Relay, Shot Put, and Discus Throw. Open for all schools with no participation limit.',
    rules: [
      'Open for all schools; no limit on number of participants.',
      'Individual event points: Winner = 20 pts, Runner-up = 10 pts.',
      'Proper sports shoes/spikes and School dress code required.'
    ],
    liveMatch: {
      matchTitle: 'Scheduled • Athletics Track',
      teamA: { school: 'SOHL', name: 'Heats', score: '—', detail: '' },
      teamB: { school: 'SOHL', name: 'Finals', score: '—', detail: '' },
      note: 'Awaiting schedule'
    },
    bracket: { qf: [], sf: [], final: [] }
  },
  {
    id: 'powerlifting',
    name: 'Powerlifting (Deadlift, Bench Press, Squat)',
    sport: 'Powerlifting',
    type: 'Individual',
    category: 'Boys / Girls',
    format: 'Weight Categories • Open for All',
    venue: 'University Gymnasium',
    status: 'UPCOMING',
    coordinators: { male: 'To be announced', female: 'To be announced' },
    about: 'Deadlift, Bench Press, and Squat across weight classes: Below 65kg, 65-74kg, 75-90kg, Above 90kg (Boys); Below 50kg, 50-57kg, 58-70kg, Above 70kg (Girls).',
    rules: [
      'Weigh-in mandatory before competition starts.',
      '3 attempts per lift; highest valid lift counts.',
      'Individual event points: Winner = 20 pts, Runner-up = 10 pts.'
    ],
    liveMatch: {
      matchTitle: 'Scheduled • Gymnasium',
      teamA: { school: 'SOHL', name: 'Boys Categories', score: '—', detail: '' },
      teamB: { school: 'SOHL', name: 'Girls Categories', score: '—', detail: '' },
      note: 'Awaiting weigh-in'
    },
    bracket: { qf: [], sf: [], final: [] }
  },
  {
    id: 'taekwondo',
    name: 'Taekwondo (Kyorugi)',
    sport: 'Taekwondo',
    type: 'Individual',
    category: 'Boys / Girls',
    format: '3 Rounds × 1 Min • WT Guidelines',
    venue: 'Indoor Mat Arena',
    status: 'UPCOMING',
    coordinators: { male: 'To be announced', female: 'To be announced' },
    about: 'World Taekwondo (WT) guidelines. 3 rounds of 1 min (30s break). Scoring: 1 pt trunk, 2 pt turning trunk, 3 pt head, 4 pt turning head.',
    rules: [
      'Men: -54, -58, -63, -68, -74, +74 kg | Women: -46, -49, -53, -57, -62, +62 kg.',
      'Proper uniform & safety gear mandatory; missing weigh-in = disqualification.',
      'Winner by higher total score or knockout.'
    ],
    liveMatch: {
      matchTitle: 'Scheduled • Mat Arena',
      teamA: { school: 'SOHL', name: 'Men Bouts', score: '—', detail: '' },
      teamB: { school: 'SOHL', name: 'Women Bouts', score: '—', detail: '' },
      note: 'Awaiting weigh-in'
    },
    bracket: { qf: [], sf: [], final: [] }
  }
];

window.RUNBHOOMI_TEAMS = [];
window.RUNBHOOMI_COMMUNITY = [];

window.RUNBHOOMI_LEADERSHIP = [
  { name: 'Dr. Roychand Chenraj', role: 'Chancellor', photo: 'assets/profiles/roychand-chenraj.jpg' },
  { name: 'Dr. Amit Kumar Shrivastav', role: 'Director cum Registrar, AJU', photo: 'assets/profiles/amit-kumar-shrivastav.jpg' },
  { name: 'Prof. (Dr.) Easwaran Iyer', role: 'Vice-Chancellor', photo: 'assets/profiles/easwaran-iyer.jpg' },
  { name: 'Prof. (Dr.) Angad Tiwary', role: 'Pro Vice Chancellor', photo: 'assets/profiles/angad-tiwary.jpg' },
  { name: 'Mrs. Richa Garg', role: 'Chief Finance & Account Officer', photo: 'assets/profiles/richa-garg.jpg' },
  { name: 'Dr. Arvind Kumar Pandey', role: 'IQAC Director', photo: 'assets/profiles/arvind-kumar-pandey.jpg' }
];

window.RUNBHOOMI_COMMITTEE = {
  chairperson: 'Dr. Rupa Sarkar',
  chairpersonPhoto: 'assets/profiles/rupa-sarkar.jpg',
  memberSecretary: 'Dr. Shweta Shrivastav',
  memberSecretaryPhoto: 'assets/profiles/shweta-shrivastav.jpg',
  members: [
    { name: 'Mr. Vishal Kumar', photo: 'assets/profiles/vishal-kumar.jpg' },
    { name: 'Mr. Aasish Kumar Singh', photo: 'assets/profiles/aasish-kumar-singh.jpg' },
    { name: 'Mr. Ashok Kumar Sharma', photo: 'assets/profiles/ashok-kumar-sharma.jpg' },
    { name: 'Dr. Santosh Kumar Singh', photo: 'assets/profiles/santosh-kumar-singh.jpg' },
    { name: 'Dr. Chandraprabha Sahu', photo: 'assets/profiles/chandraprabha-sahu.jpg' },
    { name: 'Mr. Sumanta Sen', photo: 'assets/profiles/sumanta-sen.jpg' },
    { name: 'Mr. Rohit Paul Lakra', photo: 'assets/profiles/rohit-paul-lakra.jpg' },
    { name: 'Mr. Amardeeep Samad', photo: 'assets/profiles/amardeeep-samad.jpg' },
    { name: 'Mr. Aamir Shafi', photo: 'assets/profiles/aamir-shafi.jpg' },
    { name: 'Dr. Debanjan Ghosh', photo: 'assets/profiles/debanjan-ghosh.jpg' },
    { name: 'Dr. Sweta Kumari Barnwal', photo: 'assets/profiles/sweta-kumari-barnwal.jpg' },
    { name: 'Dr. Atul Pathak', photo: 'assets/profiles/atul-pathak.jpg' },
    { name: 'Dr. Nishant Singh', photo: 'assets/profiles/nishant-singh.jpg' }
    

  ]
};

window.RUNBHOOMI_GALLERY = [
  { src: 'galarey/1.png', alt: 'RUNBHOOMI Highlight 1' },
  { src: 'galarey/2.png', alt: 'RUNBHOOMI Highlight 2' },
  { src: 'galarey/3.png', alt: 'RUNBHOOMI Highlight 3' },
  { src: 'galarey/4.png', alt: 'RUNBHOOMI Highlight 4' },
  { src: 'galarey/5.png', alt: 'RUNBHOOMI Highlight 5' },
  { src: 'galarey/6.png', alt: 'RUNBHOOMI Highlight 6' },
  { src: 'galarey/7.png', alt: 'RUNBHOOMI Highlight 7' },
  { src: 'galarey/8.png', alt: 'RUNBHOOMI Highlight 8' }
];

window.RUNBHOOMI_HERO_COLLAGE = 'galarey/campus.png';

window.RUNBHOOMI_DEVELOPER = {
  name: 'Sanchit Agarwal',
  portfolioUrl: 'https://www.sanchitagarwal.tech',
  linkedinUrl: 'https://www.linkedin.com/in/YOUR_LINKEDIN_USERNAME'
};
