/* ==========================================================================
   RUNBHOOMI 2026-27 — Application Logic, JWT Auth, Community & API Layer
   ========================================================================== */

(function () {
  const STORAGE_KEY = 'runbhoomi_2026_state_v2';
  const JWT_KEY = 'runbhoomi_jwt';
  const API_URL_KEY = 'runbhoomi_api_url';

  function getApiBaseUrl() {
    return localStorage.getItem(API_URL_KEY) || (window.RUNBHOOMI_CONFIG && window.RUNBHOOMI_CONFIG.API_BASE_URL) || '';
  }

  function getJwtToken() {
    return localStorage.getItem(JWT_KEY) || '';
  }

  function isAdminAuthenticated() {
    return Boolean(getJwtToken());
  }

  async function apiFetch(endpoint, options = {}) {
    const baseUrl = getApiBaseUrl();
    if (!baseUrl) return null; // Offline / local-only mode until MongoDB API URL is provided

    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    const token = getJwtToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${baseUrl.replace(/\/$/, '')}${endpoint}`, {
      ...options,
      headers
    });
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem(JWT_KEY);
      render();
      throw new Error('Unauthorized — please sign in again.');
    }
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || `API Error (${res.status})`);
    }
    return res.json();
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          schools: parsed.schools || window.RUNBHOOMI_SCHOOLS,
          events: parsed.events || window.RUNBHOOMI_EVENTS,
          teams: parsed.teams || [],
          community: parsed.community || []
        };
      }
    } catch (e) {
      console.warn('Failed to load saved state:', e);
    }
    return {
      schools: JSON.parse(JSON.stringify(window.RUNBHOOMI_SCHOOLS)),
      events: JSON.parse(JSON.stringify(window.RUNBHOOMI_EVENTS)),
      teams: [],
      community: []
    };
  }

  let state = loadState();
  let currentTab = 'home';
  let selectedEventId = state.events[0].id;
  let eventFilter = 'ALL';
  let searchQuery = '';

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Could not persist state:', e);
    }
  }

  const escapeHtml = v => String(v || '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

  function getSchool(code) {
    return state.schools.find(s => s.code === code) || state.schools[0];
  }

  // Fuzzy Search
  function fuzzyScore(query, text) {
    if (!query) return 1;
    const q = query.toLowerCase().trim();
    const t = (text || '').toLowerCase();
    if (t.includes(q)) return 100 - t.indexOf(q);
    let qi = 0;
    let score = 0;
    for (let i = 0; i < t.length && qi < q.length; i++) {
      if (t[i] === q[qi]) {
        score += 2;
        qi++;
      }
    }
    return qi === q.length ? score : 0;
  }

  function filterEvents(query, categoryFilter) {
    return state.events
      .filter(ev => {
        if (categoryFilter === 'LIVE') return ev.status === 'LIVE';
        if (categoryFilter === 'TEAM') return ev.type.includes('Team');
        if (categoryFilter === 'INDIVIDUAL') return ev.type.includes('Individual');
        return true;
      })
      .map(ev => {
        const hay = `${ev.name} ${ev.sport} ${ev.category} ${ev.venue} ${ev.about} ${ev.coordinators.male} ${ev.coordinators.female}`;
        return { ev, score: fuzzyScore(query, hay) };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map(item => item.ev);
  }

  window.navigateTo = function (tab, eventId) {
    const routes = {
      home: 'index.html',
      events: 'events.html',
      scoreboard: 'scoreboard.html',
      leaderboard: 'leaderboard.html',
      community: 'community.html',
      'event-detail': eventId ? `event.html?id=${encodeURIComponent(eventId)}` : 'events.html'
    };
    const target = routes[tab] || 'index.html';
    window.location.href = target;
  };

  window.setEventFilter = function (filter) {
    eventFilter = filter;
    render();
  };

  window.handleSearchInput = function (val) {
    searchQuery = val;
    renderSearchDropdown();
    if (currentTab === 'events' || currentTab === 'scoreboard') {
      renderMainContent();
    }
  };

  function showToast(msg) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-2');
    setTimeout(() => {
      toast.classList.add('opacity-0', 'pointer-events-none', 'translate-y-2');
    }, 2600);
  }

  // ========================================================================
  // SEARCH DROPDOWN
  // ========================================================================
  function renderSearchDropdown() {
    const box = document.getElementById('search-results-dropdown');
    if (!box) return;
    const q = searchQuery.trim();
    if (!q) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }

    const matchedEvents = filterEvents(q, 'ALL').slice(0, 5);
    const matchedTeams = state.teams
      .map(t => ({ t, s: fuzzyScore(q, `${t.teamName} ${t.school} ${t.captain} ${(t.players || []).map(p => p.name).join(' ')}`) }))
      .filter(x => x.s > 0)
      .slice(0, 3)
      .map(x => x.t);

    if (matchedEvents.length === 0 && matchedTeams.length === 0) {
      box.innerHTML = `<div class="p-4 text-sm text-slate-500 text-center">No matches found for "${q}"</div>`;
      box.classList.remove('hidden');
      return;
    }

    let html = '';
    if (matchedEvents.length) {
      html += `<div class="px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">Events</div>`;
      matchedEvents.forEach(ev => {
        html += `
          <button onclick="document.getElementById('search-results-dropdown').classList.add('hidden'); navigateTo('event-detail', '${ev.id}')"
            class="w-full text-left px-3 py-2.5 hover:bg-white/80 flex items-center justify-between gap-2 rounded-xl transition">
            <div>
              <div class="text-sm font-semibold text-slate-800">${ev.name}</div>
              <div class="text-xs text-slate-500">${ev.venue} • ${ev.format}</div>
            </div>
            <span class="text-[11px] font-bold px-2 py-0.5 rounded-full ${ev.status === 'LIVE' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'}">${ev.status}</span>
          </button>`;
      });
    }
    if (matchedTeams.length) {
      html += `<div class="px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 border-t border-slate-200/60 mt-1">Teams</div>`;
      matchedTeams.forEach(tm => {
        const sc = getSchool(tm.school);
        html += `
          <div class="px-3 py-2 flex items-center justify-between gap-2 rounded-xl">
            <div>
              <div class="text-sm font-semibold text-slate-800">${tm.teamName}</div>
              <div class="text-xs text-slate-500">Capt: ${tm.captain} • ${(tm.players || []).length} players</div>
            </div>
            <span class="text-[11px] font-bold px-2 py-0.5 rounded-full ${sc.badgeClass}">${sc.code}</span>
          </div>`;
      });
    }
    box.innerHTML = html;
    box.classList.remove('hidden');
  }

  // ========================================================================
  // PUBLIC PAGES
  // ========================================================================
  function renderHome() {
    const liveEvents = state.events.filter(e => e.status === 'LIVE');
    return `
      <!-- Hero Section -->
      <section class="neo-glass-elevated hero-collage p-5 md:p-8 mb-6" style="--hero-collage: url('${window.RUNBHOOMI_HERO_COLLAGE || ''}');">
        <div class="school-spectrum-bar absolute top-0 left-0 right-0"></div>
        <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-5 pt-2">
          <div class="max-w-2xl">
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 border border-white text-xs font-bold text-slate-700 shadow-sm mb-3">
              <span class="live-pulse"></span>
              ARKA JAIN UNIVERSITY • 21–23 DEC 2026
            </div>
            <h1 class="text-3xl md:text-5xl font-extrabold text-slate-900 leading-tight">
              RUNBHOOMI <span class="text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-blue-600 to-emerald-500">2026-27</span>
            </h1>
            <p class="text-slate-600 mt-2.5 text-sm md:text-base leading-relaxed">
              Annual Sports Meet Management & Live Match Center. Track live scoreboards, knockout playoffs, official rules, community highlights, and school standings.
            </p>
            <div class="flex flex-wrap gap-3 mt-5">
              <a href="scoreboard.html" class="neo-btn neo-btn-primary">
                <i data-lucide="activity" class="w-4 h-4"></i> Live Scoreboard (${liveEvents.length})
              </a>
              <a href="events.html" class="neo-btn">
                <i data-lucide="trophy" class="w-4 h-4"></i> Browse Events
              </a>
              <a href="Updated  Rules and Regulation (1)-1.docx" download="RUNBHOOMI_2026_27_Brochure.docx" class="neo-btn">
                <i data-lucide="download" class="w-4 h-4 text-blue-600"></i> Download Brochure
              </a>
            </div>
          </div>
        </div>
      </section>

      <!-- Key Rules & Marking System -->
      <section class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div class="neo-glass p-5">
          <h3 class="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
            <i data-lucide="award" class="w-4 h-4 text-amber-500"></i> Marking System & Awards
          </h3>
          <ul class="space-y-2 text-sm text-slate-600">
            <li class="flex justify-between"><span>Team Event (Winner / Runner-up)</span><span class="font-mono font-bold text-slate-900">100 / 50 pts</span></li>
            <li class="flex justify-between"><span>Individual Event (Winner / Runner-up)</span><span class="font-mono font-bold text-slate-900">20 / 10 pts</span></li>
            <li class="flex justify-between"><span>Inauguration (&gt;50 players)</span><span class="font-mono font-bold text-slate-900">50 pts</span></li>
            <li class="flex justify-between"><span>Inauguration (31–50 / 21–30 / &lt;20)</span><span class="font-mono font-bold text-slate-900">30 / 20 / 10 pts</span></li>
          </ul>
        </div>
        <div class="neo-glass p-5">
          <h3 class="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
            <i data-lucide="alert-circle" class="w-4 h-4 text-red-500"></i> Conduct & Grace Period
          </h3>
          <ul class="space-y-2 text-sm text-slate-600 list-disc pl-4">
            <li>Student ID Card is mandatory for every participant.</li>
            <li><strong>10-min grace period:</strong> First 5 min (-2 pts), next 5 min (-5 pts), then walkover.</li>
            <li>One boy can play max <strong>1 Team Event</strong>; girls can play max <strong>3 Team Events</strong> (Tug of War excluded).</li>
            <li>Referees' & Umpires' decisions are final and binding.</li>
          </ul>
        </div>
      </section>

      <!-- Participating Schools / Department Logos -->
      <section class="mb-6">
        <div class="flex items-center justify-between mb-3 px-1">
          <h2 class="text-lg md:text-xl font-bold text-slate-900">Participating Schools &amp; Departments</h2>
          <a href="leaderboard.html" class="text-xs font-bold text-blue-600 hover:underline">View Standings →</a>
        </div>
        <div class="flex flex-wrap items-start justify-center lg:justify-between gap-6 py-2">
          ${state.schools.map(s => {
      const ringColor = s.code === 'SOHL' ? '#cbd5e1' : s.hex;
      return `
              <div class="flex flex-col items-center text-center w-36 sm:w-40">
                <div class="school-circle" style="border: 3px solid ${ringColor}; box-shadow: 0 0 0 4px ${ringColor}22, var(--shadow-neo-sm);">
                  <img src="${s.logo || 'logo/image.png'}" alt="${s.name}" class="max-h-full max-w-full w-auto object-contain" loading="lazy" />
                </div>
                <div class="text-xs font-bold text-slate-800 mt-2.5 leading-snug" title="${s.name}">${s.shortName}</div>
              </div>
            `;
    }).join('')}
        </div>
      </section>

      <!-- University Leadership -->
      <section class="mb-6">
        <div class="mb-3 px-1">
          <h2 class="text-lg md:text-xl font-bold text-slate-900">University Leadership</h2>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${(window.RUNBHOOMI_LEADERSHIP || []).map(d => `
            <div class="neo-glass p-4 flex items-center gap-4">
              <div class="profile-avatar">
                <img src="${d.photo}" alt="${d.name}" loading="lazy" onerror="this.outerHTML='<span class=\\'font-display font-extrabold text-lg text-slate-500\\'>${d.name.split(' ').slice(-2).map(w => w[0]).join('')}</span>'" />
              </div>
              <div class="min-w-0">
                <div class="text-sm font-bold text-slate-900">${d.name}</div>
                <div class="text-xs font-semibold text-blue-700 mt-0.5">${d.role}</div>
              </div>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- Committee Members -->
      <section class="mb-6">
        <div class="mb-3 px-1">
          <h2 class="text-lg md:text-xl font-bold text-slate-900">Organizing Committee</h2>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          ${(() => {
        const comm = window.RUNBHOOMI_COMMITTEE || {};
        return `
              <div class="neo-glass-elevated p-4 flex items-center gap-4">
                <div class="profile-avatar">
                  <img src="${comm.chairpersonPhoto}" alt="${comm.chairperson || 'Chairperson'}" loading="lazy" onerror="this.outerHTML='<span class=\\'font-display font-extrabold text-lg text-slate-500\\'>RS</span>'" />
                </div>
                <div>
                  <div class="text-[11px] font-bold uppercase tracking-wider text-blue-700">Chairperson</div>
                  <div class="text-base font-extrabold text-slate-900 mt-0.5">${comm.chairperson || ''}</div>
                </div>
              </div>
              <div class="neo-glass-elevated p-4 flex items-center gap-4">
                <div class="profile-avatar">
                  <img src="${comm.memberSecretaryPhoto}" alt="${comm.memberSecretary || 'Member Secretary'}" loading="lazy" onerror="this.outerHTML='<span class=\\'font-display font-extrabold text-lg text-slate-500\\'>SS</span>'" />
                </div>
                <div>
                  <div class="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Member Secretary</div>
                  <div class="text-base font-extrabold text-slate-900 mt-0.5">${comm.memberSecretary || ''}</div>
                </div>
              </div>
            `;
      })()}
        </div>
        <div class="neo-glass p-4">
          <div class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">Members</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            ${((window.RUNBHOOMI_COMMITTEE && window.RUNBHOOMI_COMMITTEE.members) || []).map(m => {
        const name = typeof m === 'string' ? m : m.name;
        const photo = typeof m === 'string' ? '' : m.photo;
        const initials = name.split(' ').slice(-2).map(w => w[0]).join('');
        return `
                <div class="neo-well p-3 flex items-center gap-3">
                  <div class="profile-avatar" style="width: 56px; height: 56px;">
                    ${photo ? `<img src="${photo}" alt="${name}" loading="lazy" onerror="this.outerHTML='<span class=\\'font-display font-extrabold text-sm text-slate-500\\'>${initials}</span>'" />` : `<span class="font-display font-extrabold text-sm text-slate-500">${initials}</span>`}
                  </div>
                  <div class="text-xs font-bold text-slate-800 leading-snug">${name}</div>
                </div>
              `;
      }).join('')}
          </div>
        </div>
      </section>

      <!-- Glimpses of RUNBHOOMI (Horizontal Swipeable Carousel) -->
      <section class="mb-6">
        <div class="flex items-center justify-between mb-3 px-1">
          <h2 class="text-lg md:text-xl font-bold text-slate-900">Glimpses of RUNBHOOMI</h2>
          <div class="hidden sm:flex items-center gap-2">
            <button type="button" onclick="scrollGallery(-1)" aria-label="Previous photo" class="neo-btn px-2.5 py-1.5 min-h-0">
              <i data-lucide="chevron-left" class="w-4 h-4"></i>
            </button>
            <button type="button" onclick="scrollGallery(1)" aria-label="Next photo" class="neo-btn px-2.5 py-1.5 min-h-0">
              <i data-lucide="chevron-right" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
        <div id="glimpses-track" class="gallery-track">
          ${(window.RUNBHOOMI_GALLERY || []).map(img => `
            <div class="gallery-slide">
              <img src="${img.src}" alt="${img.alt}" loading="lazy" />
            </div>
          `).join('')}
        </div>
      </section>
    `;
  }

  function renderScoreCard(ev) {
    const sA = getSchool(ev.liveMatch.teamA.school);
    const sB = getSchool(ev.liveMatch.teamB.school);
    return `
      <div class="neo-glass p-4 md:p-5 flex flex-col justify-between gap-3">
        <div class="flex items-center justify-between gap-2">
          <div>
            <div class="text-xs font-bold uppercase tracking-wider text-slate-400">${ev.name}</div>
            <div class="text-xs font-medium text-slate-600 mt-0.5">${ev.liveMatch.matchTitle}</div>
          </div>
          <span class="text-[11px] font-bold px-2.5 py-1 rounded-full ${ev.status === 'LIVE' ? 'bg-red-100 text-red-700' : ev.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}">
            ${ev.status}
          </span>
        </div>

        <div class="neo-well p-3.5 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-2.5 h-2.5 rounded-full shrink-0 ${sA.dotClass}"></span>
              <span class="font-bold text-sm text-slate-800 truncate">${ev.liveMatch.teamA.name}</span>
              <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${sA.badgeClass}">${sA.code}</span>
            </div>
            <div class="text-right shrink-0">
              <span class="font-mono text-lg font-bold text-slate-900">${ev.liveMatch.teamA.score}</span>
              <span class="text-[11px] text-slate-500 ml-1">${ev.liveMatch.teamA.detail}</span>
            </div>
          </div>
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-2.5 h-2.5 rounded-full shrink-0 ${sB.dotClass}"></span>
              <span class="font-bold text-sm text-slate-800 truncate">${ev.liveMatch.teamB.name}</span>
              <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${sB.badgeClass}">${sB.code}</span>
            </div>
            <div class="text-right shrink-0">
              <span class="font-mono text-lg font-bold text-slate-900">${ev.liveMatch.teamB.score}</span>
              <span class="text-[11px] text-slate-500 ml-1">${ev.liveMatch.teamB.detail}</span>
            </div>
          </div>
        </div>

        <div class="flex items-center justify-between gap-2 pt-1">
          <span class="text-xs text-slate-500 truncate">${ev.liveMatch.note}</span>
          <button onclick="navigateTo('event-detail', '${ev.id}')" class="text-xs font-bold text-blue-600 hover:underline shrink-0">
            Playoff & Rules →
          </button>
        </div>
      </div>
    `;
  }

  function renderEvents() {
    const filtered = filterEvents(searchQuery, eventFilter);
    const pills = [
      { id: 'ALL', label: 'All Events' },
      { id: 'LIVE', label: 'Live Now' },
      { id: 'TEAM', label: 'Team Sports' },
      { id: 'INDIVIDUAL', label: 'Individual' }
    ];

    return `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 class="text-2xl font-extrabold text-slate-900">Sports Events</h1>
          <p class="text-xs md:text-sm text-slate-500">Rules, coordinators, live scoreboards & playoff brackets</p>
        </div>
        <div class="flex flex-wrap gap-2">
          ${pills.map(p => `
            <button onclick="setEventFilter('${p.id}')"
              class="px-3.5 py-2 rounded-xl text-xs font-bold transition ${eventFilter === p.id ? 'bg-slate-900 text-white shadow-md' : 'bg-white/75 text-slate-600 hover:bg-white'}">
              ${p.label}
            </button>
          `).join('')}
        </div>
      </div>

      ${filtered.length === 0 ? `
        <div class="neo-glass p-8 text-center text-slate-500">No events match your search/filter.</div>
      ` : `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${filtered.map(ev => `
            <div class="neo-glass p-5 flex flex-col justify-between gap-4">
              <div>
                <div class="flex items-start justify-between gap-2">
                  <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-200/70 text-slate-700">${ev.type} • ${ev.category}</span>
                  ${ev.status === 'LIVE' || ev.status === 'COMPLETED' ? `<span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${ev.status === 'LIVE' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}">${ev.status}</span>` : ''}
                </div>
                <h3 class="text-lg font-extrabold text-slate-900 mt-2.5">${ev.name}</h3>
                <p class="text-xs font-semibold text-blue-600 mt-0.5">${ev.format}</p>
                <p class="text-xs text-slate-600 mt-2 leading-relaxed">${ev.about}</p>

                <div class="neo-well p-3 mt-3 space-y-1.5 text-xs">
                  <div class="font-bold text-slate-700 flex items-center gap-1.5">
                    <i data-lucide="users" class="w-3.5 h-3.5 text-slate-500"></i> Faculty Coordinators
                  </div>
                  <div class="text-slate-600">University Sports Council Member: ${ev.coordinators.male}${ev.coordinators.maleContact ? ` • <span class="font-mono text-slate-500">${ev.coordinators.maleContact}</span>` : ''}</div>
                  <div class="text-slate-600">University Coordinator: ${ev.coordinators.female}${ev.coordinators.femaleContact ? ` • <span class="font-mono text-slate-500">${ev.coordinators.femaleContact}</span>` : ''}</div>
                  <div class="text-slate-500 pt-0.5"><i data-lucide="map-pin" class="w-3 h-3 inline mr-1"></i>${ev.venue}</div>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-2 pt-1">
                <button onclick="navigateTo('scoreboard')" class="neo-btn text-xs">
                  <i data-lucide="activity" class="w-3.5 h-3.5 text-red-500"></i> Scoreboard
                </button>
                <button onclick="navigateTo('event-detail', '${ev.id}')" class="neo-btn neo-btn-primary text-xs">
                  <i data-lucide="git-branch" class="w-3.5 h-3.5"></i> Playoffs & Rules
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    `;
  }

  function renderBracketMatch(m) {
    const s1 = getSchool(m.s1);
    const s2 = getSchool(m.s2);
    return `
      <div class="neo-glass p-3 space-y-2">
        <div class="text-[10px] font-mono font-bold text-slate-400 uppercase">${m.id}</div>
        <div class="flex items-center justify-between gap-2 p-2 rounded-lg ${m.winner === 't1' ? 'bg-emerald-50/90 border border-emerald-200' : 'bg-white/60'}">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2 h-2 rounded-full shrink-0 ${s1.dotClass}"></span>
            <span class="text-xs font-bold text-slate-800 truncate">${m.t1}</span>
          </div>
          <span class="font-mono text-xs font-bold text-slate-900">${m.sc1}</span>
        </div>
        <div class="flex items-center justify-between gap-2 p-2 rounded-lg ${m.winner === 't2' ? 'bg-emerald-50/90 border border-emerald-200' : 'bg-white/60'}">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2 h-2 rounded-full shrink-0 ${s2.dotClass}"></span>
            <span class="text-xs font-bold text-slate-800 truncate">${m.t2}</span>
          </div>
          <span class="font-mono text-xs font-bold text-slate-900">${m.sc2}</span>
        </div>
      </div>
    `;
  }

  function renderEventDetail() {
    const ev = state.events.find(e => e.id === selectedEventId) || state.events[0];
    return `
      <div class="mb-4 flex items-center justify-between gap-2">
        <button onclick="navigateTo('events')" class="neo-btn text-xs">
          <i data-lucide="arrow-left" class="w-4 h-4"></i> All Events
        </button>
        <button onclick="navigateTo('scoreboard')" class="neo-btn text-xs">
          <i data-lucide="activity" class="w-4 h-4 text-red-500"></i> Live Scoreboard
        </button>
      </div>

      <div class="neo-glass-elevated p-5 md:p-6 mb-5 relative overflow-hidden">
        <div class="school-spectrum-bar absolute top-0 left-0 right-0"></div>
        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <h1 class="text-2xl md:text-3xl font-extrabold text-slate-900">${ev.name}</h1>
          <span class="text-xs font-bold px-3 py-1 rounded-full ${ev.status === 'LIVE' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-700'}">${ev.status}</span>
        </div>
        <p class="text-sm font-semibold text-blue-600 mt-1">${ev.format} • ${ev.venue}</p>
        <p class="text-sm text-slate-600 mt-2">${ev.about}</p>
      </div>

      <!-- Playoff Bracket -->
      ${(() => {
        const indParentMap = {
          'discuss-throw-boys': 'athletics',
          'discuss-throw-girls': 'athletics',
          'athletics-boys': 'athletics',
          'athletics-girls': 'athletics',
          'power-lifting-boys': 'powerlifting',
          'power-lifting-girls': 'powerlifting',
          'taekwondo-boys': 'taekwondo',
          'taekwondo-girls': 'taekwondo',
          'chess-boys': 'chess',
          'chess-girls': 'chess',
          'tug-of-war-boys': 'tug-of-war',
          'tug-of-war-girls': 'tug-of-war',
          'tennis-boys': 'table-tennis',
          'tennis-girls': 'table-tennis'
        };
        const indLabelMap = {
          'discuss-throw-boys': 'Discuss Throw Boys',
          'discuss-throw-girls': 'Discuss Throw Girls',
          'athletics-boys': 'Athletics Boys',
          'athletics-girls': 'Athletics Girls',
          'power-lifting-boys': 'Power Lifting Boys',
          'power-lifting-girls': 'Power Lifting Girls',
          'taekwondo-boys': 'Taekwondo Boys',
          'taekwondo-girls': 'Taekwondo Girls',
          'chess-boys': 'Chess Boys',
          'chess-girls': 'Chess Girls',
          'tug-of-war-boys': 'Tug of War Boys',
          'tug-of-war-girls': 'Tug of War Girls',
          'tennis-boys': 'Table Tennis Boys',
          'tennis-girls': 'Table Tennis Girls'
        };
        const indResults = (state.individualResults || []).filter(r => r.eventId === ev.id || indParentMap[r.eventId] === ev.id);
        if (!indResults.length) return '';
        const grouped = {};
        indResults.forEach(r => {
          const evLabel = indLabelMap[r.eventId] || '';
          const category = escapeHtml(r.category);
          const key = evLabel && category ? `${evLabel} — ${category}` : (evLabel || category || 'Final Standings');
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push(r);
        });
        const posBadge = p => p === 1
          ? '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">1st</span>'
          : p === 2
            ? '<span class="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-bold text-[11px]">2nd</span>'
            : '<span class="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 font-bold text-[11px]">3rd</span>';
        return `
          <section class="neo-glass p-5 mb-5">
            <h2 class="text-lg font-bold text-slate-900 mb-3 flex items-center gap-2">
              <i data-lucide="medal" class="w-5 h-5 text-amber-500"></i> Individual Event Results
            </h2>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              ${Object.entries(grouped).map(([cat, list]) => `
                <div class="neo-well p-4 space-y-2">
                  <div class="text-xs font-bold uppercase tracking-wider text-slate-500">${cat}</div>
                  ${list.sort((a, b) => a.position - b.position).map(r => {
          const sc = getSchool(r.school);
          return `
                      <div class="bg-white/80 rounded-xl p-3 flex items-center justify-between gap-2 text-sm">
                        <div class="flex items-center gap-2.5 min-w-0">
                          ${posBadge(r.position)}
                          <div class="min-w-0">
                            <div class="font-bold text-slate-900 ${r.partnerName ? '' : 'truncate'}">${r.name}${r.partnerName ? ` &amp; ${escapeHtml(r.partnerName)}` : ''}</div>
                            <div class="text-xs text-slate-500">${sc.shortName} (${sc.code})${r.performance ? ` • ${r.performance}` : ''}</div>
                          </div>
                        </div>
                      </div>
                    `;
        }).join('')}
                </div>
              `).join('')}
            </div>
          </section>
        `;
      })()}
      <section class="neo-glass p-5 mb-5">
        <h2 class="text-lg font-bold text-slate-900 mb-3 flex items-center gap-2">
          <i data-lucide="git-branch" class="w-5 h-5 text-blue-600"></i> Playoff & Knockout Bracket
        </h2>
        <div class="bracket-scroll">
          <div class="bracket-grid">
            <div class="space-y-3">
              <div class="text-xs font-bold uppercase tracking-wider text-slate-400 px-1">Quarter-Finals / Heats</div>
              ${ev.bracket.qf.length ? ev.bracket.qf.map(renderBracketMatch).join('') : '<div class="text-xs text-slate-400 p-3">No fixtures published yet</div>'}
            </div>
            <div class="space-y-3">
              <div class="text-xs font-bold uppercase tracking-wider text-slate-400 px-1">Semi-Finals</div>
              ${ev.bracket.sf.length ? ev.bracket.sf.map(renderBracketMatch).join('') : '<div class="text-xs text-slate-400 p-3">Awaiting Quarter-Finals</div>'}
            </div>
            <div class="space-y-3">
              <div class="text-xs font-bold uppercase tracking-wider text-amber-600 px-1">Championship Final</div>
              ${ev.bracket.final.length ? ev.bracket.final.map(renderBracketMatch).join('') : '<div class="text-xs text-slate-400 p-3">Awaiting Semi-Finals</div>'}
            </div>
          </div>
        </div>
      </section>

      <!-- Rules & Coordinators -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="neo-glass p-5">
          <h3 class="text-base font-bold text-slate-900 mb-3">Official Rules & Guidelines</h3>
          <ul class="space-y-2 text-sm text-slate-600 list-disc pl-4">
            ${ev.rules.map(r => `<li>${r}</li>`).join('')}
          </ul>
        </div>
        <div class="neo-glass p-5">
          <h3 class="text-base font-bold text-slate-900 mb-3">Faculty Coordinators</h3>
          <div class="space-y-3 text-sm">
            <div class="neo-well p-3">
              <div class="text-xs font-bold text-slate-400 uppercase">University Sports Council Member</div>
              <div class="font-semibold text-slate-800 mt-0.5">${ev.coordinators.male}</div>
              ${ev.coordinators.maleContact ? `<div class="text-xs font-mono text-slate-500 mt-0.5">${ev.coordinators.maleContact}</div>` : ''}
            </div>
            <div class="neo-well p-3">
              <div class="text-xs font-bold text-slate-400 uppercase">University Coordinator</div>
              <div class="font-semibold text-slate-800 mt-0.5">${ev.coordinators.female}</div>
              ${ev.coordinators.femaleContact ? `<div class="text-xs font-mono text-slate-500 mt-0.5">${ev.coordinators.femaleContact}</div>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderScoreboard() {
    const statusRank = { LIVE: 0, SCHEDULED: 1, UPCOMING: 1, COMPLETED: 2 };
    const stageMap = [
      { key: 'qf', label: 'Quarter-Final' },
      { key: 'sf', label: 'Semi-Final' },
      { key: 'final', label: 'Final' }
    ];
    const playoffMatches = [];
    state.events.forEach(ev => {
      stageMap.forEach(st => {
        (ev.bracket[st.key] || []).forEach(m => {
          const t1 = m && (m.t1 || m.team1);
          const t2 = m && (m.t2 || m.team2);
          if (t1 && t2) {
            playoffMatches.push({
              ev,
              stage: st.label,
              m,
              t1,
              s1: m.s1 || m.school1 || 'SOHL',
              sc1: m.sc1 || m.score1 || '0',
              t2,
              s2: m.s2 || m.school2 || 'SOHL',
              sc2: m.sc2 || m.score2 || '0',
              status: m.status || 'SCHEDULED',
              note: m.note || ''
            });
          }
        });
      });
    });

    const filtered = playoffMatches
      .map(item => ({
        item,
        score: fuzzyScore(searchQuery, `${item.ev.name} ${item.stage} ${item.t1} ${item.s1} ${item.t2} ${item.s2}`)
      }))
      .filter(x => x.score > 0)
      .sort((a, b) => {
        const rA = statusRank[a.item.status] ?? 1;
        const rB = statusRank[b.item.status] ?? 1;
        if (rA !== rB) return rA - rB;
        return b.score - a.score;
      })
      .map(x => x.item);

    return `
      <div class="mb-5">
        <h1 class="text-2xl font-extrabold text-slate-900">Live Scoreboard</h1>
        <p class="text-xs md:text-sm text-slate-500">Scheduled, live &amp; completed playoff matches</p>
      </div>
      ${filtered.length === 0 ? `
        <div class="neo-glass p-8 text-center text-sm text-slate-500">
          No scheduled playoff matches found.
        </div>
      ` : `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${filtered.map(item => {
      const sA = getSchool(item.s1);
      const sB = getSchool(item.s2);
      return `
              <div class="neo-glass p-4 md:p-5 flex flex-col justify-between gap-3">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <div class="text-xs font-bold uppercase tracking-wider text-slate-400">${item.ev.name}</div>
                    <div class="text-xs font-medium text-slate-600 mt-0.5">${item.stage} • ${item.m.id || ''}</div>
                  </div>
                  <span class="text-[11px] font-bold px-2.5 py-1 rounded-full ${item.status === 'LIVE' ? 'bg-red-100 text-red-700' : item.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}">
                    ${item.status}
                  </span>
                </div>
                <div class="neo-well p-3.5 space-y-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="w-2.5 h-2.5 rounded-full shrink-0 ${sA.dotClass}"></span>
                      <span class="font-bold text-sm text-slate-800 truncate">${item.t1}</span>
                      <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${sA.badgeClass}">${sA.code}</span>
                    </div>
                    <span class="font-mono text-lg font-bold text-slate-900">${item.sc1}</span>
                  </div>
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="w-2.5 h-2.5 rounded-full shrink-0 ${sB.dotClass}"></span>
                      <span class="font-bold text-sm text-slate-800 truncate">${item.t2}</span>
                      <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${sB.badgeClass}">${sB.code}</span>
                    </div>
                    <span class="font-mono text-lg font-bold text-slate-900">${item.sc2}</span>
                  </div>
                </div>
                <div class="flex items-center justify-between gap-2 pt-1">
                  <span class="text-xs text-slate-500 truncate">${item.note}</span>
                  <a href="event.html?id=${item.ev.id}" class="text-xs font-bold text-blue-600 hover:underline shrink-0">Playoff &amp; Rules →</a>
                </div>
              </div>
            `;
    }).join('')}
        </div>
      `}

      ${(() => {
        const indSportMap = {
          'discuss-throw-boys': { sport: 'Discuss Throw', gender: 'BOYS' },
          'discuss-throw-girls': { sport: 'Discuss Throw', gender: 'GIRLS' },
          'athletics-boys': { sport: 'Athletics', gender: 'BOYS' },
          'athletics-girls': { sport: 'Athletics', gender: 'GIRLS' },
          'power-lifting-boys': { sport: 'Power Lifting', gender: 'BOYS' },
          'power-lifting-girls': { sport: 'Power Lifting', gender: 'GIRLS' },
          'taekwondo-boys': { sport: 'Taekwondo', gender: 'BOYS' },
          'taekwondo-girls': { sport: 'Taekwondo', gender: 'GIRLS' },
          'chess-boys': { sport: 'Chess', gender: 'BOYS' },
          'chess-girls': { sport: 'Chess', gender: 'GIRLS' },
          'tug-of-war-boys': { sport: 'Tug of War', gender: 'BOYS' },
          'tug-of-war-girls': { sport: 'Tug of War', gender: 'GIRLS' },
          'tennis-boys': { sport: 'Table Tennis', gender: 'BOYS' },
          'tennis-girls': { sport: 'Table Tennis', gender: 'GIRLS' }
        };
        const indResults = (state.individualResults || []).filter(r => r && r.name);
        if (!indResults.length) return '';
        const grouped = {};
        indResults.forEach(r => {
          const meta = indSportMap[r.eventId] || {
            sport: state.events.find(e => e.id === r.eventId)?.name || r.eventId,
            gender: (r.eventId || '').includes('girl') ? 'GIRLS' : 'BOYS'
          };
          const cardTitle = r.category ? `${meta.sport} — ${escapeHtml(r.category)}` : meta.sport;
          if (!grouped[cardTitle]) grouped[cardTitle] = { BOYS: [], GIRLS: [] };
          grouped[cardTitle][meta.gender].push(r);
        });
        const filteredGroups = Object.entries(grouped).filter(([key, sections]) => {
          if (!searchQuery) return true;
          const all = [...sections.BOYS, ...sections.GIRLS];
          const hay = `${key} ${all.map(r => `${r.name} ${r.partnerName || ''} ${r.school} ${r.category || ''}`).join(' ')}`;
          return fuzzyScore(searchQuery, hay) > 0;
        });
        if (!filteredGroups.length) return '';
        const podiumLabel = p => p === 1 ? '🥇 1st' : p === 2 ? '🥈 2nd' : '🥉 3rd';
        const renderGenderBlock = (label, list) => {
          if (!list.length) return '';
          return `
            <div class="space-y-2">
              <div class="text-[11px] font-extrabold uppercase tracking-wider ${label === 'BOYS' ? 'text-blue-700' : 'text-pink-700'}">${label}</div>
              ${list.sort((a, b) => a.position - b.position).map(r => {
                const sc = getSchool(r.school);
                return `
                  <div class="neo-well p-3 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div class="text-[11px] font-bold text-slate-600">${podiumLabel(r.position)} Position</div>
                      <div class="text-sm font-bold text-slate-900 ${r.partnerName ? '' : 'truncate'}">${r.name}${r.partnerName ? ` &amp; ${escapeHtml(r.partnerName)}` : ''}</div>
                      <div class="text-xs text-slate-500">${sc.shortName} <span class="font-mono">(${sc.code})</span></div>
                    </div>
                    ${r.performance ? `<span class="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-white text-slate-800 shrink-0">${r.performance}</span>` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          `;
        };
        return `
          <div class="mt-8 mb-4">
            <h2 class="text-xl font-extrabold text-slate-900">Individual Event Results</h2>
            <p class="text-xs md:text-sm text-slate-500">Declared podium standings (Boys &amp; Girls)</p>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            ${filteredGroups.map(([title, sections]) => `
              <div class="neo-glass-elevated p-4 md:p-5 space-y-3 border-t-4 border-t-amber-400">
                <div class="flex items-center justify-between gap-2">
                  <h3 class="text-sm font-extrabold text-slate-900 uppercase tracking-wide">${title}</h3>
                  <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Result</span>
                </div>
                ${renderGenderBlock('BOYS', sections.BOYS)}
                ${renderGenderBlock('GIRLS', sections.GIRLS)}
              </div>
            `).join('')}
          </div>
        `;
      })()}
    `;
  }

  function renderLeaderboard() {
    const sorted = [...state.schools].sort((a, b) => (b.points + b.inaugurationMarks) - (a.points + a.inaugurationMarks));
    const maxPts = Math.max(...sorted.map(s => s.points + s.inaugurationMarks), 1);

    return `
      <div class="mb-5">
        <h1 class="text-2xl font-extrabold text-slate-900">School Championship Leaderboard</h1>
        <p class="text-xs md:text-sm text-slate-500">Combined Inauguration Marks + Event Points (Team: 100/50 • Individual: 20/10)</p>
      </div>

      <div class="space-y-3">
        ${sorted.map((s, idx) => {
      const total = s.points + s.inaugurationMarks;
      const pct = Math.round((total / maxPts) * 100);
      return `
            <div class="neo-glass p-4 md:p-5">
              <div class="flex items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-9 h-9 rounded-xl flex items-center justify-center font-mono font-extrabold text-sm ${idx === 0 ? 'bg-amber-100 text-amber-700' : 'bg-slate-200/70 text-slate-700'}">
                    #${idx + 1}
                  </div>
                  <div class="min-w-0">
                    <div class="flex items-center gap-2">
                      <span class="font-bold text-base text-slate-900 truncate">${s.name}</span>
                      <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${s.badgeClass}">${s.code}</span>
                    </div>
                    <div class="text-xs text-slate-500 mt-0.5">
                      Event Pts: <strong class="font-mono">${s.points}</strong> • Inauguration: <strong class="font-mono">${s.inaugurationMarks}</strong>
                    </div>
                  </div>
                </div>
                <div class="text-right shrink-0">
                  <div class="font-mono text-2xl font-extrabold text-slate-900">${total}</div>
                  <div class="text-[10px] uppercase font-bold text-slate-400">Points</div>
                </div>
              </div>
              <div class="w-full h-2.5 bg-slate-200/70 rounded-full mt-3 overflow-hidden">
                <div class="h-full rounded-full transition-all duration-500" style="width: ${pct}%; background: ${s.hex};"></div>
              </div>
            </div>
          `;
    }).join('')}
      </div>
    `;
  }

  // ========================================================================
  // PLAYOFFS PAGE
  // ========================================================================
  function renderPlayoffs() {
    return `
      <div class="mb-5">
        <h1 class="text-2xl font-extrabold text-slate-900">Playoff Brackets</h1>
        <p class="text-xs md:text-sm text-slate-500">Knockout stages, quarter-finals, semi-finals &amp; finals across all events</p>
      </div>

      <div class="space-y-6">
        ${state.events.map(ev => `
          <div class="neo-glass p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-200/70 text-slate-700">${ev.type} • ${ev.category}</span>
                <h2 class="text-lg font-extrabold text-slate-900 mt-1.5">${ev.name}</h2>
              </div>
              <a href="event.html?id=${ev.id}" class="neo-btn text-xs">
                <i data-lucide="info" class="w-3.5 h-3.5"></i> Rules &amp; Details
              </a>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <div class="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">Quarter-Finals</div>
                <div class="space-y-2">
                  ${ev.bracket.qf.length ? ev.bracket.qf.map(renderBracketMatch).join('') : '<div class="text-xs text-slate-400 p-3 neo-well">No fixtures published yet</div>'}
                </div>
              </div>
              <div>
                <div class="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">Semi-Finals</div>
                <div class="space-y-2">
                  ${ev.bracket.sf.length ? ev.bracket.sf.map(renderBracketMatch).join('') : '<div class="text-xs text-slate-400 p-3 neo-well">Awaiting Quarter-Finals</div>'}
                </div>
              </div>
              <div>
                <div class="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">Final</div>
                <div class="space-y-2">
                  ${ev.bracket.final.length ? ev.bracket.final.map(renderBracketMatch).join('') : '<div class="text-xs text-slate-400 p-3 neo-well">Awaiting Semi-Finals</div>'}
                </div>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  // ========================================================================
  // COMMUNITY PAGE (View-Only for Public)
  // ========================================================================
  let instagramPosts = [];
  let instagramFetched = false;

  async function fetchInstagram() {
    if (instagramFetched) return;
    instagramFetched = true;
    try {
      const res = await fetch('/api/instagram');
      if (!res.ok) return;
      const data = await res.json();
      const posts = data.posts || data.data || (Array.isArray(data) ? data : []);
      if (posts.length > 0) {
        instagramPosts = posts;
        if (currentTab === 'community') render();
      }
    } catch (e) {
      // Silent fallback if not configured or offline
    }
  }

  function renderCommunity() {
    fetchInstagram();
    return `
      <div class="mb-5">
        <h1 class="text-2xl font-extrabold text-slate-900">Community Gallery</h1>
        <p class="text-xs md:text-sm text-slate-500">Official photos & highlights from RUNBHOOMI 2026-27 (View Only)</p>
      </div>

      ${state.community.length === 0 && instagramPosts.length === 0 ? `
        <div class="neo-glass p-10 text-center">
          <i data-lucide="image" class="w-10 h-10 text-slate-400 mx-auto mb-3"></i>
          <div class="text-base font-bold text-slate-700">No photos posted yet</div>
          <p class="text-xs text-slate-500 mt-1">Official event photos will appear here once uploaded by the Sports Council.</p>
        </div>
      ` : `
        ${state.community.length > 0 ? `
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            ${state.community.map(post => {
      const sc = getSchool(post.school || 'SOHL');
      return `
                <article class="neo-glass overflow-hidden flex flex-col">
                  <div class="aspect-video bg-slate-200/60 overflow-hidden">
                    <img src="${post.imageUrl}" alt="${post.caption}" class="w-full h-full object-cover" loading="lazy" />
                  </div>
                  <div class="p-4 flex-1 flex flex-col justify-between gap-2">
                    <p class="text-sm font-semibold text-slate-800">${post.caption}</p>
                    <div class="flex items-center justify-between text-xs text-slate-500 pt-1">
                      <span class="font-bold px-2 py-0.5 rounded-full ${sc.badgeClass}">${sc.code}</span>
                      <span>${post.createdAt || ''}</span>
                    </div>
                  </div>
                </article>
              `;
    }).join('')}
          </div>
        ` : ''}

        ${instagramPosts.length > 0 ? `
          <div class="mt-8">
            <h2 class="text-lg font-extrabold text-slate-900 mb-3 flex items-center gap-2">
              <i data-lucide="instagram" class="w-5 h-5 text-pink-600"></i> Instagram Highlights
            </h2>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              ${instagramPosts.map(post => `
                <article class="neo-glass overflow-hidden flex flex-col">
                  <div class="aspect-video bg-slate-200/60 overflow-hidden">
                    <img src="${post.media_url || post.imageUrl || ''}" alt="${post.caption || 'Instagram post'}" class="w-full h-full object-cover" loading="lazy" />
                  </div>
                  <div class="p-4 flex-1 flex flex-col justify-between gap-2">
                    <p class="text-sm font-semibold text-slate-800 line-clamp-3">${post.caption || ''}</p>
                    <div class="flex items-center justify-between text-xs text-slate-500 pt-1">
                      <span class="font-bold px-2 py-0.5 rounded-full bg-pink-100 text-pink-700">Instagram</span>
                      ${post.permalink ? `<a href="${post.permalink}" target="_blank" rel="noopener noreferrer" class="text-blue-600 hover:underline font-semibold">View Post</a>` : `<span>${post.timestamp || post.createdAt || ''}</span>`}
                    </div>
                  </div>
                </article>
              `).join('')}
            </div>
          </div>
        ` : ''}
      `}
    `;
  }

  // ========================================================================
  // HIDDEN /admin ROUTE + JWT AUTH + ADMIN CONSOLE
  // ========================================================================
  window.adminLogin = async function (e) {
    e.preventDefault();
    const apiUrl = document.getElementById('adm-api-url').value.trim();
    const email = document.getElementById('adm-login-email').value.trim();
    const password = document.getElementById('adm-login-password').value;

    if (apiUrl) localStorage.setItem(API_URL_KEY, apiUrl);

    try {
      const baseUrl = getApiBaseUrl();
      if (baseUrl) {
        const data = await apiFetch('/api/admin/login', {
          method: 'POST',
          body: JSON.stringify({ email, password })
        });
        if (data && data.token) {
          localStorage.setItem(JWT_KEY, data.token);
          showToast('Authenticated via JWT');
          render();
          return;
        }
      } else {
        showToast('Please enter your MongoDB API Base URL to authenticate.');
      }
    } catch (err) {
      showToast(err.message || 'Login failed');
    }
  };

  window.adminLogout = function () {
    localStorage.removeItem(JWT_KEY);
    showToast('Signed out');
    render();
  };

  window.adminCreateTeam = async function (e) {
    e.preventDefault();
    const school = document.getElementById('adm-new-team-school').value;
    const teamName = document.getElementById('adm-new-team-name').value.trim();
    const eventId = document.getElementById('adm-new-team-event').value;
    const captain = document.getElementById('adm-new-team-captain').value.trim();
    const contact = document.getElementById('adm-new-team-contact').value.trim();
    if (!teamName) return;

    const newTeam = { id: `team-${Date.now()}`, school, teamName, eventId, captain, contact, players: [] };
    try {
      await apiFetch('/api/teams', { method: 'POST', body: JSON.stringify(newTeam) });
      state.teams.push(newTeam);
      saveState();
      render();
      showToast(`Created team ${teamName}`);
    } catch (err) {
      showToast(err.message);
    }
  };

  window.adminAddPlayer = async function (e) {
    e.preventDefault();
    const teamId = document.getElementById('adm-team-select').value;
    const name = document.getElementById('adm-player-name').value.trim();
    const enrollment = document.getElementById('adm-player-enroll').value.trim();
    const dept = document.getElementById('adm-player-dept').value.trim();
    if (!teamId || !name || !enrollment) return;

    const player = { name, enrollment, dept: dept || 'General' };
    try {
      await apiFetch(`/api/teams/${teamId}/players`, { method: 'POST', body: JSON.stringify(player) });
      const team = state.teams.find(t => t.id === teamId);
      if (team) {
        team.players.push(player);
        saveState();
        render();
        showToast(`Added ${name} to ${team.teamName}`);
      }
    } catch (err) {
      showToast(err.message);
    }
  };

  window.adminUpdateScore = async function (e) {
    e.preventDefault();
    const eventId = document.getElementById('adm-score-event').value;
    const scoreA = document.getElementById('adm-score-a').value.trim();
    const scoreB = document.getElementById('adm-score-b').value.trim();
    const status = document.getElementById('adm-score-status').value;
    const note = document.getElementById('adm-score-note').value.trim();

    try {
      await apiFetch(`/api/events/${eventId}/score`, {
        method: 'PUT',
        body: JSON.stringify({ scoreA, scoreB, status, note })
      });
      const ev = state.events.find(x => x.id === eventId);
      if (ev) {
        if (scoreA) ev.liveMatch.teamA.score = scoreA;
        if (scoreB) ev.liveMatch.teamB.score = scoreB;
        ev.status = status;
        if (note) ev.liveMatch.note = note;
        saveState();
        render();
        showToast(`Scoreboard updated for ${ev.name}`);
      }
    } catch (err) {
      showToast(err.message);
    }
  };

  window.adminAddCommunityPost = async function (e) {
    e.preventDefault();
    const imageUrl = document.getElementById('adm-post-img').value.trim();
    const caption = document.getElementById('adm-post-caption').value.trim();
    const school = document.getElementById('adm-post-school').value;
    if (!imageUrl || !caption) return;

    const post = {
      id: `post-${Date.now()}`,
      imageUrl,
      caption,
      school,
      createdAt: new Date().toLocaleDateString()
    };
    try {
      await apiFetch('/api/community', { method: 'POST', body: JSON.stringify(post) });
      state.community.unshift(post);
      saveState();
      render();
      showToast('Community photo published');
    } catch (err) {
      showToast(err.message);
    }
  };

  window.adminEditCommunityPost = async function (postId) {
    const post = state.community.find(p => p.id === postId);
    if (!post) return;
    const newCaption = prompt('Edit caption:', post.caption);
    if (newCaption === null) return;
    try {
      await apiFetch(`/api/community/${postId}`, { method: 'PUT', body: JSON.stringify({ caption: newCaption }) });
      post.caption = newCaption;
      saveState();
      render();
      showToast('Post updated');
    } catch (err) {
      showToast(err.message);
    }
  };

  window.adminDeleteCommunityPost = async function (postId) {
    try {
      await apiFetch(`/api/community/${postId}`, { method: 'DELETE' });
      state.community = state.community.filter(p => p.id !== postId);
      saveState();
      render();
      showToast('Post deleted');
    } catch (err) {
      showToast(err.message);
    }
  };

  function renderAdminLogin() {
    return `
      <div class="max-w-md mx-auto mt-8 neo-glass-elevated p-6 md:p-8 relative overflow-hidden">
        <div class="school-spectrum-bar absolute top-0 left-0 right-0"></div>
        <div class="flex items-center gap-2.5 mb-4 pt-2">
          <div class="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
            <i data-lucide="lock" class="w-5 h-5"></i>
          </div>
          <div>
            <h1 class="text-xl font-extrabold text-slate-900">Admin JWT Sign In</h1>
            <p class="text-xs text-slate-500">Protected Sports Council Console (/admin)</p>
          </div>
        </div>
        <form onsubmit="adminLogin(event)" class="space-y-3">
          <div>
            <label class="text-xs font-bold text-slate-600">MongoDB API Base URL</label>
            <input id="adm-api-url" type="url" value="${getApiBaseUrl()}" placeholder="https://your-api.onrender.com" required class="w-full neo-well px-3 py-2.5 text-sm mt-1 outline-none" />
          </div>
          <div>
            <label class="text-xs font-bold text-slate-600">Admin Email / Username</label>
            <input id="adm-login-email" type="text" required class="w-full neo-well px-3 py-2.5 text-sm mt-1 outline-none" />
          </div>
          <div>
            <label class="text-xs font-bold text-slate-600">Password</label>
            <input id="adm-login-password" type="password" required class="w-full neo-well px-3 py-2.5 text-sm mt-1 outline-none" />
          </div>
          <button type="submit" class="neo-btn neo-btn-primary w-full mt-2">Sign In with JWT</button>
        </form>
      </div>
    `;
  }

  function renderAdmin() {
    if (!isAdminAuthenticated()) {
      return renderAdminLogin();
    }

    return `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 class="text-2xl font-extrabold text-slate-900">Admin Console</h1>
          <p class="text-xs md:text-sm text-slate-500">Authenticated via JWT • Manage Teams, Qualified Players, Live Scores & Community</p>
        </div>
        <button onclick="adminLogout()" class="neo-btn text-xs text-red-600">
          <i data-lucide="log-out" class="w-3.5 h-3.5"></i> Sign Out
        </button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <!-- Create Team -->
        <form onsubmit="adminCreateTeam(event)" class="neo-glass p-5 space-y-3">
          <h3 class="text-base font-bold text-slate-900">Register Team</h3>
          <div class="grid grid-cols-2 gap-2">
            <select id="adm-new-team-school" class="neo-well px-3 py-2.5 text-sm outline-none">
              ${state.schools.map(s => `<option value="${s.code}">${s.code} (${s.colorName})</option>`).join('')}
            </select>
            <select id="adm-new-team-event" class="neo-well px-3 py-2.5 text-sm outline-none">
              ${state.events.map(ev => `<option value="${ev.id}">${ev.name}</option>`).join('')}
            </select>
          </div>
          <input id="adm-new-team-name" type="text" placeholder="Team Name" required class="w-full neo-well px-3 py-2.5 text-sm outline-none" />
          <div class="grid grid-cols-2 gap-2">
            <input id="adm-new-team-captain" type="text" placeholder="Captain Name" class="neo-well px-3 py-2.5 text-sm outline-none" />
            <input id="adm-new-team-contact" type="text" placeholder="Contact No." class="neo-well px-3 py-2.5 text-sm outline-none" />
          </div>
          <button type="submit" class="neo-btn neo-btn-primary w-full">Create Team</button>
        </form>

        <!-- Add Qualified Student -->
        <form onsubmit="adminAddPlayer(event)" class="neo-glass p-5 space-y-3">
          <h3 class="text-base font-bold text-slate-900">Enter Qualified Student</h3>
          <select id="adm-team-select" class="w-full neo-well px-3 py-2.5 text-sm outline-none">
            ${state.teams.length ? state.teams.map(t => `<option value="${t.id}">${t.teamName} (${t.school})</option>`).join('') : '<option value="">Register a team first</option>'}
          </select>
          <input id="adm-player-name" type="text" placeholder="Student Full Name" required class="w-full neo-well px-3 py-2.5 text-sm outline-none" />
          <div class="grid grid-cols-2 gap-2">
            <input id="adm-player-enroll" type="text" placeholder="Enrollment No." required class="neo-well px-3 py-2.5 text-sm outline-none" />
            <input id="adm-player-dept" type="text" placeholder="Department" class="neo-well px-3 py-2.5 text-sm outline-none" />
          </div>
          <button type="submit" class="neo-btn neo-btn-primary w-full">Add Qualified Player</button>
        </form>

        <!-- Update Live Scoreboard -->
        <form onsubmit="adminUpdateScore(event)" class="neo-glass p-5 space-y-3">
          <h3 class="text-base font-bold text-slate-900">Update Live Scoreboard</h3>
          <select id="adm-score-event" class="w-full neo-well px-3 py-2.5 text-sm outline-none">
            ${state.events.map(ev => `<option value="${ev.id}">${ev.name}</option>`).join('')}
          </select>
          <div class="grid grid-cols-2 gap-2">
            <input id="adm-score-a" type="text" placeholder="Team A Score" class="neo-well px-3 py-2.5 text-sm outline-none" />
            <input id="adm-score-b" type="text" placeholder="Team B Score" class="neo-well px-3 py-2.5 text-sm outline-none" />
          </div>
          <select id="adm-score-status" class="w-full neo-well px-3 py-2.5 text-sm outline-none">
            <option value="LIVE">LIVE</option>
            <option value="UPCOMING">UPCOMING</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
          <input id="adm-score-note" type="text" placeholder="Match status note" class="w-full neo-well px-3 py-2.5 text-sm outline-none" />
          <button type="submit" class="neo-btn neo-btn-primary w-full">Publish Score</button>
        </form>

        <!-- Community Photo Upload -->
        <form onsubmit="adminAddCommunityPost(event)" class="neo-glass p-5 space-y-3">
          <h3 class="text-base font-bold text-slate-900">Upload Community Photo</h3>
          <input id="adm-post-img" type="url" placeholder="Photo URL (https://...)" required class="w-full neo-well px-3 py-2.5 text-sm outline-none" />
          <input id="adm-post-caption" type="text" placeholder="Photo caption" required class="w-full neo-well px-3 py-2.5 text-sm outline-none" />
          <select id="adm-post-school" class="w-full neo-well px-3 py-2.5 text-sm outline-none">
            ${state.schools.map(s => `<option value="${s.code}">${s.code} — ${s.shortName}</option>`).join('')}
          </select>
          <button type="submit" class="neo-btn neo-btn-primary w-full">Publish Photo Post</button>
        </form>
      </div>

      <!-- Manage Community Posts -->
      <h2 class="text-lg font-bold text-slate-900 mb-3">Manage Community Posts (${state.community.length})</h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
        ${state.community.map(p => `
          <div class="neo-glass p-3 flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <img src="${p.imageUrl}" class="w-14 h-14 rounded-xl object-cover shrink-0 bg-slate-200" />
              <div class="min-w-0">
                <div class="text-sm font-bold text-slate-800 truncate">${p.caption}</div>
                <div class="text-xs text-slate-500">${p.school} • ${p.createdAt || ''}</div>
              </div>
            </div>
            <div class="flex gap-1.5 shrink-0">
              <button onclick="adminEditCommunityPost('${p.id}')" class="neo-btn text-xs px-2.5">Edit</button>
              <button onclick="adminDeleteCommunityPost('${p.id}')" class="neo-btn text-xs px-2.5 text-red-600">Delete</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderMainContent() {
    const main = document.getElementById('main-content');
    if (!main) return;
    if (currentTab === 'home') main.innerHTML = renderHome();
    else if (currentTab === 'events') main.innerHTML = renderEvents();
    else if (currentTab === 'event-detail') main.innerHTML = renderEventDetail();
    else if (currentTab === 'scoreboard') main.innerHTML = renderScoreboard();
    else if (currentTab === 'leaderboard') main.innerHTML = renderLeaderboard();
    else if (currentTab === 'playoffs') main.innerHTML = renderPlayoffs();
    else if (currentTab === 'community') main.innerHTML = renderCommunity();

    if (window.lucide) window.lucide.createIcons();
  }

  function updateNavActiveState() {
    const activeKey = currentTab === 'event-detail' ? 'events' : currentTab;
    document.querySelectorAll('[data-nav]').forEach(btn => {
      if (btn.getAttribute('data-nav') === activeKey) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  function render() {
    updateNavActiveState();
    renderMainContent();
  }

  async function syncFromServer() {
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.teams) state.teams = data.teams;
      if (data.community) state.community = data.community;
      if (data.individualResults) state.individualResults = data.individualResults;
      (data.scores || []).forEach(sc => {
        const ev = state.events.find(e => e.id === sc.eventId);
        if (ev) {
          ev.status = sc.status || ev.status;
          ev.liveMatch.matchTitle = sc.matchTitle || ev.liveMatch.matchTitle;
          ev.liveMatch.teamA.name = sc.teamAName || ev.liveMatch.teamA.name;
          ev.liveMatch.teamA.school = sc.teamASchool || ev.liveMatch.teamA.school;
          ev.liveMatch.teamA.score = sc.scoreA ?? ev.liveMatch.teamA.score;
          ev.liveMatch.teamA.detail = sc.teamADetail ?? ev.liveMatch.teamA.detail;
          ev.liveMatch.teamB.name = sc.teamBName || ev.liveMatch.teamB.name;
          ev.liveMatch.teamB.school = sc.teamBSchool || ev.liveMatch.teamB.school;
          ev.liveMatch.teamB.score = sc.scoreB ?? ev.liveMatch.teamB.score;
          ev.liveMatch.teamB.detail = sc.teamBDetail ?? ev.liveMatch.teamB.detail;
          ev.liveMatch.note = sc.note || ev.liveMatch.note;
        }
      });
      (data.schoolPoints || []).forEach(sp => {
        const s = state.schools.find(x => x.code === sp.schoolCode);
        if (s) {
          if (sp.inaugurationMarks !== undefined) s.inaugurationMarks = Number(sp.inaugurationMarks) || 0;
          if (sp.points !== undefined) s.points = Number(sp.points) || 0;
        }
      });
      (data.eventMeta || []).forEach(m => {
        const ev = state.events.find(e => e.id === m.eventId);
        if (ev) {
          if (m.venue) ev.venue = m.venue;
          if (m.maleCoordinator) ev.coordinators.male = m.maleCoordinator;
          if (m.maleContact !== undefined) ev.coordinators.maleContact = m.maleContact;
          if (m.femaleCoordinator) ev.coordinators.female = m.femaleCoordinator;
          if (m.femaleContact !== undefined) ev.coordinators.femaleContact = m.femaleContact;
        }
      });
      (data.playoffs || []).forEach(p => {
        const ev = state.events.find(e => e.id === p.eventId);
        if (ev) {
          if (p.bracket) {
            ev.bracket = p.bracket;
          } else {
            if (p.qf) ev.bracket.qf = p.qf;
            if (p.sf) ev.bracket.sf = p.sf;
            if (p.final) ev.bracket.final = p.final;
          }
          // Derive overall event status from all playoff matches
          const allMatches = [
            ...(ev.bracket.qf || []),
            ...(ev.bracket.sf || []),
            ...(ev.bracket.final || [])
          ].filter(m => m && (m.t1 || m.team1) && (m.t2 || m.team2));
          if (allMatches.length > 0) {
            if (allMatches.some(m => m.status === 'LIVE')) {
              ev.status = 'LIVE';
            } else if (allMatches.every(m => m.status === 'COMPLETED')) {
              ev.status = 'COMPLETED';
            } else {
              ev.status = 'UPCOMING';
            }
          }
        }
      });
      render();
    } catch (e) {
      // Silent fallback if offline
    }
  }

  window.scrollGallery = function (direction) {
    const track = document.getElementById('glimpses-track');
    if (!track) return;
    const step = Math.round(track.clientWidth * 0.7);
    track.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  function renderFooter() {
    const footer = document.getElementById('site-footer');
    if (!footer) return;
    const dev = window.RUNBHOOMI_DEVELOPER || {
      name: 'Sanchit Agarwal',
      portfolioUrl: 'https://www.sanchitagarwal.tech',
      linkedinUrl: 'https://www.linkedin.com/in/YOUR_LINKEDIN_USERNAME'
    };
    footer.className = 'max-w-[1240px] mx-auto px-3.5 md:px-6 pb-24 md:pb-8';
    footer.innerHTML = `
      <div class="neo-glass p-5 md:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
        <div>
          <div class="font-display font-extrabold text-sm text-slate-900">RUNBHOOMI 2026–27</div>
          <div class="text-xs text-slate-500 mt-0.5">ARKA JAIN University • Annual Sports Meet</div>
          <div class="text-[11px] text-slate-400 mt-1">&copy; 2026–27 ARKA JAIN University. All rights reserved.</div>
        </div>
        <div class="flex flex-col sm:items-end gap-1.5">
          <div class="text-xs text-slate-600">
            Designed &amp; Developed by
            <a href="${dev.portfolioUrl}" target="_blank" rel="noopener noreferrer" class="font-bold text-slate-900 hover:text-blue-600 underline decoration-slate-300 underline-offset-2">${dev.name}</a>
          </div>
          <div class="flex items-center justify-center sm:justify-end gap-2">
            <a href="${dev.linkedinUrl}" target="_blank" rel="noopener noreferrer" class="neo-btn px-3 py-1.5 min-h-0 text-xs">
              <i data-lucide="linkedin" class="w-3.5 h-3.5 text-blue-700"></i> LinkedIn
            </a>
            <a href="${dev.portfolioUrl}" target="_blank" rel="noopener noreferrer" class="neo-btn px-3 py-1.5 min-h-0 text-xs">
              <i data-lucide="globe" class="w-3.5 h-3.5 text-emerald-700"></i> Portfolio
            </a>
          </div>
        </div>
      </div>
    `;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const page = document.body.getAttribute('data-page');
    if (page) currentTab = page;
    const params = new URLSearchParams(window.location.search);
    if (params.get('id')) selectedEventId = params.get('id');
    render();
    renderFooter();
    if (window.lucide) window.lucide.createIcons();
    syncFromServer();
    if (currentTab === 'scoreboard') {
      setInterval(syncFromServer, 10000);
    }
  });
})();
