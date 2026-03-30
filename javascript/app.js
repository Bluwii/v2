/* ═══════════════════════════════════════════
   BARANGAYCONNECT — app.js
   Wired to PHP backend via fetch()
   ═══════════════════════════════════════════ */

/* ── STATE ── */
let currentUser = null;
let reports      = [];          // loaded from api/reports/get.php
let selectedChips = [];

/* ── API BASE ──
   If your XAMPP project folder is named differently, update this. */
const API = '/api';


/* ════════════════════════════════════════════
   INIT — runs after all HTML partials load
   ════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
    bootSession();

    /* Pre-fill datetime picker */
    const dt = document.getElementById('f-datetime');
    if (dt) {
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        dt.value = now.toISOString().slice(0, 16);
    }
});

/* ────────────────────────────────────────────
   bootSession
   Reads sessionStorage (written by login.html).
   If valid → skip landing and open dashboard.
   ──────────────────────────────────────────── */
function bootSession() {
    let auth = null;
    try { auth = JSON.parse(sessionStorage.getItem('bc_auth')); } catch(e) {}

    if (!auth || auth.role !== 'user') {
        /* No session or wrong role → stay on landing */
        return;
    }

    currentUser = auth;
    applyUserToUI();
    fetchReports().then(() => {
        showPage('app');
        switchTab('home');
    });
}

/* ────────────────────────────────────────────
   applyUserToUI
   Push currentUser data into every element
   ──────────────────────────────────────────── */
function applyUserToUI() {
    safeSet('greet-name',   currentUser.name);
    safeSet('user-avatar',  currentUser.initials);
    safeVal('f-name',       currentUser.name);
}

function safeSet(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}
function safeVal(id, val) {
    const el = document.getElementById(id);
    if (el) el.value = val;
}


/* ════════════════════════════════════════════
   AUTH
   ════════════════════════════════════════════ */
function showPage(id, authTab) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('app').classList.remove('active');
    if (id === 'app') {
        document.getElementById('app').classList.add('active');
    } else {
        document.getElementById(id).classList.add('active');
    }
    if (id === 'auth' && authTab) switchAuth(authTab);
}

function switchAuth(tab) {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('on'));
    document.querySelectorAll('.aform').forEach(f => f.classList.remove('on'));
    const tabEl  = document.getElementById('tab-' + tab);
    const formEl = document.getElementById('form-' + tab);
    if (tabEl)  tabEl.classList.add('on');
    if (formEl) formEl.classList.add('on');
}

/* Called by pages/login.html button */
function doLogin() {
    const email = document.getElementById('login-email').value.trim();
    const pass  = document.getElementById('login-pass').value;

    if (!email || !pass) { showToast('Please fill in all fields', 'error'); return; }

    fetch(API + '/auth/login.php', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email, password: pass })
    })
    .then(r => r.json())
    .then(data => {
        if (!data.success) { showToast(data.message || 'Login failed', 'error'); return; }

        /* Admin tried to log in via the resident form → redirect */
        if (data.user.role === 'admin') {
            sessionStorage.setItem('bc_auth', JSON.stringify({
                role: 'admin', id: data.user.id,
                name: data.user.name, email: data.user.email,
                initials: data.user.name.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2)
            }));
            window.location.href = 'admin.html';
            return;
        }

        currentUser = {
            role:     'user',
            id:       data.user.id,
            name:     data.user.name,
            email:    data.user.email,
            initials: data.user.name.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2)
        };
        sessionStorage.setItem('bc_auth', JSON.stringify(currentUser));
        applyUserToUI();
        fetchReports().then(() => {
            showPage('app');
            switchTab('home');
            showToast('Welcome, ' + currentUser.name.split(' ')[0] + '!', 'success');
        });
    })
    .catch(() => showToast('Could not connect to server', 'error'));
}

/* Called by pages/register.html button */
function doRegister() {
    const fname = document.getElementById('reg-fname').value.trim();
    const lname = document.getElementById('reg-lname').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const phone = document.getElementById('reg-phone').value.trim();
    const pass  = document.getElementById('reg-pass').value;

    if (!fname || !lname || !email || !phone || !pass) {
        showToast('Please complete all fields', 'error'); return;
    }

    fetch(API + '/auth/register.php', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ first_name: fname, last_name: lname, email, phone, password: pass })
    })
    .then(r => r.json())
    .then(data => {
        if (!data.success) { showToast(data.message || 'Registration failed', 'error'); return; }

        currentUser = {
            role:     'user',
            id:       data.user.id,
            name:     `${fname} ${lname}`,
            email,
            initials: (fname[0] + lname[0]).toUpperCase()
        };
        sessionStorage.setItem('bc_auth', JSON.stringify(currentUser));
        applyUserToUI();
        fetchReports().then(() => {
            showPage('app');
            switchTab('home');
            showToast('Welcome, ' + fname + '!', 'success');
        });
    })
    .catch(() => showToast('Could not connect to server', 'error'));
}

function doLogout() {
    if (!confirm('Sign out of BarangayConnect?')) return;
    fetch(API + '/auth/logout.php', { method: 'POST' }).finally(() => {
        sessionStorage.removeItem('bc_auth');
        currentUser = null;
        reports     = [];
        window.location.href = 'login.html';
    });
}


/* ════════════════════════════════════════════
   TAB NAVIGATION
   ════════════════════════════════════════════ */
function switchTab(tab) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tnav-btn').forEach(b => b.classList.remove('on'));
    document.getElementById('tab-' + tab).classList.add('active');
    document.getElementById('nav-' + tab).classList.add('on');
    if (tab === 'updates') renderUpdates();
    if (tab === 'home')    renderHomeReports();
}


/* ════════════════════════════════════════════
   FETCH REPORTS FROM PHP
   ════════════════════════════════════════════ */
function fetchReports() {
    return fetch(API + '/reports/get.php')
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                reports = data.reports;
                updateStats();
                renderHomeReports();
                renderUpdates();
            }
        })
        .catch(() => {
            /* Server unavailable — keep empty array, show toast */
            showToast('Could not load reports', 'error');
        });
}


/* ════════════════════════════════════════════
   FILE COMPLAINT — CHIP SELECTOR
   ════════════════════════════════════════════ */
function toggleChip(el, label) {
    const idx = selectedChips.indexOf(label);
    if (idx === -1) { selectedChips.push(label); el.classList.add('selected'); }
    else            { selectedChips.splice(idx, 1); el.classList.remove('selected'); }
    refreshSelectionBar();
}

function refreshSelectionBar() {
    const bar   = document.getElementById('selection-bar');
    const count = document.getElementById('selection-count');
    const tags  = document.getElementById('selection-tags');
    if (selectedChips.length === 0) { bar.style.display = 'none'; return; }
    bar.style.display = 'flex';
    count.textContent = selectedChips.length + ' selected';
    tags.innerHTML    = selectedChips.map(s => `<span class="sel-tag">${s}</span>`).join('');
}

function proceedToForm() {
    if (!selectedChips.length) { showToast('Please select at least one category', 'error'); return; }
    document.getElementById('form-cat-label').innerHTML =
        selectedChips.map(s => `<span class="form-cat-badge-item">${s}</span>`).join('');
    document.getElementById('cat-view').style.display     = 'none';
    document.getElementById('form-view').style.display    = 'block';
    document.getElementById('success-view').classList.remove('show');
    document.getElementById('success-view').style.display = 'none';
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    document.getElementById('f-datetime').value = now.toISOString().slice(0, 16);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showCatView() {
    document.getElementById('cat-view').style.display     = 'block';
    document.getElementById('form-view').style.display    = 'none';
    document.getElementById('success-view').classList.remove('show');
    document.getElementById('success-view').style.display = 'none';
    resetForm();
}

function resetForm() {
    safeVal('f-location', '');
    safeVal('f-desc', '');
    safeSet('char-count', '0 / 500');
    selectedChips = [];
    document.querySelectorAll('.cat-chip.selected').forEach(c => c.classList.remove('selected'));
    const bar = document.getElementById('selection-bar');
    if (bar) bar.style.display = 'none';
    removeImage(null);
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    safeVal('f-datetime', now.toISOString().slice(0, 16));
}


/* ════════════════════════════════════════════
   SUBMIT REPORT → api/reports/create.php
   ════════════════════════════════════════════ */
function submitReport() {
    const loc  = document.getElementById('f-location').value.trim();
    const desc = document.getElementById('f-desc').value.trim();
    const dt   = document.getElementById('f-datetime').value;

    if (!loc)             { showToast('Please enter the location', 'error'); return; }
    if (!desc)            { showToast('Please describe the issue', 'error'); return; }
    if (desc.length < 20) { showToast('Description too short (min 20 chars)', 'error'); return; }

    const btn = document.getElementById('submit-btn');
    btn.innerHTML = '<span class="loader"></span> Submitting...';
    btn.disabled  = true;

    const catLabel = selectedChips.join(', ');

    fetch(API + '/reports/create.php', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
            category:          catLabel,
            title:             catLabel.split(',')[0] + ' Issue — ' + loc.split(',')[0],
            description:       desc,
            location:          loc,
            incident_datetime: dt || null
        })
    })
    .then(r => r.json())
    .then(data => {
        btn.innerHTML = 'Submit Report';
        btn.disabled  = false;

        if (!data.success) { showToast(data.message || 'Submission failed', 'error'); return; }

        /* Show ticket ID */
        safeSet('ticket-id', data.report.id);
        document.getElementById('form-view').style.display    = 'none';
        document.getElementById('success-view').style.display = 'block';
        document.getElementById('success-view').classList.add('show');

        /* Reload reports from server */
        fetchReports();
        showToast('Report submitted successfully!', 'success');
    })
    .catch(() => {
        btn.innerHTML = 'Submit Report';
        btn.disabled  = false;
        showToast('Could not connect to server', 'error');
    });
}


/* ════════════════════════════════════════════
   IMAGE UPLOAD
   ════════════════════════════════════════════ */
function triggerUpload() {
    if (!document.getElementById('upload-area').classList.contains('has-img')) {
        document.getElementById('file-input').click();
    }
}
function handleImageUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showToast('Image must be under 5MB', 'error'); return; }
    const reader = new FileReader();
    reader.onload = ev => {
        document.getElementById('img-preview').src = ev.target.result;
        document.getElementById('upload-area').classList.add('has-img');
    };
    reader.readAsDataURL(file);
}
function removeImage(e) {
    if (e) e.stopPropagation();
    const preview = document.getElementById('img-preview');
    const input   = document.getElementById('file-input');
    const area    = document.getElementById('upload-area');
    if (preview) preview.src = '';
    if (area)    area.classList.remove('has-img');
    if (input)   input.value = '';
}
function updateCharCount(el) {
    safeSet('char-count', el.value.length + ' / 500');
}


/* ════════════════════════════════════════════
   RENDER: HOME RECENT REPORTS
   ════════════════════════════════════════════ */
function renderHomeReports() {
    const el = document.getElementById('recent-reports');
    if (!el) return;
    if (!reports.length) {
        el.innerHTML = `<div class="empty-state"><h3>No reports yet</h3><p>Tap "File Complaint" above to submit your first report.</p></div>`;
        return;
    }
    el.innerHTML = reports.slice(0, 3).map(r => {
        const lbl = { pending: 'Pending', progress: 'In Progress', resolved: 'Resolved' }[r.status];
        const cls = { pending: 'status-pending', progress: 'status-progress', resolved: 'status-resolved' }[r.status];
        return `
        <div class="report-card" onclick="switchTab('updates')">
            <div class="report-card-top">
                <div class="rc-cat"><div class="rc-cat-dot" style="background:${r.catColor}"></div>${r.cat}</div>
                <div class="status-badge ${cls}"><div class="status-dot"></div>${lbl}</div>
            </div>
            <div class="rc-title">${r.title}</div>
            <div class="rc-meta"><span class="rc-date">${r.date}</span><span class="rc-id">${r.id}</span></div>
        </div>`;
    }).join('');
}


/* ════════════════════════════════════════════
   RENDER: MY REPORTS ACCORDION
   ════════════════════════════════════════════ */
function renderUpdates(filter = 'all') {
    const el   = document.getElementById('updates-list');
    if (!el) return;
    const list = filter === 'all' ? reports : reports.filter(r => r.status === filter);

    if (!list.length) {
        el.innerHTML = `<div class="empty-state"><h3>No reports found</h3><p>No ${filter === 'all' ? '' : filter} reports at the moment.</p></div>`;
        return;
    }

    el.innerHTML = list.map(r => {
        const lbl = { pending: 'Pending', progress: 'In Progress', resolved: 'Resolved' }[r.status];
        const cls = { pending: 'status-pending', progress: 'status-progress', resolved: 'status-resolved' }[r.status];
        const tl  = r.timeline.map(t => `
            <div class="tl-item">
                <div class="tl-dot ${t.done ? 'done' : ''} ${t.active ? 'active' : ''}"></div>
                <div class="tl-label">${t.label}</div>
                <div class="tl-time">${t.time}</div>
            </div>`).join('');

        return `
        <div class="acc-card" id="acc-${r.id}">
            <div class="acc-header" onclick="toggleAcc('${r.id}')">
                <div class="acc-header-left">
                    <div class="acc-cat"><div class="rc-cat-dot" style="background:${r.catColor};width:8px;height:8px;border-radius:50%"></div>${r.cat}</div>
                    <div class="acc-title">${r.title}</div>
                    <div class="acc-meta"><span class="acc-date">${r.date}</span><span class="acc-id">${r.id}</span></div>
                </div>
                <div class="acc-right">
                    <div class="status-badge ${cls}"><div class="status-dot"></div>${lbl}</div>
                    <span class="acc-chevron">&#9660;</span>
                </div>
            </div>
            <div class="acc-body">
                <p class="acc-desc">${r.desc}</p>
                <div class="timeline">${tl}</div>
                <div class="acc-footer">
                    <div>
                        <div class="meta-item">Location: ${r.location}</div>
                        <div class="meta-item" style="margin-top:4px">Filed: ${r.date}</div>
                    </div>
                    <span class="acc-id">${r.id}</span>
                </div>
            </div>
        </div>`;
    }).join('');
}

function toggleAcc(id) {
    const card = document.getElementById('acc-' + id);
    if (!card) return;
    const wasOpen = card.classList.contains('open');
    document.querySelectorAll('.acc-card.open').forEach(c => c.classList.remove('open'));
    if (!wasOpen) card.classList.add('open');
}

function filterReports(filter, btn) {
    document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('on'));
    btn.classList.add('on');
    renderUpdates(filter);
}


/* ════════════════════════════════════════════
   STATS
   ════════════════════════════════════════════ */
function updateStats() {
    const total    = reports.length;
    const pending  = reports.filter(r => r.status === 'pending').length;
    const resolved = reports.filter(r => r.status === 'resolved').length;
    const rate     = total ? Math.round((resolved / total) * 100) : 0;

    safeSet('stat-total',    total);
    safeSet('stat-pending',  pending);
    safeSet('stat-resolved', resolved);
    safeSet('count-all',     total);
    safeSet('stat-rate',     rate + '%');

    const bar = document.getElementById('stat-bar');
    if (bar) bar.style.width = rate + '%';
}


/* ════════════════════════════════════════════
   TOAST
   ════════════════════════════════════════════ */
function showToast(msg, type = '') {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.className   = 'toast show ' + type;
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
}


/* ════════════════════════════════════════════
   ACCOUNT PANEL
   ════════════════════════════════════════════ */
function openAccount() {
    const overlay = document.getElementById('account-overlay');
    if (!overlay) return;
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';

    if (currentUser) {
        safeSet('acct-name',       currentUser.name);
        safeSet('acct-avatar-img', currentUser.initials);
        safeVal('pi-name',         currentUser.name);
        safeVal('pi-email',        currentUser.email || '');
    }

    const joinedEl = document.getElementById('acct-joined');
    if (joinedEl) {
        joinedEl.textContent = new Date().toLocaleDateString('en-PH', {
            month: 'long', day: 'numeric', year: 'numeric'
        });
    }
}

function closeAccount(e) {
    if (e && e.target !== document.getElementById('account-overlay')) return;
    const overlay = document.getElementById('account-overlay');
    if (overlay) overlay.classList.remove('open');
    document.body.style.overflow = '';
}

function openAccountModal(name) {
    const modal = document.getElementById('modal-' + name);
    if (modal) modal.classList.add('open');
}

function closeModal(name, e) {
    if (e) {
        const modal = document.getElementById('modal-' + name);
        if (e.target !== modal) return;
    }
    const modal = document.getElementById('modal-' + name);
    if (modal) modal.classList.remove('open');
}

function savePersonalInfo() {
    const name  = (document.getElementById('pi-name')  || {}).value || '';
    const email = (document.getElementById('pi-email') || {}).value || '';
    const phone = (document.getElementById('pi-phone') || {}).value || '';

    if (name && currentUser) {
        currentUser.name     = name;
        currentUser.email    = email;
        currentUser.phone    = phone;
        currentUser.initials = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
        sessionStorage.setItem('bc_auth', JSON.stringify(currentUser));
        applyUserToUI();
        safeSet('acct-name',       currentUser.name);
        safeSet('acct-avatar-img', currentUser.initials);
    }
    closeModal('personal');
    showToast('Personal info updated', 'success');
}

function toggleFaq(el) {
    const item = el.closest('.faq-item');
    if (!item) return;
    const isOpen = item.classList.contains('open');
    document.querySelectorAll('.faq-item.open').forEach(i => i.classList.remove('open'));
    if (!isOpen) item.classList.add('open');
}