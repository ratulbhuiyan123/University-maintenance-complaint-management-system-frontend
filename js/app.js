/**
 * CampusCare — Clean & Simple Frontend Controller (CP-2)
 */

const API_URL = 'http://localhost:5000/api';

// Cached metadata
let cachedMetadata = {
  buildings: [],
  rooms: [],
  categories: []
};

let selectedRoomIds = [];
let selectedCategoryIds = [];
let allComplaints = [];

function iconSvg(name, size = 16) {
  if (typeof window.riIcon === 'function') {
    return window.riIcon(name, size);
  }
  return '';
}

function getTierIconName(tierCode) {
  const t = (tierCode || 'D').toUpperCase();
  if (t === 'S') return 'trophy';
  if (t === 'A') return 'award';
  if (t === 'B') return 'medal';
  if (t === 'C') return 'zap';
  return 'wrench';
}

// ==========================================
// TOAST NOTIFICATION
// ==========================================
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) {
    alert(message);
    return;
  }

  const toast = document.createElement('div');
  toast.className = 'toast glass ' + type;
  const iconName = type === 'success' ? 'checkCircle' : (type === 'error' ? 'xCircle' : 'info');

  toast.innerHTML = `
    <span style="color: #ffffff; display: inline-flex;">${iconSvg(iconName, 20)}</span>
    <span style="flex: 1;">${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ==========================================
// AUTHENTICATION & ROUTE GUARDS
// ==========================================
function getAuthData() {
  const token = localStorage.getItem('token');
  if (!token || token === 'null' || token === 'undefined' || token.trim() === '') {
    return { token: null, user: null };
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    return { token: null, user: null };
  }

  let user = null;
  try {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      user = JSON.parse(userStr);
    }
  } catch (e) {
    user = null;
  }

  // Fallback: extract user metadata from JWT payload
  if (!user && parts[1]) {
    try {
      const payload = JSON.parse(atob(parts[1]));
      user = {
        userId: payload.userId,
        role: payload.role || 'STUDENT',
        name: payload.name || payload.email || 'User'
      };
      localStorage.setItem('user', JSON.stringify(user));
    } catch (e) { }
  }

  return { token, user };
}

function checkUnauthorized(response) {
  if (response && response.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.replace('login.html');
    return true;
  }
  return false;
}

// ==========================================
// THEME & RESPONSIVE NAVIGATION CONTROLLER
// ==========================================
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
  const isLight = theme === 'light';

  document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
    const iconEl = btn.querySelector('.theme-icon');
    const labelEl = btn.querySelector('.theme-label');
    if (iconEl) iconEl.innerHTML = iconSvg(isLight ? 'sun' : 'moon', 15);
    if (labelEl) labelEl.textContent = isLight ? 'Light' : 'Dark';
    btn.setAttribute('title', isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode');
  });
}

function initThemeAndMobileNav() {
  const savedTheme = localStorage.getItem('campuscare-theme') || 'dark';
  applyTheme(savedTheme);

  document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
      const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
      applyTheme(newTheme);
      localStorage.setItem('campuscare-theme', newTheme);
    });
  });

  const hamburgerBtn = document.getElementById('navHamburgerBtn');
  const navLinks = document.getElementById('navLinks');

  if (hamburgerBtn && navLinks) {
    hamburgerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = navLinks.classList.toggle('mobile-open');
      hamburgerBtn.classList.toggle('active', isOpen);
      hamburgerBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    document.addEventListener('click', (e) => {
      if (navLinks.classList.contains('mobile-open') && !navLinks.contains(e.target) && !hamburgerBtn.contains(e.target)) {
        navLinks.classList.remove('mobile-open');
        hamburgerBtn.classList.remove('active');
        hamburgerBtn.setAttribute('aria-expanded', 'false');
      }
    });

    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('mobile-open');
        hamburgerBtn.classList.remove('active');
        hamburgerBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }
}

// ==========================================
// INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  // Initialize Theme and Mobile Nav Drawer
  initThemeAndMobileNav();

  const { token, user: currentUser } = getAuthData();

  // Active Navbar Link (Clean path matching)
  const currentFile = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a').forEach(link => {
    const href = link.getAttribute('href');
    if (href && (href === currentFile || (currentFile === '' && href === 'index.html'))) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });

  // Zero-Latency Route Protection: Intercept links to private routes when guest
  document.querySelectorAll('a[href="dashboard.html"], a[href="new-complaint.html"]').forEach(link => {
    link.addEventListener('click', (e) => {
      const auth = getAuthData();
      if (!auth.token) {
        e.preventDefault();
        window.location.replace('login.html');
      }
    });
  });

  // User Info & Navbar Auth State (Clean, single action button)
  const navUserBadge = document.getElementById('navUserBadge');
  const logoutBtn = document.getElementById('logoutBtn');

  if (token && currentUser) {
    if (navUserBadge) {
      const initial = (currentUser.name || 'U').trim().charAt(0).toUpperCase();
      navUserBadge.style.display = 'inline-flex';
      navUserBadge.className = 'nav-user-badge';
      navUserBadge.innerHTML = `
        <span class="nav-avatar-circle">${escapeSafeHtml(initial)}</span>
        <span>${escapeSafeHtml(currentUser.name || 'User')}</span>
        <span class="role-pill">${(currentUser.role || 'STUDENT').toUpperCase()}</span>
      `;
    }
    if (logoutBtn) {
      logoutBtn.textContent = 'Sign Out';
      logoutBtn.href = '#';
      logoutBtn.className = 'btn-nav-action sign-out';
      logoutBtn.onclick = (e) => {
        e.preventDefault();
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.replace('login.html');
      };
    }
  } else {
    // Guest State: hide user badge completely, keep ONLY ONE clean "Sign In" button
    if (navUserBadge) {
      navUserBadge.style.display = 'none';
      navUserBadge.innerHTML = '';
    }
    if (logoutBtn) {
      logoutBtn.textContent = 'Sign In';
      logoutBtn.href = 'login.html';
      logoutBtn.className = 'btn-nav-action';
      logoutBtn.onclick = null;
    }
  }

  // 1. LOGIN
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const btn = loginForm.querySelector('button[type="submit"]');

      const originalBtnHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `${iconSvg('clock', 16)} <span>Signing in...</span>`;

      try {
        const portalRole = loginForm.getAttribute('data-portal-role');
        const loginPayload = { email, password };
        if (portalRole) {
          loginPayload.role = portalRole;
        }

        const endpoint = portalRole ? `${API_URL}/auth/login/${portalRole.toLowerCase()}` : `${API_URL}/auth/login`;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(loginPayload)
        });
        const data = await res.json();

        if (res.ok && data.status === 'success') {
          localStorage.setItem('token', data.data.token);
          localStorage.setItem('user', JSON.stringify(data.data.user));
          showToast(`Welcome back, ${data.data.user.name}!`, 'success');
          setTimeout(() => window.location.href = 'dashboard.html', 700);
        } else {
          showToast(data.message || 'Invalid email or password.', 'error');
          btn.disabled = false;
          btn.innerHTML = originalBtnHtml;
        }
      } catch (err) {
        showToast('Cannot connect to backend server.', 'error');
        btn.disabled = false;
        btn.innerHTML = originalBtnHtml;
      }
    });
  }

  // Copy Demo Credentials Helper with Autofill & Feedback
  document.querySelectorAll('.btn-copy-cred').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const textToCopy = btn.getAttribute('data-copy');
      const targetField = btn.getAttribute('data-field');
      if (!textToCopy) return;

      const copyToClipboard = () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          return navigator.clipboard.writeText(textToCopy);
        }
        return new Promise((resolve, reject) => {
          const textarea = document.createElement('textarea');
          textarea.value = textToCopy;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.select();
          try {
            document.execCommand('copy');
            document.body.removeChild(textarea);
            resolve();
          } catch (err) {
            document.body.removeChild(textarea);
            reject(err);
          }
        });
      };

      copyToClipboard().then(() => {
        const iconEl = btn.querySelector('.copy-icon');
        const textEl = btn.querySelector('.copy-text');
        const prevIconHtml = iconEl ? iconEl.innerHTML : iconSvg('copy', 13);
        const prevText = textEl ? textEl.textContent : 'Copy';

        if (iconEl) iconEl.innerHTML = iconSvg('check', 13);
        if (textEl) textEl.textContent = 'Copied!';
        btn.classList.add('copied');

        // Autofill matching form input
        if (targetField === 'email') {
          const emailInput = document.getElementById('email');
          if (emailInput) {
            emailInput.value = textToCopy;
            emailInput.dispatchEvent(new Event('input'));
          }
        } else if (targetField === 'password') {
          const passInput = document.getElementById('password');
          if (passInput) {
            passInput.value = textToCopy;
            passInput.dispatchEvent(new Event('input'));
          }
        }

        showToast(`Copied: ${textToCopy}`, 'success');

        setTimeout(() => {
          if (iconEl) iconEl.innerHTML = prevIconHtml;
          if (textEl) textEl.textContent = prevText;
          btn.classList.remove('copied');
        }, 1600);
      }).catch(err => {
        console.error('Copy error:', err);
        showToast('Failed to copy. Please copy manually.', 'error');
      });
    });
  });

  // 2. REGISTER
  const registerForm = document.getElementById('registerForm');
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('regName').value.trim();
      const email = document.getElementById('regEmail').value.trim();
      const password = document.getElementById('regPassword').value;
      const role = document.getElementById('regRole').value;
      const phone = document.getElementById('regPhone').value.trim();

      try {
        const res = await fetch(`${API_URL}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password, role, phone: phone || null })
        });
        const data = await res.json();

        if (res.ok && data.status === 'success') {
          showToast('Account created! Please sign in.', 'success');
          setTimeout(() => window.location.href = 'login.html', 1000);
        } else {
          showToast(data.message || 'Registration failed.', 'error');
        }
      } catch (err) {
        showToast('Server connection failed.', 'error');
      }
    });
  }

  // 3. DASHBOARD
  if (document.getElementById('complaintsTableBody')) {
    if (!token) {
      window.location.replace('login.html');
      return;
    }

    if (currentUser) {
      updateDashboardRoleUI(currentUser);
    }

    fetchAndDisplayComplaints(token, currentUser);

    const btnRefresh = document.getElementById('btnRefresh');
    if (btnRefresh) {
      btnRefresh.addEventListener('click', () => fetchAndDisplayComplaints(token, currentUser));
    }

    initEditModal(token, currentUser);
    initDetailsModal();
    initAssignModal(token, currentUser);
    initStatusModal(token, currentUser);
    initExportCSV();
  }

  // 4. REPORT FORM (MULTI-ROOM & MULTI-CATEGORY)
  const reportForm = document.getElementById('singleMultiComplaintForm') || document.getElementById('multiLocationComplaintForm');
  if (reportForm) {
    if (!token) {
      window.location.replace('login.html');
      return;
    }
    initReportForm(token, reportForm);
  }
});

// ==========================================
// CLEAN REPORT FORM CONTROLLER (ENHANCED UI WITH 7 FLOORS & SLICING)
// ==========================================
async function initReportForm(token, form) {
  const btnSubmit = document.getElementById('btnSubmitReport') || form.querySelector('button[type="submit"]');
  const btnReset = document.getElementById('btnResetForm');
  const roomGrid = document.getElementById('roomSelectionGrid');
  const catGrid = document.getElementById('categorySelectionGrid');
  const roomFilterPills = document.getElementById('buildingFilterPills');
  const floorFilterPills = document.getElementById('floorFilterPills');
  const roomSearchInput = document.getElementById('roomSearchInput');
  const roomSelectDropdown = document.getElementById('roomSelectDropdown');
  const catSelectDropdown = document.getElementById('catSelectDropdown');
  const btnAddRoomFromSelect = document.getElementById('btnAddRoomFromSelect');
  const btnAddCatFromSelect = document.getElementById('btnAddCatFromSelect');
  const btnRoomViewGrid = document.getElementById('btnRoomViewGrid');
  const btnRoomViewSelect = document.getElementById('btnRoomViewSelect');
  const btnCatViewGrid = document.getElementById('btnCatViewGrid');
  const btnCatViewSelect = document.getElementById('btnCatViewSelect');
  const roomGridModeWrap = document.getElementById('roomGridModeWrap');
  const roomSelectModeWrap = document.getElementById('roomSelectModeWrap');
  const catGridModeWrap = document.getElementById('catGridModeWrap');
  const catSelectModeWrap = document.getElementById('catSelectModeWrap');
  const btnShowMoreRooms = document.getElementById('btnShowMoreRooms');
  const btnShowAllRooms = document.getElementById('btnShowAllRooms');
  const roomSliceCounterText = document.getElementById('roomSliceCounterText');
  const selectedRoomsBar = document.getElementById('selectedRoomsBar');
  const selectedCatsBar = document.getElementById('selectedCatsBar');
  const roomCountEl = document.getElementById('roomSelectedCount');
  const catCountEl = document.getElementById('catSelectedCount');
  const priorityInput = document.getElementById('reportPriority');
  const priorityTiles = document.querySelectorAll('.priority-tile');
  const descEl = document.getElementById('reportDescription');
  const descCountEl = document.getElementById('descCharCount');
  const photoEl = document.getElementById('reportPhotoUrl');
  const photoWrap = document.getElementById('photoPreviewWrap');
  const photoText = document.getElementById('photoPreviewUrlText');
  const btnRemovePhoto = document.getElementById('btnRemovePhoto');
  const summaryCalcText = document.getElementById('summaryCalculationText');
  const summaryTicketsBadge = document.getElementById('summaryTotalTicketsBadge');

  let activeBuildingFilter = 'ALL';
  let activeFloorFilter = 'ALL';
  let currentRoomSlice = 12; // Slice 12 rooms at a time to prevent UI clutter

  selectedRoomIds = [];
  selectedCategoryIds = [];

  // Helper to extract floor number (1 to 7 or OTHER)
  function getRoomFloor(room) {
    const str = (room.RoomNumber || '').toString();
    const match = str.match(/Room\s*([0-9]{3})/i) || str.match(/([0-9]{3})/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num >= 100 && num <= 199) return '1';
      if (num >= 200 && num <= 299) return '2';
      if (num >= 300 && num <= 399) return '3';
      if (num >= 400 && num <= 499) return '4';
      if (num >= 500 && num <= 599) return '5';
      if (num >= 600 && num <= 699) return '6';
      if (num >= 700 && num <= 799) return '7';
    }
    return 'OTHER';
  }

  // Helper to get category vector icon name
  function getCategoryIcon(name) {
    const n = (name || '').toLowerCase();
    if (n.includes('electric') || n.includes('light') || n.includes('fan') || n.includes('switch')) return 'zap';
    if (n.includes('hvac') || n.includes('ac') || n.includes('cool') || n.includes('air')) return 'snowflake';
    if (n.includes('it') || n.includes('network') || n.includes('wifi') || n.includes('router')) return 'wifi';
    if (n.includes('multimedia') || n.includes('projector') || n.includes('av') || n.includes('sound')) return 'monitor';
    if (n.includes('plumb') || n.includes('washroom') || n.includes('drain')) return 'droplets';
    if (n.includes('drink') || n.includes('purifier') || n.includes('cooler')) return 'droplets';
    if (n.includes('carpent') || n.includes('furniture') || n.includes('chair') || n.includes('desk')) return 'armchair';
    if (n.includes('civil') || n.includes('struct') || n.includes('door') || n.includes('window')) return 'doorOpen';
    if (n.includes('elevator') || n.includes('lift')) return 'building';
    if (n.includes('cctv') || n.includes('security') || n.includes('surveillance')) return 'camera';
    if (n.includes('fire') || n.includes('alarm') || n.includes('extinguish')) return 'flame';
    if (n.includes('clean') || n.includes('housekeep') || n.includes('sanitat')) return 'sparkles';
    if (n.includes('generator') || n.includes('ups') || n.includes('power')) return 'batteryCharging';
    return 'wrench';
  }

  // 1. Fetch Metadata from API
  try {
    const res = await fetch(`${API_URL}/complaints/meta`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (checkUnauthorized(res)) return;
    if (res.ok) {
      const data = await res.json();
      cachedMetadata = data.data || {};

      cachedMetadata.rooms = [];
      if (Array.isArray(cachedMetadata.buildings)) {
        cachedMetadata.buildings.forEach(b => {
          if (Array.isArray(b.rooms)) {
            b.rooms.forEach(r => {
              cachedMetadata.rooms.push({
                RoomID: r.RoomID,
                RoomNumber: r.RoomNumber,
                buildingName: b.Name,
                displayName: `${b.Name} — ${r.RoomNumber}`
              });
            });
          }
        });
      }
    }
  } catch (err) {
    console.error('Metadata load error:', err);
  }

  // Fallback defaults with full 7 floors (70+ rooms) if API has fewer
  if (!cachedMetadata.rooms || cachedMetadata.rooms.length < 20) {
    const fallbackRooms = [];
    const floorInfo = [
      { floor: 1, label: 'Ground Floor', names: ['Lecture Hall 1A', 'Physics Lab 1', 'Chemistry Lab', 'Student Affairs', 'Medical Center', 'Classroom 106', 'Seminar Room A', 'Security Control', 'Staff Dining', 'Maintenance Desk'] },
      { floor: 2, label: 'Level 2 (CSE)', names: ['Programming Lab 1', 'Programming Lab 2', 'Lecture Hall 2A', 'Circuit Lab', 'Faculty Room 2', 'Classroom 206', 'Classroom 207', 'NOC Center', 'Hardware Lab', 'Robotics Studio'] },
      { floor: 3, label: 'Level 3 (Software & AI)', names: ['Lecture Hall 3A', 'Classroom 302', 'Classroom 303', 'AI & ML Lab', 'Cyber Security Lab', 'Software Eng Lab', 'VR & Graphics Studio', 'CSE Head Office', 'CSE Lounge', 'Discussion Hall'] },
      { floor: 4, label: 'Level 4 (EEE)', names: ['Power Systems Lab', 'Microprocessor Lab', 'Lecture Hall 4A', 'Classroom 404', 'Classroom 405', 'DSP Lab', 'EEE Head Office', 'Telecom Lab', 'EEE Lounge', 'Graduate Lab'] },
      { floor: 5, label: 'Level 5 (Civil & Arch)', names: ['Materials Lab', 'Hydraulics Lab', 'Lecture Hall 5A', 'Classroom 504', 'Classroom 505', 'GIS Lab', 'Design Studio 1', 'Model Workshop', 'Civil Head Office', 'Civil Lounge'] },
      { floor: 6, label: 'Level 6 (Research & Dean)', names: ['Digital Library', 'Thesis Hall', 'Cloud Computing Lab', 'Classroom 604', 'Classroom 605', 'Big Data Center', 'Dean Office', 'Academic Council', 'Exam Office', 'Server Archive'] },
      { floor: 7, label: 'Level 7 (Executive & Auditorium)', names: ['Grand Auditorium', 'Conference Hall', 'Trustees Board Room', 'VC Secretariat', 'Pro-VC Office', 'Syndicate Room', 'VIP Protocol Wing', 'Media Briefing Room', 'AV Broadcast Room', 'Rooftop Terrace'] }
    ];

    floorInfo.forEach(f => {
      for (let i = 1; i <= 10; i++) {
        const rId = f.floor * 100 + i;
        fallbackRooms.push({
          RoomID: rId,
          RoomNumber: `Room ${rId} — ${f.names[i - 1]} (${f.label})`,
          buildingName: 'Main Academic Building (7 Floors)',
          displayName: `Main Academic — Room ${rId}`
        });
      }
    });

    // Library and sports
    fallbackRooms.push(
      { RoomID: 801, RoomNumber: 'Room 101-LIB — Main Circulation & Info Desk', buildingName: 'Central Library & ICT Complex', displayName: 'Library — Circulation Desk' },
      { RoomID: 802, RoomNumber: 'Room 201-LIB — Central Silent Reading Hall', buildingName: 'Central Library & ICT Complex', displayName: 'Library — Reading Hall' },
      { RoomID: 803, RoomNumber: 'Room 301-LIB — E-Library & Digital Wing', buildingName: 'Central Library & ICT Complex', displayName: 'Library — Digital Wing' },
      { RoomID: 901, RoomNumber: 'Room 101-SAC — Indoor Sports Arena & Gymnasium', buildingName: 'Student Activity & Sports Complex', displayName: 'SAC — Gymnasium' },
      { RoomID: 902, RoomNumber: 'Room 201-SAC — University Clubs Hub', buildingName: 'Student Activity & Sports Complex', displayName: 'SAC — Clubs Hub' }
    );

    cachedMetadata.rooms = fallbackRooms;
  }

  // Fallback categories if fewer than 10
  if (!cachedMetadata.categories || cachedMetadata.categories.length < 10) {
    cachedMetadata.categories = [
      { CategoryID: 1, Name: 'Electrical (Lights, Fans, Switches, Wiring)' },
      { CategoryID: 2, Name: 'HVAC & Air Conditioning (Cooling, Leakage, Filters)' },
      { CategoryID: 3, Name: 'IT & Network (Wi-Fi, LAN, Routers, Speed)' },
      { CategoryID: 4, Name: 'Multimedia & AV (Projectors, Smartboards, Sound, Mics)' },
      { CategoryID: 5, Name: 'Plumbing & Water (Washroom, Taps, Leakage, Drainage)' },
      { CategoryID: 6, Name: 'Drinking Water & Purifiers (Coolers, Filters, Dispensers)' },
      { CategoryID: 7, Name: 'Carpentry & Furniture (Desks, Benches, Chairs, Podiums)' },
      { CategoryID: 8, Name: 'Civil & Structural (Doors, Locks, Windows, Glass, Walls)' },
      { CategoryID: 9, Name: 'Elevator & Lift Maintenance' },
      { CategoryID: 10, Name: 'Security & Surveillance (CCTV, Access Card, Gates)' },
      { CategoryID: 11, Name: 'Fire & Safety Systems (Extinguishers, Alarms, Emergency Lights)' },
      { CategoryID: 12, Name: 'Housekeeping & Sanitation (Deep Cleaning, Pest Control, Waste)' },
      { CategoryID: 13, Name: 'Power Backup & Generator (UPS, Generator, Voltage Stabilizer)' }
    ];
  }

  // 2. View Mode Switcher Handlers
  if (btnRoomViewGrid && btnRoomViewSelect && roomGridModeWrap && roomSelectModeWrap) {
    btnRoomViewGrid.addEventListener('click', () => {
      btnRoomViewGrid.classList.add('active');
      btnRoomViewSelect.classList.remove('active');
      roomGridModeWrap.style.display = 'block';
      roomSelectModeWrap.classList.remove('active');
    });

    btnRoomViewSelect.addEventListener('click', () => {
      btnRoomViewSelect.classList.add('active');
      btnRoomViewGrid.classList.remove('active');
      roomGridModeWrap.style.display = 'none';
      roomSelectModeWrap.classList.add('active');
    });
  }

  if (btnCatViewGrid && btnCatViewSelect && catGridModeWrap && catSelectModeWrap) {
    btnCatViewGrid.addEventListener('click', () => {
      btnCatViewGrid.classList.add('active');
      btnCatViewSelect.classList.remove('active');
      catGridModeWrap.style.display = 'block';
      catSelectModeWrap.classList.remove('active');
    });

    btnCatViewSelect.addEventListener('click', () => {
      btnCatViewSelect.classList.add('active');
      btnCatViewGrid.classList.remove('active');
      catGridModeWrap.style.display = 'none';
      catSelectModeWrap.classList.add('active');
    });
  }

  // 3. Populate Select Dropdowns
  function populateSelectDropdowns() {
    // Room Select Dropdown with Optgroups
    if (roomSelectDropdown) {
      const groups = {
        '1': 'Floor 1 (Ground Floor — Rooms 101 to 110)',
        '2': 'Floor 2 (CSE & Labs — Rooms 201 to 210)',
        '3': 'Floor 3 (Software & AI — Rooms 301 to 310)',
        '4': 'Floor 4 (EEE & Telecom — Rooms 401 to 410)',
        '5': 'Floor 5 (Civil & Arch — Rooms 501 to 510)',
        '6': 'Floor 6 (Research & Dean — Rooms 601 to 610)',
        '7': 'Floor 7 (Executive & Auditorium — Rooms 701 to 710)',
        'OTHER': 'Central Library & Student Complex'
      };

      let html = '<option value="">-- Click to choose a room from directory --</option>';
      Object.keys(groups).forEach(key => {
        const floorRooms = cachedMetadata.rooms.filter(r => getRoomFloor(r) === key);
        if (floorRooms.length > 0) {
          html += `<optgroup label="${groups[key]}">`;
          floorRooms.forEach(r => {
            html += `<option value="${r.RoomID}">${r.RoomNumber}</option>`;
          });
          html += '</optgroup>';
        }
      });
      roomSelectDropdown.innerHTML = html;
    }

    // Category Select Dropdown
    if (catSelectDropdown) {
      let html = '<option value="">-- Click to choose an issue category --</option>';
      cachedMetadata.categories.forEach(cat => {
        html += `<option value="${cat.CategoryID}">${cat.Name}</option>`;
      });
      catSelectDropdown.innerHTML = html;
    }
  }

  // Add from Select Buttons
  if (btnAddRoomFromSelect && roomSelectDropdown) {
    btnAddRoomFromSelect.addEventListener('click', () => {
      const val = Number(roomSelectDropdown.value);
      if (!val) {
        showToast('Please select a room from the dropdown first.', 'info');
        return;
      }
      if (!selectedRoomIds.includes(val)) {
        selectedRoomIds.push(val);
        renderRoomGrid();
        updateSelectedRoomsBar();
        updateSummary();
        showToast('Room added to selection.', 'success');
      } else {
        showToast('This room is already selected.', 'info');
      }
      roomSelectDropdown.value = '';
    });
  }

  if (btnAddCatFromSelect && catSelectDropdown) {
    btnAddCatFromSelect.addEventListener('click', () => {
      const val = Number(catSelectDropdown.value);
      if (!val) {
        showToast('Please select a category from the dropdown first.', 'info');
        return;
      }
      if (!selectedCategoryIds.includes(val)) {
        selectedCategoryIds.push(val);
        renderCategoryGrid();
        updateSelectedCatsBar();
        updateSummary();
        showToast('Category added to selection.', 'success');
      } else {
        showToast('This category is already selected.', 'info');
      }
      catSelectDropdown.value = '';
    });
  }

  // 4. Render Building Filter Tabs
  function renderBuildingFilters() {
    if (!roomFilterPills) return;
    const buildings = Array.from(new Set(cachedMetadata.rooms.map(r => r.buildingName || 'Main Campus')));
    let html = `<button type="button" class="building-pill ${activeBuildingFilter === 'ALL' ? 'active' : ''}" data-bldg="ALL">${iconSvg('building', 14)} All Buildings</button>`;
    buildings.forEach(b => {
      html += `<button type="button" class="building-pill ${activeBuildingFilter === b ? 'active' : ''}" data-bldg="${b}">${iconSvg('building', 14)} ${b}</button>`;
    });
    roomFilterPills.innerHTML = html;

    roomFilterPills.querySelectorAll('.building-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        activeBuildingFilter = pill.getAttribute('data-bldg');
        currentRoomSlice = 12; // Reset slice on filter change
        roomFilterPills.querySelectorAll('.building-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        renderRoomGrid();
      });
    });
  }

  // 5. Floor Filter Pill Handlers
  if (floorFilterPills) {
    floorFilterPills.querySelectorAll('.floor-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        activeFloorFilter = pill.getAttribute('data-floor');
        currentRoomSlice = 12; // Reset slice on floor change
        floorFilterPills.querySelectorAll('.floor-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        renderRoomGrid();
      });
    });
  }

  // 6. Render Room Grid with Slicing & Search
  function renderRoomGrid() {
    if (!roomGrid) return;
    const query = (roomSearchInput ? roomSearchInput.value : '').toLowerCase().trim();

    const filtered = cachedMetadata.rooms.filter(room => {
      const matchBldg = (activeBuildingFilter === 'ALL') || (room.buildingName === activeBuildingFilter);
      const matchFloor = (activeFloorFilter === 'ALL') || (getRoomFloor(room) === activeFloorFilter);
      const matchSearch = !query ||
        (room.RoomNumber && room.RoomNumber.toLowerCase().includes(query)) ||
        (room.displayName && room.displayName.toLowerCase().includes(query)) ||
        (room.buildingName && room.buildingName.toLowerCase().includes(query));
      return matchBldg && matchFloor && matchSearch;
    });

    // Update slicing counter & controls
    const totalFiltered = filtered.length;
    const visibleRooms = filtered.slice(0, currentRoomSlice);

    if (roomSliceCounterText) {
      if (totalFiltered === 0) {
        roomSliceCounterText.textContent = 'No matching rooms';
      } else {
        roomSliceCounterText.textContent = `Showing 1–${Math.min(currentRoomSlice, totalFiltered)} of ${totalFiltered} rooms`;
      }
    }

    if (btnShowMoreRooms) {
      btnShowMoreRooms.style.display = (currentRoomSlice < totalFiltered) ? 'inline-block' : 'none';
    }

    if (filtered.length === 0) {
      roomGrid.innerHTML = '<div style="grid-column: 1 / -1; padding: 24px; text-align: center; color: var(--text-dim);">No rooms match your search and filter criteria.</div>';
      return;
    }

    roomGrid.innerHTML = visibleRooms.map(room => {
      const isSelected = selectedRoomIds.includes(room.RoomID);
      const floorNum = getRoomFloor(room);
      const floorTag = floorNum !== 'OTHER' ? `Floor ${floorNum}` : 'Campus Wing';
      return `
        <div class="room-card-select ${isSelected ? 'selected' : ''}" data-id="${room.RoomID}">
          <div class="room-card-info">
            <span class="room-card-num">${room.RoomNumber}</span>
            <span class="room-card-bldg">${room.buildingName || 'Main Campus'} &bull; ${floorTag}</span>
          </div>
          <div class="room-check-badge">${isSelected ? iconSvg('check', 13) : ''}</div>
        </div>
      `;
    }).join('');

    roomGrid.querySelectorAll('.room-card-select').forEach(card => {
      card.addEventListener('click', () => {
        const id = Number(card.getAttribute('data-id'));
        const idx = selectedRoomIds.indexOf(id);
        if (idx > -1) {
          selectedRoomIds.splice(idx, 1);
        } else {
          selectedRoomIds.push(id);
        }
        renderRoomGrid();
        updateSelectedRoomsBar();
        updateSummary();
      });
    });
  }

  // Slicing buttons
  if (btnShowMoreRooms) {
    btnShowMoreRooms.addEventListener('click', () => {
      currentRoomSlice += 12;
      renderRoomGrid();
    });
  }

  if (btnShowAllRooms) {
    btnShowAllRooms.addEventListener('click', () => {
      currentRoomSlice = 999;
      renderRoomGrid();
    });
  }

  // 7. Update Selected Rooms Chips Bar
  function updateSelectedRoomsBar() {
    if (roomCountEl) {
      roomCountEl.textContent = `${selectedRoomIds.length} selected`;
    }

    if (!selectedRoomsBar) return;

    if (selectedRoomIds.length === 0) {
      selectedRoomsBar.innerHTML = '<span style="color: var(--text-dim); font-size: 0.82rem;">No rooms selected yet. Click rooms or choose from select option above.</span>';
      return;
    }

    let html = selectedRoomIds.map(id => {
      const room = cachedMetadata.rooms.find(r => r.RoomID === id);
      const label = room ? `${room.RoomNumber}` : `Room #${id}`;
      return `
        <span class="selected-tag-chip" data-id="${id}">
          ${iconSvg('mapPin', 13)} ${label}
          <span class="selected-tag-remove" data-id="${id}">&times;</span>
        </span>
      `;
    }).join('');

    html += `
      <button type="button" id="btnClearRooms" style="margin-left: auto; background: none; border: none; color: var(--text-dim); font-size: 0.78rem; cursor: pointer; text-decoration: underline;">
        Clear rooms
      </button>
    `;

    selectedRoomsBar.innerHTML = html;

    selectedRoomsBar.querySelectorAll('.selected-tag-remove').forEach(rm => {
      rm.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = Number(rm.getAttribute('data-id'));
        const idx = selectedRoomIds.indexOf(id);
        if (idx > -1) selectedRoomIds.splice(idx, 1);
        renderRoomGrid();
        updateSelectedRoomsBar();
        updateSummary();
      });
    });

    const btnClearRooms = document.getElementById('btnClearRooms');
    if (btnClearRooms) {
      btnClearRooms.addEventListener('click', () => {
        selectedRoomIds = [];
        renderRoomGrid();
        updateSelectedRoomsBar();
        updateSummary();
      });
    }
  }

  // 8. Render Category Tiles Grid
  function renderCategoryGrid() {
    if (!catGrid) return;

    catGrid.innerHTML = cachedMetadata.categories.map(cat => {
      const isSelected = selectedCategoryIds.includes(cat.CategoryID);
      const iconName = getCategoryIcon(cat.Name);
      return `
        <div class="category-card-select ${isSelected ? 'selected' : ''}" data-id="${cat.CategoryID}">
          <div class="category-icon-box">${iconSvg(iconName, 18)}</div>
          <div class="category-card-name">${cat.Name}</div>
          <div class="room-check-badge">${isSelected ? iconSvg('check', 13) : ''}</div>
        </div>
      `;
    }).join('');

    catGrid.querySelectorAll('.category-card-select').forEach(card => {
      card.addEventListener('click', () => {
        const id = Number(card.getAttribute('data-id'));
        const idx = selectedCategoryIds.indexOf(id);
        if (idx > -1) {
          selectedCategoryIds.splice(idx, 1);
        } else {
          selectedCategoryIds.push(id);
        }
        renderCategoryGrid();
        updateSelectedCatsBar();
        updateSummary();
      });
    });
  }

  // 9. Update Selected Categories Chips Bar
  function updateSelectedCatsBar() {
    if (catCountEl) {
      catCountEl.textContent = `${selectedCategoryIds.length} selected`;
    }

    if (!selectedCatsBar) return;

    if (selectedCategoryIds.length === 0) {
      selectedCatsBar.innerHTML = '<span style="color: var(--text-dim); font-size: 0.82rem;">No categories selected yet. Click cards or use dropdown above.</span>';
      return;
    }

    let html = selectedCategoryIds.map(id => {
      const cat = cachedMetadata.categories.find(c => c.CategoryID === id);
      const name = cat ? cat.Name : `Category #${id}`;
      return `
        <span class="selected-tag-chip cat" data-id="${id}">
          ${iconSvg('tag', 13)} ${name}
          <span class="selected-tag-remove" data-id="${id}">&times;</span>
        </span>
      `;
    }).join('');

    html += `
      <button type="button" id="btnClearCats" style="margin-left: auto; background: none; border: none; color: var(--text-dim); font-size: 0.78rem; cursor: pointer; text-decoration: underline;">
        Clear categories
      </button>
    `;

    selectedCatsBar.innerHTML = html;

    selectedCatsBar.querySelectorAll('.selected-tag-remove').forEach(rm => {
      rm.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = Number(rm.getAttribute('data-id'));
        const idx = selectedCategoryIds.indexOf(id);
        if (idx > -1) selectedCategoryIds.splice(idx, 1);
        renderCategoryGrid();
        updateSelectedCatsBar();
        updateSummary();
      });
    });

    const btnClearCats = document.getElementById('btnClearCats');
    if (btnClearCats) {
      btnClearCats.addEventListener('click', () => {
        selectedCategoryIds = [];
        renderCategoryGrid();
        updateSelectedCatsBar();
        updateSummary();
      });
    }
  }

  // 10. Priority Tiles Selection
  priorityTiles.forEach(tile => {
    tile.addEventListener('click', () => {
      priorityTiles.forEach(t => t.classList.remove('selected'));
      tile.classList.add('selected');
      if (priorityInput) {
        priorityInput.value = tile.getAttribute('data-priority');
      }
    });
  });

  // 11. Description Helpers & Character Counter
  if (descEl && descCountEl) {
    descEl.addEventListener('input', () => {
      descCountEl.textContent = `${descEl.value.length} / 500`;
    });
  }

  document.querySelectorAll('.quick-phrase-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const phrase = chip.getAttribute('data-phrase');
      if (!descEl) return;
      if (descEl.value.trim().length > 0) {
        descEl.value = descEl.value.trim() + ' — ' + phrase;
      } else {
        descEl.value = phrase;
      }
      descEl.dispatchEvent(new Event('input'));
      descEl.focus();
    });
  });

  // 12. Evidence URL Preview (No external <img> elements)
  function handlePhotoPreview(url) {
    if (!photoWrap || !photoText) return;
    if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
      photoText.textContent = url.length > 50 ? url.substring(0, 47) + '...' : url;
      photoWrap.classList.add('visible');
    } else {
      photoWrap.classList.remove('visible');
      photoText.textContent = '';
    }
  }

  if (photoEl) {
    photoEl.addEventListener('input', () => handlePhotoPreview(photoEl.value.trim()));
  }

  if (btnRemovePhoto && photoEl) {
    btnRemovePhoto.addEventListener('click', () => {
      photoEl.value = '';
      handlePhotoPreview('');
    });
  }

  // 13. Summary Calculation
  function updateSummary() {
    const rCount = selectedRoomIds.length;
    const cCount = selectedCategoryIds.length;
    const total = rCount * cCount;

    if (summaryTicketsBadge) {
      summaryTicketsBadge.textContent = `${total} Ticket${total === 1 ? '' : 's'}`;
    }

    if (summaryCalcText) {
      if (total === 0) {
        summaryCalcText.textContent = 'Select at least 1 room and 1 category to generate tickets.';
      } else {
        summaryCalcText.innerHTML = `
          Logging <strong>${rCount} room${rCount === 1 ? '' : 's'}</strong> &times; 
          <strong>${cCount} category${cCount === 1 ? '' : 'ies'}</strong> = 
          <span style="color: var(--primary-light); font-weight: 700;">${total} maintenance ticket${total === 1 ? '' : 's'}</span> will be created.
        `;
      }
    }
  }

  // Search Input Handler (resets slice on search)
  if (roomSearchInput) {
    roomSearchInput.addEventListener('input', () => {
      currentRoomSlice = 12;
      renderRoomGrid();
    });
  }

  // Reset Form
  if (btnReset) {
    btnReset.addEventListener('click', () => {
      selectedRoomIds = [];
      selectedCategoryIds = [];
      if (descEl) descEl.value = '';
      if (descCountEl) descCountEl.textContent = '0 / 500';
      if (photoEl) photoEl.value = '';
      handlePhotoPreview('');
      priorityTiles.forEach(t => t.classList.remove('selected'));
      const medTile = document.querySelector('.priority-tile[data-priority="MEDIUM"]');
      if (medTile) medTile.classList.add('selected');
      if (priorityInput) priorityInput.value = 'MEDIUM';
      currentRoomSlice = 12;
      renderRoomGrid();
      updateSelectedRoomsBar();
      renderCategoryGrid();
      updateSelectedCatsBar();
      updateSummary();
      showToast('Form has been cleared.', 'info');
    });
  }

  // Initial Renders
  populateSelectDropdowns();
  renderBuildingFilters();
  renderRoomGrid();
  updateSelectedRoomsBar();
  renderCategoryGrid();
  updateSelectedCatsBar();
  updateSummary();

  // 14. SUBMIT HANDLER
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (selectedRoomIds.length === 0) {
      showToast('Please select at least one Room / Location.', 'error');
      const step1 = document.querySelector('.report-step-card');
      if (step1) step1.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    if (selectedCategoryIds.length === 0) {
      showToast('Please select at least one Issue Category.', 'error');
      const step2 = document.querySelectorAll('.report-step-card')[1];
      if (step2) step2.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    const priority = priorityInput ? priorityInput.value : 'MEDIUM';
    const description = descEl ? descEl.value.trim() : '';
    const photoUrl = photoEl ? photoEl.value.trim() : '';

    if (!description) {
      showToast('Please provide an issue description.', 'error');
      if (descEl) descEl.focus();
      return;
    }

    // Build items payload
    const items = selectedRoomIds.map(roomId => ({
      roomId: Number(roomId),
      categoryIds: selectedCategoryIds.map(Number),
      priority,
      description,
      photoUrl: photoUrl || null
    }));

    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `${iconSvg('clock', 17)} <span>Submitting Tickets...</span>`;

    try {
      const res = await fetch(`${API_URL}/complaints`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          items,
          photoUrl: photoUrl || null,
          generalDescription: description
        })
      });

      if (checkUnauthorized(res)) return;
      const result = await res.json();

      if (res.ok && result.status === 'success') {
        const total = selectedRoomIds.length * selectedCategoryIds.length;
        showToast(`Successfully created ${total} maintenance ticket(s)!`, 'success');
        setTimeout(() => {
          window.location.href = 'dashboard.html';
        }, 1200);
      } else {
        const errorMsg = result.message || 'Submission failed. Please check form data.';
        showToast(errorMsg, 'error');
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = `${iconSvg('send', 18)} <span>Submit Maintenance Report</span>`;
      }
    } catch (err) {
      console.error('Submission error:', err);
      showToast('Server connection failed. Is backend running?', 'error');
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = `${iconSvg('send', 18)} <span>Submit Maintenance Report</span>`;
    }
  });
}

// ==========================================
// DASHBOARD ROLE-BASED UI CONTROLLER
// ==========================================
function updateDashboardRoleUI(currentUser) {
  if (!currentUser) return;
  const role = (currentUser.role || 'STUDENT').toUpperCase();

  const titleEl = document.getElementById('dashboardMainTitle');
  const subTitleEl = document.getElementById('dashboardSubTitle');
  const nameEl = document.getElementById('userNameDisplay');
  const roleEl = document.getElementById('userRoleDisplay');
  const portalBadge = document.getElementById('portalTypeBadge');
  const btnReport = document.getElementById('btnReportIssueHeader');
  const btnExport = document.getElementById('btnExportCSV');

  const titleTotal = document.getElementById('titleStatTotal');
  const titlePending = document.getElementById('titleStatPending');
  const titleProgress = document.getElementById('titleStatProgress');
  const titleResolved = document.getElementById('titleStatResolved');

  if (nameEl) nameEl.textContent = currentUser.name || 'User';

  if (role === 'ADMIN') {
    if (roleEl) {
      roleEl.textContent = 'ADMIN';
      roleEl.className = 'badge-glass badge-assigned';
    }
    if (portalBadge) portalBadge.innerHTML = `${iconSvg('shieldCheck', 16)} Campus Operations Console`;
    if (titleEl) titleEl.textContent = 'Campus Operations Center';
    if (subTitleEl) subTitleEl.textContent = 'Campus-wide facility oversight, technician dispatch, and status resolution.';
    if (btnReport) btnReport.innerHTML = `${iconSvg('plusCircle', 22)} <span>New Complaint</span>`;
    if (btnExport) btnExport.style.display = 'inline-flex';

    if (titleTotal) titleTotal.textContent = 'Total Reports';
    if (titlePending) titlePending.textContent = 'Submitted';
    if (titleProgress) titleProgress.textContent = 'In Progress';
    if (titleResolved) titleResolved.textContent = 'Resolved';
  } else if (role === 'STAFF') {
    if (roleEl) {
      roleEl.textContent = 'STAFF';
      roleEl.className = 'badge-glass badge-in-progress';
    }
    if (portalBadge) portalBadge.innerHTML = `${iconSvg('wrench', 16)} Technician Workbench`;
    if (titleEl) titleEl.textContent = `Welcome, ${currentUser.name || 'Technician'}`;
    if (subTitleEl) subTitleEl.textContent = 'Active maintenance jobs and inspection requests assigned to your department.';
    if (btnReport) btnReport.innerHTML = `${iconSvg('plusCircle', 22)} <span>New Complaint</span>`;
    if (btnExport) btnExport.style.display = 'none';

    if (titleTotal) titleTotal.textContent = 'Assigned Jobs';
    if (titlePending) titlePending.textContent = 'Submitted';
    if (titleProgress) titleProgress.textContent = 'In Progress';
    if (titleResolved) titleResolved.textContent = 'Resolved';
  } else {
    // Student
    if (roleEl) {
      roleEl.textContent = 'STUDENT';
      roleEl.className = 'badge-glass badge-pending';
    }
    if (portalBadge) portalBadge.innerHTML = `${iconSvg('graduation', 16)} Student Service Portal`;
    if (titleEl) titleEl.textContent = `Welcome, ${currentUser.name || 'Student'}`;
    if (subTitleEl) subTitleEl.textContent = 'Track your reported campus facility requests and repair progress.';
    if (btnReport) btnReport.innerHTML = `${iconSvg('plusCircle', 22)} <span>New Complaint</span>`;
    if (btnExport) btnExport.style.display = 'none';

    if (titleTotal) titleTotal.textContent = 'Total Reports';
    if (titlePending) titlePending.textContent = 'Submitted';
    if (titleProgress) titleProgress.textContent = 'In Progress';
    if (titleResolved) titleResolved.textContent = 'Resolved';
  }
}

// ==========================================
// DASHBOARD CONTROLLER (CRUD)
// ==========================================
async function fetchAndDisplayComplaints(token, currentUser) {
  const tbody = document.getElementById('complaintsTableBody');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; color: var(--text-muted); padding: 2.5rem;">Loading complaints...</td></tr>';

  try {
    const res = await fetch(`${API_URL}/complaints`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (checkUnauthorized(res)) return;
    const result = await res.json();

    if (res.ok && result.status === 'success') {
      allComplaints = result.data.complaints || [];
      updateDashboardRoleUI(currentUser);
      updateDashboardStats(allComplaints);
      renderFeaturedTrackingCard(allComplaints, token);
      renderComplaintsTable(allComplaints, token, currentUser);
      initSearchAndFilter(allComplaints, token, currentUser);
      loadStaffPerformanceSection(token, currentUser);
    } else {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--ink); padding: 2rem;">${result.message || 'Error'}</td></tr>`;
    }
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; color: var(--ink); padding: 2rem;">Backend server disconnected</td></tr>';
  }
}

function renderFeaturedTrackingCard(complaints, token) {
  const container = document.getElementById('featuredTrackingSection');
  if (!container) return;

  if (!complaints || complaints.length === 0) {
    container.style.display = 'none';
    container.innerHTML = '';
    return;
  }

  // Prefer the latest non-rejected active complaint, else the latest complaint
  const featured = complaints.find(c => (c.Status || '').toUpperCase() !== 'REJECTED') || complaints[0];
  const status = (featured.Status || 'PENDING').toUpperCase();
  const statusOrder = { PENDING: 1, ASSIGNED: 2, IN_PROGRESS: 3, RESOLVED: 4, REJECTED: 1 };
  const currentStep = statusOrder[status] || 1;

  let badgeClass = 'badge-pending';
  if (status === 'ASSIGNED') badgeClass = 'badge-assigned';
  if (status === 'IN_PROGRESS') badgeClass = 'badge-in-progress';
  if (status === 'RESOLVED') badgeClass = 'badge-resolved';
  if (status === 'REJECTED') badgeClass = 'badge-rejected';

  const { buildingName, roomLabel } = parseLocationParts(featured);
  const staffInfo = parseStaffParts(featured.assignedStaff);
  const assignedLabel = staffInfo ? `Assigned to ${escapeSafeHtml(staffInfo.shortName)}` : 'Awaiting technician assignment';

  const steps = [
    { num: 1, label: 'Submitted' },
    { num: 2, label: 'Assigned' },
    { num: 3, label: 'In Progress' },
    { num: 4, label: 'Resolved' }
  ];

  const stepperHtml = steps.map(st => {
    const isDone = st.num <= currentStep;
    return `
      <div class="step-node">
        <div class="step-circle ${isDone ? 'done' : 'pending'}">${st.num}</div>
        <span class="step-label ${isDone ? '' : 'pending'}">${st.label}</span>
      </div>
    `;
  }).join('');

  container.style.display = 'flex';
  container.innerHTML = `
    <div class="tracking-card glass">
      <div class="tracking-top">
        <div>
          <div style="font-size: 13px; color: var(--ink-secondary); margin-bottom: 4px;">Latest Ticket #${featured.ComplaintID}</div>
          <h3 class="tracking-title">${escapeSafeHtml(featured.Description || 'Maintenance Request')}</h3>
          <div class="tracking-meta">${escapeSafeHtml(buildingName)} &middot; ${escapeSafeHtml(roomLabel)} &middot; ${assignedLabel}</div>
        </div>
        <span class="badge-glass ${badgeClass}">${formatStatusLabel(status)}</span>
      </div>

      <div class="stepper-track">
        ${stepperHtml}
      </div>
    </div>

    <button type="button" id="btnFeaturedViewDetails" class="btn btn-pill-lg glass">
      <span data-icon="eye" data-icon-size="20"></span>
      <span>View Details</span>
    </button>
  `;

  if (typeof window.hydrateIcons === 'function') {
    window.hydrateIcons(container);
  }

  const btnDetails = document.getElementById('btnFeaturedViewDetails');
  if (btnDetails) {
    btnDetails.addEventListener('click', () => openDetailsModal(featured, token));
  }
}

function updateDashboardStats(complaints) {
  const total = complaints.length;
  const pending = complaints.filter(c => (c.Status || '').toUpperCase() === 'PENDING').length;
  const inProgress = complaints.filter(c => (c.Status || '').toUpperCase() === 'IN_PROGRESS' || (c.Status || '').toUpperCase() === 'ASSIGNED').length;
  const resolved = complaints.filter(c => (c.Status || '').toUpperCase() === 'RESOLVED').length;

  const elTotal = document.getElementById('statTotal');
  const elPending = document.getElementById('statPending');
  const elProgress = document.getElementById('statInProgress');
  const elResolved = document.getElementById('statResolved');

  if (elTotal) elTotal.textContent = total;
  if (elPending) elPending.textContent = pending;
  if (elProgress) elProgress.textContent = inProgress;
  if (elResolved) elResolved.textContent = resolved;

  const cAll = document.getElementById('countAll');
  const cPend = document.getElementById('countPending');
  const cProg = document.getElementById('countInProgress');
  const cRes = document.getElementById('countResolved');

  if (cAll) cAll.textContent = total;
  if (cPend) cPend.textContent = pending;
  if (cProg) cProg.textContent = inProgress;
  if (cRes) cRes.textContent = resolved;
}

let currentFilteredComplaints = [];
let currentDashboardPage = 1;
const DASHBOARD_PAGE_SIZE = 4;

function parseLocationParts(c) {
  if (!c || !c.room) {
    return { buildingName: 'Main Campus', roomLabel: `Room #${c ? c.RoomID : ''}` };
  }
  const buildingName = (c.room.building && c.room.building.Name)
    ? c.room.building.Name.replace(/\s*\(7 Floors\)/i, '')
    : 'Main Campus';
  const rawRoom = (c.room.RoomNumber || '').replace(/\s*—\s*/g, ' · ');
  return { buildingName, roomLabel: rawRoom };
}

function parseStaffParts(staff) {
  if (!staff || !staff.Name) return null;
  const fullName = String(staff.Name).trim();
  const parenMatch = fullName.match(/^([^(]+)\(([^)]+)\)$/);
  const shortName = parenMatch ? parenMatch[1].trim() : fullName;
  const roleSubtitle = parenMatch ? parenMatch[2].trim() : '';
  const initial = shortName.charAt(0).toUpperCase() || 'S';
  return { initial, shortName, roleSubtitle };
}

function formatPriorityDisplay(priority) {
  const p = (priority || 'MEDIUM').toUpperCase();
  const map = {
    URGENT: { cls: 'urgent', label: 'Urgent' },
    HIGH: { cls: 'high', label: 'High' },
    MEDIUM: { cls: 'medium', label: 'Medium' },
    LOW: { cls: 'low', label: 'Low' }
  };
  return map[p] || map.MEDIUM;
}

function formatStatusLabel(status) {
  const s = (status || 'PENDING').toUpperCase();
  const labels = {
    PENDING: 'Submitted',
    ASSIGNED: 'Assigned',
    IN_PROGRESS: 'In Progress',
    RESOLVED: 'Resolved',
    REJECTED: 'Rejected'
  };
  return labels[s] || s;
}

function formatSubmittedParts(createdAt) {
  if (!createdAt) return { dateStr: 'N/A', timeStr: '', fullStr: 'N/A' };
  const d = new Date(createdAt);
  const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const timeStr = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return { dateStr, timeStr, fullStr: `${dateStr}, ${timeStr}` };
}

function buildComplaintActionButtons(c, role, isCard = false) {
  const status = (c.Status || 'PENDING').toUpperCase();
  const mainCls = isCard ? 'btn-table-action btn-card-main' : 'btn-table-action';

  if (role === 'ADMIN') {
    return `
      <button type="button" class="${mainCls} primary btn-assign-ticket" data-id="${c.ComplaintID}" title="Manage Ticket &amp; Update Status">${iconSvg('zap', 14)} <span>Manage</span></button>
      <button type="button" class="btn-icon-only btn-view-ticket" data-id="${c.ComplaintID}" title="View Details &amp; Audit Trail">${iconSvg('eye', 15)}</button>
      <button type="button" class="btn-icon-only danger btn-delete-ticket" data-id="${c.ComplaintID}" title="Delete Ticket">${iconSvg('trash', 15)}</button>
    `;
  }

  if (role === 'STAFF') {
    return `
      <button type="button" class="${mainCls} primary btn-status-ticket" data-id="${c.ComplaintID}" title="Update Work Order Status">${iconSvg('wrench', 14)} <span>Status</span></button>
      <button type="button" class="${isCard ? 'btn-table-action' : 'btn-icon-only'} btn-view-ticket" data-id="${c.ComplaintID}" title="View Details &amp; Audit Trail">${iconSvg('eye', 15)}${isCard ? ' <span>View</span>' : ''}</button>
    `;
  }

  // Student
  if (status === 'PENDING') {
    return `
      <button type="button" class="${mainCls} btn-view-ticket" data-id="${c.ComplaintID}" title="View Progress">${iconSvg('eye', 15)} <span>View</span></button>
      <button type="button" class="btn-icon-only btn-edit-ticket" data-id="${c.ComplaintID}" title="Edit Ticket Details">${iconSvg('pencil', 15)}</button>
      <button type="button" class="btn-icon-only danger btn-delete-ticket" data-id="${c.ComplaintID}" title="Cancel Ticket">${iconSvg('trash', 15)}</button>
    `;
  }

  return `
    <button type="button" class="${mainCls} btn-view-ticket" data-id="${c.ComplaintID}" title="View Progress">${iconSvg('eye', 15)} <span>View</span></button>
  `;
}

function bindComplaintActionListeners(container, token, currentUser) {
  if (!container) return;

  container.querySelectorAll('.ticket-link-id').forEach(link => {
    link.addEventListener('click', () => {
      const id = Number(link.getAttribute('data-id'));
      const item = allComplaints.find(c => c.ComplaintID === id);
      if (item) openDetailsModal(item, token);
    });
  });

  container.querySelectorAll('.btn-view-ticket').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-id'));
      const item = allComplaints.find(c => c.ComplaintID === id);
      if (item) openDetailsModal(item, token);
    });
  });

  container.querySelectorAll('.btn-assign-ticket').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-id'));
      const item = allComplaints.find(c => c.ComplaintID === id);
      if (item) openAssignModal(item, token);
    });
  });

  container.querySelectorAll('.btn-status-ticket').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-id'));
      const item = allComplaints.find(c => c.ComplaintID === id);
      if (item) openStatusModal(item, token);
    });
  });

  container.querySelectorAll('.btn-edit-ticket').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-id'));
      const item = allComplaints.find(c => c.ComplaintID === id);
      if (item) openEditModal(item);
    });
  });

  container.querySelectorAll('.btn-delete-ticket').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-id'));
      if (confirm(`Delete Ticket #${id}? This operation cannot be undone.`)) {
        await executeDeleteComplaint(id, token, currentUser);
      }
    });
  });
}

function initSearchAndFilter(complaints, token, currentUser) {
  const searchInput = document.getElementById('complaintSearchInput');
  const pills = document.querySelectorAll('.filter-pill');
  const btnPrev = document.getElementById('btnPrevPage');
  const btnNext = document.getElementById('btnNextPage');
  let currentFilter = 'ALL';

  function applyFilter(resetPage = true) {
    if (resetPage) currentDashboardPage = 1;
    const q = (searchInput ? searchInput.value : '').toLowerCase().trim();

    const filtered = complaints.filter(c => {
      const status = (c.Status || '').toUpperCase();
      const matchesFilter = (currentFilter === 'ALL') ||
        (currentFilter === 'PENDING' && status === 'PENDING') ||
        (currentFilter === 'IN_PROGRESS' && (status === 'IN_PROGRESS' || status === 'ASSIGNED')) ||
        (currentFilter === 'RESOLVED' && status === 'RESOLVED');

      if (!matchesFilter) return false;
      if (!q) return true;

      const roomName = c.room ? `${c.room.building ? c.room.building.Name : ''} ${c.room.RoomNumber}`.toLowerCase() : '';
      const catName = c.category ? c.category.Name.toLowerCase() : '';
      const desc = (c.Description || '').toLowerCase();
      const id = String(c.ComplaintID);

      return roomName.includes(q) || catName.includes(q) || desc.includes(q) || id.includes(q);
    });

    renderComplaintsTable(filtered, token, currentUser);
  }

  if (searchInput && !searchInput.dataset.bound) {
    searchInput.dataset.bound = '1';
    searchInput.addEventListener('input', () => applyFilter(true));
  }

  pills.forEach(pill => {
    if (!pill.dataset.bound) {
      pill.dataset.bound = '1';
      pill.addEventListener('click', () => {
        pills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        currentFilter = pill.getAttribute('data-filter');
        applyFilter(true);
      });
    }
  });

  if (btnPrev && !btnPrev.dataset.bound) {
    btnPrev.dataset.bound = '1';
    btnPrev.addEventListener('click', () => {
      if (currentDashboardPage > 1) {
        currentDashboardPage -= 1;
        renderComplaintsTable(currentFilteredComplaints, token, currentUser);
      }
    });
  }

  if (btnNext && !btnNext.dataset.bound) {
    btnNext.dataset.bound = '1';
    btnNext.addEventListener('click', () => {
      const totalPages = Math.max(1, Math.ceil(currentFilteredComplaints.length / DASHBOARD_PAGE_SIZE));
      if (currentDashboardPage < totalPages) {
        currentDashboardPage += 1;
        renderComplaintsTable(currentFilteredComplaints, token, currentUser);
      }
    });
  }
}

function renderComplaintsTable(complaints, token, currentUser) {
  const tbody = document.getElementById('complaintsTableBody');
  const cardsGrid = document.getElementById('complaintsCardsGrid');
  const paginationBar = document.getElementById('complaintsPaginationBar');
  const showingEl = document.getElementById('paginationShowingText');
  const pageLabelEl = document.getElementById('paginationPageLabel');
  const btnPrev = document.getElementById('btnPrevPage');
  const btnNext = document.getElementById('btnNextPage');

  if (!tbody) return;

  currentFilteredComplaints = complaints || [];
  const role = (currentUser && currentUser.role ? currentUser.role : 'STUDENT').toUpperCase();

  if (currentFilteredComplaints.length === 0) {
    const emptyHtml = `
      <div style="text-align: center; color: var(--text-muted); padding: 3rem;">
        <div style="margin-bottom: 0.75rem; color: var(--text-dim);">${iconSvg('inbox', 36)}</div>
        <p>No maintenance reports found.</p>
        <a href="new-complaint.html" class="btn btn-outline btn-sm" style="margin-top: 10px;">${iconSvg('plusCircle', 15)} Create Report</a>
      </div>
    `;
    tbody.innerHTML = `<tr><td colspan="8">${emptyHtml}</td></tr>`;
    if (cardsGrid) cardsGrid.innerHTML = `<div class="complaint-card" style="grid-column: 1 / -1;">${emptyHtml}</div>`;
    if (paginationBar) paginationBar.style.display = 'none';
    return;
  }

  const totalCount = currentFilteredComplaints.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / DASHBOARD_PAGE_SIZE));
  if (currentDashboardPage > totalPages) currentDashboardPage = totalPages;

  const startIdx = (currentDashboardPage - 1) * DASHBOARD_PAGE_SIZE;
  const pagedItems = currentFilteredComplaints.slice(startIdx, startIdx + DASHBOARD_PAGE_SIZE);

  // 1. Desktop Table Rows (PDF Page 1)
  tbody.innerHTML = pagedItems.map(c => {
    const status = (c.Status || 'PENDING').toUpperCase();
    let badgeClass = 'badge-pending';
    if (status === 'ASSIGNED') badgeClass = 'badge-assigned';
    if (status === 'IN_PROGRESS') badgeClass = 'badge-in-progress';
    if (status === 'RESOLVED') badgeClass = 'badge-resolved';
    if (status === 'REJECTED') badgeClass = 'badge-rejected';

    const { buildingName, roomLabel } = parseLocationParts(c);
    const category = c.category ? c.category.Name : 'General';
    const prio = formatPriorityDisplay(c.Priority);
    const dt = formatSubmittedParts(c.CreatedAt);
    const staffInfo = parseStaffParts(c.assignedStaff);
    const descText = c.Description || 'No description provided';

    const assignedHtml = staffInfo
      ? `
        <div class="staff-assignee-cell">
          <div class="staff-avatar-circle">${escapeSafeHtml(staffInfo.initial)}</div>
          <div class="cell-stack">
            <span class="cell-primary" style="font-size: 0.85rem;">${escapeSafeHtml(staffInfo.shortName)}</span>
            ${staffInfo.roleSubtitle ? `<span class="cell-secondary">${escapeSafeHtml(staffInfo.roleSubtitle)}</span>` : ''}
          </div>
        </div>
      `
      : `<span style="color: var(--text-dim); font-size: 0.82rem;">Unassigned</span>`;

    return `
      <tr>
        <td>
          <a href="javascript:void(0)" class="ticket-link-id mono" data-id="${c.ComplaintID}" style="font-weight: 600; color: var(--ink-secondary); text-decoration: none;">
            #${c.ComplaintID}
          </a>
        </td>
        <td>
          <div class="cell-stack">
            <span class="cell-primary cell-issue-title" title="${escapeSafeHtml(descText)}">${escapeSafeHtml(descText)}</span>
            <span class="cell-secondary">${escapeSafeHtml(category)}</span>
          </div>
        </td>
        <td>
          <div class="cell-stack">
            <span class="cell-primary">${escapeSafeHtml(buildingName)}</span>
            <span class="cell-secondary">${escapeSafeHtml(roomLabel)}</span>
          </div>
        </td>
        <td>
          <span class="priority-chip">${prio.label}</span>
        </td>
        <td><span class="badge-glass ${badgeClass}">${formatStatusLabel(status)}</span></td>
        <td>${assignedHtml}</td>
        <td>
          <div class="cell-stack">
            <span style="color: var(--ink); font-size: 14px; font-weight: 500;">${dt.dateStr}</span>
            <span class="cell-secondary mono">${dt.timeStr}</span>
          </div>
        </td>
        <td>
          <div class="table-actions-row">
            ${buildComplaintActionButtons(c, role, false)}
          </div>
        </td>
      </tr>
    `;
  }).join('');

  // 2. Tablet & Mobile Cards Grid (PDF Pages 2 & 3)
  if (cardsGrid) {
    cardsGrid.innerHTML = pagedItems.map(c => {
      const status = (c.Status || 'PENDING').toUpperCase();
      let badgeClass = 'badge-pending';
      if (status === 'ASSIGNED') badgeClass = 'badge-assigned';
      if (status === 'IN_PROGRESS') badgeClass = 'badge-in-progress';
      if (status === 'RESOLVED') badgeClass = 'badge-resolved';
      if (status === 'REJECTED') badgeClass = 'badge-rejected';

      const { buildingName, roomLabel } = parseLocationParts(c);
      const category = c.category ? c.category.Name : 'General';
      const prio = formatPriorityDisplay(c.Priority);
      const dt = formatSubmittedParts(c.CreatedAt);
      const staffInfo = parseStaffParts(c.assignedStaff);
      const assigneeShort = staffInfo ? staffInfo.shortName : 'Unassigned';
      const descText = c.Description || 'No description provided';

      return `
        <article class="complaint-card">
          <div class="complaint-card-top">
            <a href="javascript:void(0)" class="ticket-link-id complaint-card-id-cat mono" data-id="${c.ComplaintID}" style="text-decoration: none;">
              #${c.ComplaintID} &middot; ${escapeSafeHtml(category)}
            </a>
            <span class="badge-glass ${badgeClass}">${formatStatusLabel(status)}</span>
          </div>

          <div class="complaint-card-title">${escapeSafeHtml(descText)}</div>

          <div class="complaint-card-loc">
            <div>${escapeSafeHtml(buildingName)}</div>
            <div>${escapeSafeHtml(roomLabel)}</div>
          </div>

          <div class="complaint-card-meta">
            <span class="priority-chip">${prio.label}</span>
            <span>${escapeSafeHtml(assigneeShort)}</span>
            <span class="mono">${dt.fullStr}</span>
          </div>

          <div class="complaint-card-actions">
            ${buildComplaintActionButtons(c, role, true)}
          </div>
        </article>
      `;
    }).join('');
  }

  // 3. Pagination Footer
  if (paginationBar) {
    paginationBar.style.display = 'flex';
    if (showingEl) {
      showingEl.textContent = `Showing ${pagedItems.length} of ${totalCount} report${totalCount === 1 ? '' : 's'}`;
    }
    if (pageLabelEl) {
      pageLabelEl.textContent = `Page ${currentDashboardPage} of ${totalPages}`;
    }
    if (btnPrev) btnPrev.disabled = currentDashboardPage <= 1;
    if (btnNext) btnNext.disabled = currentDashboardPage >= totalPages;
  }

  bindComplaintActionListeners(tbody, token, currentUser);
  bindComplaintActionListeners(cardsGrid, token, currentUser);
}

function initEditModal(token, currentUser) {
  const modal = document.getElementById('editModal');
  const btnClose = document.getElementById('btnModalClose');
  const btnCancel = document.getElementById('btnModalCancel');
  const form = document.getElementById('editComplaintForm');

  if (!modal) return;

  function closeModal() {
    modal.classList.remove('active');
  }

  if (btnClose) btnClose.addEventListener('click', closeModal);
  if (btnCancel) btnCancel.addEventListener('click', closeModal);

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('editComplaintId').value;
      const description = document.getElementById('editDescription').value.trim();
      const priority = document.getElementById('editPriority').value;

      try {
        const res = await fetch(`${API_URL}/complaints/${id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ description, priority })
        });
        if (checkUnauthorized(res)) return;
        const result = await res.json();

        if (res.ok && result.status === 'success') {
          showToast(`Ticket #${id} updated successfully!`, 'success');
          closeModal();
          await fetchAndDisplayComplaints(token, currentUser);
        } else {
          showToast(result.message || 'Update failed.', 'error');
        }
      } catch (err) {
        showToast('Server error while saving changes.', 'error');
      }
    });
  }
}

function openEditModal(c) {
  const modal = document.getElementById('editModal');
  document.getElementById('editComplaintId').value = c.ComplaintID;
  const roomName = c.room ? `${c.room.building ? c.room.building.Name + ' — ' : ''}${c.room.RoomNumber}` : `Room #${c.RoomID}`;
  const catName = c.category ? c.category.Name : 'General';
  document.getElementById('editComplaintMeta').textContent = `Ticket #${c.ComplaintID} | ${roomName} | ${catName}`;
  document.getElementById('editDescription').value = c.Description || '';
  document.getElementById('editPriority').value = (c.Priority || 'MEDIUM').toUpperCase();

  modal.classList.add('active');
}

async function executeDeleteComplaint(id, token, currentUser) {
  try {
    const res = await fetch(`${API_URL}/complaints/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (checkUnauthorized(res)) return;
    const result = await res.json();

    if (res.ok && result.status === 'success') {
      showToast(`Ticket #${id} deleted successfully.`, 'success');
      await fetchAndDisplayComplaints(token, currentUser);
    } else {
      showToast(result.message || 'Deletion failed.', 'error');
    }
  } catch (err) {
    showToast('Failed to delete ticket.', 'error');
  }
}

// ==========================================
// TICKET DETAILS & VISUAL AUDIT TIMELINE MODAL
// ==========================================
function initDetailsModal() {
  const modal = document.getElementById('detailsModal');
  const btnClose = document.getElementById('btnDetailsModalClose');
  const btnDismiss = document.getElementById('btnDetailsModalDismiss');

  if (!modal) return;

  function closeModal() {
    modal.classList.remove('active');
  }

  if (btnClose) btnClose.addEventListener('click', closeModal);
  if (btnDismiss) btnDismiss.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
}

function openDetailsModal(c, token) {
  const modal = document.getElementById('detailsModal');
  if (!modal) return;

  // Title & Status Badges
  const titleEl = document.getElementById('detailsModalTitle');
  const statusBadge = document.getElementById('detailsStatusBadge');
  const priorityBadge = document.getElementById('detailsPriorityBadge');

  if (titleEl) titleEl.textContent = `Ticket #${c.ComplaintID}`;

  const status = (c.Status || 'PENDING').toUpperCase();
  let badgeClass = 'badge-pending';
  if (status === 'ASSIGNED') badgeClass = 'badge-assigned';
  if (status === 'IN_PROGRESS') badgeClass = 'badge-in-progress';
  if (status === 'RESOLVED') badgeClass = 'badge-resolved';
  if (status === 'REJECTED') badgeClass = 'badge-rejected';

  if (statusBadge) {
    statusBadge.textContent = formatStatusLabel(status);
    statusBadge.className = `badge-glass ${badgeClass}`;
  }

  if (priorityBadge) {
    priorityBadge.textContent = formatPriorityDisplay(c.Priority).label;
    priorityBadge.className = 'priority-chip';
  }

  // Info Cards
  const location = c.room ? `${c.room.building ? c.room.building.Name + ' — ' : ''}Room ${c.room.RoomNumber}` : `Room #${c.RoomID}`;
  const category = c.category ? c.category.Name : 'General';
  const requester = c.student ? `${c.student.Name} (${c.student.Email})` : (c.UserID ? `User #${c.UserID}` : 'Student');
  const assigned = c.assignedStaff ? `${c.assignedStaff.Name} (${c.assignedStaff.Email})` : 'Unassigned';

  const locEl = document.getElementById('detailsLocation');
  const catEl = document.getElementById('detailsCategory');
  const reqEl = document.getElementById('detailsRequester');
  const staffEl = document.getElementById('detailsAssignedStaff');
  const descEl = document.getElementById('detailsDescription');

  if (locEl) locEl.textContent = location;
  if (catEl) catEl.textContent = category;
  if (reqEl) reqEl.textContent = requester;
  if (staffEl) staffEl.textContent = assigned;
  if (descEl) descEl.textContent = c.Description || 'No description provided.';

  // Evidence URL link (No <img> tag)
  const photoWrap = document.getElementById('detailsPhotoWrap');
  const photoLink = document.getElementById('detailsPhotoLink');

  if (photoWrap && photoLink) {
    if (c.PhotoURL) {
      photoLink.href = c.PhotoURL;
      photoWrap.style.display = 'block';
    } else {
      photoWrap.style.display = 'none';
    }
  }

  // Render Status Activity Timeline
  function renderTimeline(logs) {
    const timelineEl = document.getElementById('detailsTimeline');
    const countEl = document.getElementById('detailsLogCount');
    if (!timelineEl) return;

    if (!logs || logs.length === 0) {
      timelineEl.innerHTML = `
        <div style="color: var(--text-dim); padding: 1rem; text-align: center; font-size: 0.9rem;">
          No status activity or transitions recorded yet.
        </div>
      `;
      if (countEl) countEl.textContent = '0 updates';
      return;
    }

    if (countEl) countEl.textContent = `${logs.length} update${logs.length > 1 ? 's' : ''}`;

    // Sort ascending by time
    const sortedLogs = [...logs].sort((a, b) => new Date(a.CreatedAt || 0) - new Date(b.CreatedAt || 0));

    timelineEl.innerHTML = sortedLogs.map(log => {
      const logStatus = (log.NewStatus || 'UPDATE').toUpperCase();
      let logBadge = 'badge-pending';
      let dotType = 'pending';

      if (logStatus === 'ASSIGNED') { logBadge = 'badge-assigned'; dotType = 'assigned'; }
      if (logStatus === 'IN_PROGRESS') { logBadge = 'badge-in-progress'; dotType = 'in_progress'; }
      if (logStatus === 'RESOLVED') { logBadge = 'badge-resolved'; dotType = 'resolved'; }
      if (logStatus === 'REJECTED') { logBadge = 'badge-rejected'; dotType = 'rejected'; }

      const timeStr = log.CreatedAt
        ? new Date(log.CreatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
        : 'Timestamp not recorded';

      const actorName = log.updatedByUser ? `${log.updatedByUser.Name}` : 'System / Dispatcher';
      const actorRole = log.updatedByUser && log.updatedByUser.Role ? `[${log.updatedByUser.Role}]` : '';

      return `
        <div class="timeline-item">
          <div class="timeline-dot ${dotType}"></div>
          <div class="timeline-content">
            <div class="timeline-header">
              <span class="badge-glass ${logBadge}">${logStatus}</span>
              <span class="timeline-time">${timeStr}</span>
            </div>
            <div class="timeline-actor">${iconSvg('user', 13)} ${actorName} <span style="opacity: 0.8; font-weight: 500;">${actorRole}</span></div>
            ${log.Note ? `<div class="timeline-note">"${log.Note}"</div>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  // Initial render from in-memory complaint object
  renderTimeline(c.statusLogs || []);

  // Fetch fresh ticket data from server to guarantee complete status log history
  if (token) {
    fetch(`${API_URL}/complaints/${c.ComplaintID}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(res => {
        if (res.status === 'success' && res.data && res.data.complaint && res.data.complaint.statusLogs) {
          renderTimeline(res.data.complaint.statusLogs);
        }
      })
      .catch(() => { });
  }

  modal.classList.add('active');
}

// ==========================================
// ADMIN DISPATCH / ASSIGN MODAL
// ==========================================
let cachedStaffList = null;

function initAssignModal(token, currentUser) {
  const modal = document.getElementById('assignModal');
  const btnClose = document.getElementById('btnAssignModalClose');
  const btnCancel = document.getElementById('btnAssignModalCancel');
  const form = document.getElementById('assignComplaintForm');

  if (!modal) return;

  function closeModal() {
    modal.classList.remove('active');
  }

  if (btnClose) btnClose.addEventListener('click', closeModal);
  if (btnCancel) btnCancel.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('assignComplaintId').value;
      const statusSelect = document.getElementById('assignStatus');
      const status = statusSelect ? statusSelect.value : 'ASSIGNED';
      const staffSelect = document.getElementById('assignStaffSelect');
      const assignedStaffId = staffSelect && staffSelect.value ? Number(staffSelect.value) : null;
      const note = document.getElementById('assignNote').value.trim();

      const saveBtn = document.getElementById('btnSaveAssign');
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = 'Updating...';
      }

      try {
        const res = await fetch(`${API_URL}/complaints/admin/${id}/status`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ status, assignedStaffId, note })
        });

        if (checkUnauthorized(res)) return;
        const result = await res.json();

        if (res.ok && result.status === 'success') {
          showToast(`Ticket #${id} updated to ${status}!`, 'success');
          closeModal();
          await fetchAndDisplayComplaints(token, currentUser);
        } else {
          showToast(result.message || 'Update failed.', 'error');
        }
      } catch (err) {
        showToast('Server error during ticket update.', 'error');
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.innerHTML = `${iconSvg('save', 16)} <span>Save &amp; Apply Updates</span>`;
        }
      }
    });
  }
}

async function openAssignModal(c, token) {
  const modal = document.getElementById('assignModal');
  if (!modal) return;

  document.getElementById('assignComplaintId').value = c.ComplaintID;

  const roomName = c.room ? `${c.room.building ? c.room.building.Name + ' — ' : ''}Room ${c.room.RoomNumber}` : `Room #${c.RoomID}`;
  const catName = c.category ? c.category.Name : 'General';
  document.getElementById('assignComplaintMeta').textContent = `Ticket #${c.ComplaintID} | ${roomName} | ${catName}`;

  const priorityEl = document.getElementById('assignComplaintPriority');
  if (priorityEl) {
    priorityEl.textContent = (c.Priority || 'MEDIUM').toUpperCase();
  }

  const statusSelect = document.getElementById('assignStatus');
  if (statusSelect) {
    statusSelect.value = (c.Status || 'PENDING').toUpperCase();
  }

  document.getElementById('assignNote').value = '';

  const select = document.getElementById('assignStaffSelect');
  select.innerHTML = '<option value="">Loading technicians...</option>';

  async function populateStaffOptions(staffMembers) {
    const list = staffMembers || [];
    select.innerHTML = '<option value="">-- Leave Unassigned --</option>' +
      list.map(s => `
        <option value="${s.UserID}" ${c.AssignedStaffID === s.UserID ? 'selected' : ''}>
          ${s.Name} (${s.Email})
        </option>
      `).join('');
  }

  if (cachedStaffList) {
    populateStaffOptions(cachedStaffList);
  } else {
    try {
      const res = await fetch(`${API_URL}/complaints/staff-list`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.status === 'success' && data.data && data.data.staff) {
        cachedStaffList = data.data.staff;
        populateStaffOptions(cachedStaffList);
      } else {
        select.innerHTML = '<option value="">-- Leave Unassigned --</option>';
      }
    } catch (err) {
      select.innerHTML = '<option value="">-- Leave Unassigned --</option>';
    }
  }

  modal.classList.add('active');
}

// ==========================================
// STAFF WORK ORDER STATUS UPDATE MODAL
// ==========================================
function initStatusModal(token, currentUser) {
  const modal = document.getElementById('statusModal');
  const btnClose = document.getElementById('btnStatusModalClose');
  const btnCancel = document.getElementById('btnStatusModalCancel');
  const form = document.getElementById('statusComplaintForm');

  if (!modal) return;

  function closeModal() {
    modal.classList.remove('active');
  }

  if (btnClose) btnClose.addEventListener('click', closeModal);
  if (btnCancel) btnCancel.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('statusComplaintId').value;
      const status = document.getElementById('statusNewState').value;
      const note = document.getElementById('statusNote').value.trim();

      if (!note) {
        showToast('Please provide a brief technician note regarding actions taken.', 'error');
        return;
      }

      const saveBtn = document.getElementById('btnSaveStatus');
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving...';
      }

      try {
        const res = await fetch(`${API_URL}/complaints/staff/${id}/status`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ status, note })
        });

        if (checkUnauthorized(res)) return;
        const result = await res.json();

        if (res.ok && result.status === 'success') {
          showToast(`Ticket #${id} updated to ${status}!`, 'success');
          closeModal();
          await fetchAndDisplayComplaints(token, currentUser);
        } else {
          showToast(result.message || 'Status update failed.', 'error');
        }
      } catch (err) {
        showToast('Server error during status update.', 'error');
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.innerHTML = `${iconSvg('save', 16)} <span>Save Update &amp; Log Activity</span>`;
        }
      }
    });
  }
}

function openStatusModal(c, token) {
  const modal = document.getElementById('statusModal');
  if (!modal) return;

  document.getElementById('statusComplaintId').value = c.ComplaintID;
  const roomName = c.room ? `${c.room.building ? c.room.building.Name + ' — ' : ''}Room ${c.room.RoomNumber}` : `Room #${c.RoomID}`;
  document.getElementById('statusComplaintMeta').textContent = `Ticket #${c.ComplaintID} | ${roomName} — "${(c.Description || '').substring(0, 50)}..."`;

  // Default selection based on current ticket state
  const stateSelect = document.getElementById('statusNewState');
  if (c.Status === 'PENDING' || c.Status === 'ASSIGNED') {
    stateSelect.value = 'IN_PROGRESS';
  } else if (c.Status === 'IN_PROGRESS') {
    stateSelect.value = 'RESOLVED';
  } else {
    stateSelect.value = c.Status || 'IN_PROGRESS';
  }

  document.getElementById('statusNote').value = '';

  modal.classList.add('active');
}

// ==========================================
// EXPORT COMPLAINTS TO CSV
// ==========================================
function initExportCSV() {
  const btnExport = document.getElementById('btnExportCSV');
  if (!btnExport) return;

  btnExport.addEventListener('click', () => {
    if (!allComplaints || allComplaints.length === 0) {
      showToast('No maintenance reports available to export.', 'error');
      return;
    }

    try {
      const headers = ['Ticket ID', 'Category', 'Location', 'Issue Details', 'Priority', 'Status', 'Assigned Staff', 'Submitted At'];

      const escapeCSV = (str) => {
        if (str === null || str === undefined) return '""';
        return `"${String(str).replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
      };

      const rows = allComplaints.map(c => {
        const id = c.ComplaintID;
        const cat = c.category ? c.category.Name : 'General';
        const loc = c.room ? `${c.room.building ? c.room.building.Name + ' - ' : ''}Room ${c.room.RoomNumber}` : `Room #${c.RoomID}`;
        const desc = c.Description || '';
        const priority = c.Priority || 'MEDIUM';
        const status = c.Status || 'PENDING';
        const staff = c.assignedStaff ? `${c.assignedStaff.Name} (${c.assignedStaff.Email})` : 'Unassigned';
        const date = c.CreatedAt ? new Date(c.CreatedAt).toISOString() : 'N/A';

        return [
          id,
          escapeCSV(cat),
          escapeCSV(loc),
          escapeCSV(desc),
          escapeCSV(priority),
          escapeCSV(status),
          escapeCSV(staff),
          escapeCSV(date)
        ].join(',');
      });

      const csvString = [headers.join(','), ...rows].join('\r\n');
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const downloadLink = document.createElement('a');
      downloadLink.href = url;
      const dateTag = new Date().toISOString().split('T')[0];
      downloadLink.download = `Campus_Maintenance_Reports_${dateTag}.csv`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
      URL.revokeObjectURL(url);

      showToast(`Exported ${allComplaints.length} tickets to CSV.`, 'success');
    } catch (err) {
      console.error('Export error:', err);
      showToast('Failed to export CSV.', 'error');
    }
  });
}

// ==========================================
// STAFF TIER LIST (ADMIN) & PERSONAL LEVEL PROFILE (STAFF)
// Strictly blocked from Student UI
// ==========================================
function escapeSafeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function loadStaffPerformanceSection(token, currentUser) {
  const section = document.getElementById('staffPerformanceSection');
  if (!section) return;

  const role = (currentUser && currentUser.role ? currentUser.role : 'STUDENT').toUpperCase();

  // Strictly hide and do NOT fetch for Students
  if (role !== 'ADMIN' && role !== 'STAFF') {
    section.style.display = 'none';
    section.innerHTML = '';
    return;
  }

  section.style.display = 'block';

  if (role === 'ADMIN') {
    try {
      const res = await fetch(`${API_URL}/complaints/admin/staff-tiers`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (checkUnauthorized(res)) return;
      const result = await res.json();
      if (res.ok && result.status === 'success' && result.data) {
        renderAdminStaffTierList(section, result.data);
      }
    } catch (err) {
      console.error('Failed to load staff tier list:', err);
    }
  } else if (role === 'STAFF') {
    try {
      const res = await fetch(`${API_URL}/complaints/staff/my-performance`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (checkUnauthorized(res)) return;
      const result = await res.json();
      if (res.ok && result.status === 'success' && result.data) {
        renderStaffPersonalPerformance(section, result.data);
      }
    } catch (err) {
      console.error('Failed to load staff performance profile:', err);
    }
  }
}

function renderAdminStaffTierList(section, data) {
  const staffTiers = data.staffTiers || [];
  const tierDefs = data.tierDefinitions || [];

  const legendHtml = tierDefs.map(def => {
    const label = def.nextTierAt === null ? `${def.minResolved}+` : `${def.minResolved}-${def.nextTierAt - 1}`;
    const iconName = getTierIconName(def.tier);
    return `<span class="tier-legend-chip">${iconSvg(iconName, 13)} Tier ${escapeSafeHtml(def.tier)} (Lv.${def.level}): ${label} solved</span>`;
  }).join('');

  const cardsHtml = staffTiers.length === 0
    ? '<p style="color: var(--text-muted); font-size: 0.9rem;">No maintenance staff accounts found.</p>'
    : staffTiers.map(s => {
      const tier = s.tierInfo || {};
      const tierIconName = getTierIconName(tier.tier);
      const nextHint = tier.nextTierAt !== null
        ? `${tier.remainingToNext} more to Tier ${tier.level === 1 ? 'C' : tier.level === 2 ? 'B' : tier.level === 3 ? 'A' : 'S'} (Lv.${tier.level + 1})`
        : 'Max Performance Tier Reached';

      return `
          <div class="tier-row-card">
            <div class="tier-card-top">
              <div class="tier-staff-identity">
                <div class="tier-rank-circle">#${s.rank}</div>
                <div style="min-width: 0;">
                  <div class="tier-staff-name" title="${escapeSafeHtml(s.name)}">${escapeSafeHtml(s.name)}</div>
                  <div class="tier-staff-meta">${escapeSafeHtml(s.email)} &bull; ${escapeSafeHtml(s.phone)}</div>
                </div>
              </div>
              <span class="tier-badge ${escapeSafeHtml(tier.badgeClass || 'tier-d')}">
                ${iconSvg(tierIconName, 13)} Tier ${escapeSafeHtml(tier.tier || 'D')} &bull; Lv.${tier.level || 1}
              </span>
            </div>

            <div style="font-size: 0.8rem; font-weight: 600; color: var(--text-secondary);">
              ${escapeSafeHtml(tier.title || 'Technician')}
            </div>

            <div class="tier-progress-wrap">
              <div class="tier-progress-label">
                <span>Level Progress</span>
                <span>${escapeSafeHtml(nextHint)}</span>
              </div>
              <div class="tier-progress-track">
                <div class="tier-progress-fill" style="width: ${Number(tier.progressPercent) || 0}%;"></div>
              </div>
            </div>

            <div class="tier-metrics-row">
              <span class="tier-solved-highlight">${iconSvg('checkCircle', 14)} ${s.resolvedCount} Solved</span>
              <span style="color: var(--text-muted); display: inline-flex; align-items: center; gap: 4px;">${iconSvg('wrench', 13)} ${s.activeCount} Active</span>
              <span style="color: var(--text-secondary); font-weight: 600;">${s.completionRate}% Rate</span>
            </div>
          </div>
        `;
    }).join('');

  section.innerHTML = `
    <div class="tier-panel glass">
      <div class="tier-panel-header">
        <div>
          <div class="tier-panel-title">${iconSvg('trophy', 22)} <span>Staff Performance &amp; Tier List</span></div>
          <div class="tier-panel-subtitle">Technician ranking and capability levels calculated from resolved campus work orders (Admin Only).</div>
        </div>
        <div class="tier-legend-bar">${legendHtml}</div>
      </div>
      <div class="tier-list-grid">
        ${cardsHtml}
      </div>
    </div>
  `;
}

function renderStaffPersonalPerformance(section, data) {
  const p = data.profile;
  if (!p) return;
  const tier = p.tierInfo || {};
  const tierIconName = getTierIconName(tier.tier);

  const nextHint = tier.nextTierAt !== null
    ? `${tier.remainingToNext} more resolved issue${tier.remainingToNext === 1 ? '' : 's'} to reach Level ${tier.level + 1} (${tier.level === 1 ? 'Tier C' : tier.level === 2 ? 'Tier B' : tier.level === 3 ? 'Tier A' : 'Tier S'})`
    : 'Maximum Tier S Master Level Achieved';

  section.innerHTML = `
    <div class="staff-profile-tier-card glass">
      <div class="staff-profile-left">
        <div class="staff-level-emblem">${iconSvg(tierIconName, 26)}</div>
        <div style="min-width: 0; flex: 1;">
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 4px;">
            <span class="tier-badge ${escapeSafeHtml(tier.badgeClass || 'tier-d')}">
              Tier ${escapeSafeHtml(tier.tier || 'D')} &bull; Level ${tier.level || 1} — ${escapeSafeHtml(tier.title || 'Technician')}
            </span>
            <span class="mono" style="font-size: 12px; color: var(--ink-secondary); font-weight: 600;">
              Team Rank #${p.rank} of ${p.totalStaffCount}
            </span>
          </div>
          <h3 style="font-size: 20px; font-weight: 600; color: var(--ink); margin-bottom: 2px;">
            ${escapeSafeHtml(p.name)}
          </h3>
          <div class="mono" style="font-size: 13px; color: var(--ink-secondary); margin-bottom: 10px;">
            ${escapeSafeHtml(p.email)} &bull; ${escapeSafeHtml(p.phone)}
          </div>
          <div class="tier-progress-wrap">
            <div class="tier-progress-label">
              <span>Next Tier Progress</span>
              <span>${escapeSafeHtml(nextHint)}</span>
            </div>
            <div class="tier-progress-track">
              <div class="tier-progress-fill" style="width: ${Number(tier.progressPercent) || 0}%;"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="staff-profile-stats">
        <div class="staff-mini-stat">
          <div class="staff-mini-stat-val">${p.resolvedCount}</div>
          <div class="staff-mini-stat-lbl">Problems Solved</div>
        </div>
        <div class="staff-mini-stat">
          <div class="staff-mini-stat-val">Lv.${tier.level || 1}</div>
          <div class="staff-mini-stat-lbl">Current Level</div>
        </div>
        <div class="staff-mini-stat">
          <div class="staff-mini-stat-val">${p.completionRate}%</div>
          <div class="staff-mini-stat-lbl">Completion Rate</div>
        </div>
      </div>
    </div>
  `;
}
