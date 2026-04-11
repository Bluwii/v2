/* 
   BARANGAYCONNECT — app.js  (v4)
   Changes:
   - Strict phone-number enforcement (block text, paste, keydown)
   - Inline phone error shown under the field
   - Photo evidence required before report submission
   - Registration welcome modal
*/

/* ── STATE ── */
let currentUser   = null;
let reports       = [];
let selectedChips = [];

const API = 'api';

/* ════════════════════════════════════════════
   PHONE INPUT HELPERS
   Called from register.html inline handlers
   ════════════════════════════════════════════ */

/** Strip every non-digit character as the user types */
function enforcePhoneInput(input) {
    const clean = input.value.replace(/\D/g, '').slice(0, 11);
    input.value = clean;
    validatePhoneField(input);
}

/** Block letter keys, symbols, spaces at the keyboard level */
function blockNonDigitKeys(e) {
    const allowed = [
        'Backspace','Delete','Tab','ArrowLeft','ArrowRight','Home','End'
    ];
    if (allowed.includes(e.key)) return;          // navigation — always OK
    if (e.ctrlKey || e.metaKey) return;           // Ctrl+C/V/A — let browser handle
    if (!/^\d$/.test(e.key)) {
        e.preventDefault();                        // block anything that isn't 0-9
        showPhoneError('Numbers only — no letters or symbols allowed.');
    }
}

/** Strip non-digits from pasted text */
function handlePhonePaste(e) {
    e.preventDefault();
    const pasted = (e.clipboardData || window.clipboardData).getData('text');
    const digits = pasted.replace(/\D/g, '').slice(0, 11);
    if (pasted !== digits) {
        showPhoneError('Non-numeric characters were removed from your paste.');
    }
    const input = document.getElementById('reg-phone');
    input.value = digits;
    validatePhoneField(input);
}

/** Live field hint while typing */
function validatePhoneField(input) {
    const val = input.value;
    if (!val) { clearPhoneError(); return; }

    if (!/^\d+$/.test(val)) {
        showPhoneError('Phone number must contain digits only.');
        return;
    }
    if (val.length > 0 && !val.startsWith('09')) {
        showPhoneError('Philippine mobile numbers must start with 09.');
        return;
    }
    if (val.length === 11 && val.startsWith('09')) {
        clearPhoneError();
        showPhoneHint('✓ Valid number', 'var(--green)');
        return;
    }
    clearPhoneError();
}

function showPhoneError(msg) {
    const err  = document.getElementById('phone-error');
    const hint = document.getElementById('phone-hint');
    if (err)  { err.textContent = msg; err.style.display = 'block'; }
    if (hint) hint.style.display = 'none';
}

function clearPhoneError() {
    const err  = document.getElementById('phone-error');
    const hint = document.getElementById('phone-hint');
    if (err)  { err.textContent = ''; err.style.display = 'none'; }
    if (hint) { hint.textContent = 'Numbers only · Must be exactly 11 digits starting with 09'; hint.style.color = 'var(--faint)'; hint.style.display = 'block'; }
}

function showPhoneHint(msg, color) {
    const hint = document.getElementById('phone-hint');
    if (hint) { hint.textContent = msg; hint.style.color = color; hint.style.display = 'block'; }
}

/* ════════════════════════════════════════════
   INIT
   ════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
    bootSession();
    const dt = document.getElementById('f-datetime');
    if (dt) {
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        dt.value = now.toISOString().slice(0, 16);
    }
});

function bootSession() {
    let auth = null;
    try { auth = JSON.parse(sessionStorage.getItem('bc_auth')); } catch (e) {}
    if (!auth || auth.role !== 'user') return;
    currentUser = auth;
    applyUserToUI();
    fetchReports().then(() => { showPage('app'); switchTab('home'); });
}

function applyUserToUI() {
    safeSet('greet-name', currentUser.name);
    safeSet('user-avatar', currentUser.initials);
    safeVal('f-name', currentUser.name);
}

function safeSet(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }
function safeVal(id, val) { const el = document.getElementById(id); if (el) el.value = val; }

/* ════════════════════════════════════════════
   PAGE NAVIGATION
   ════════════════════════════════════════════ */
function showPage(id, authTab) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('app').classList.remove('active');
    if (id === 'app') {
        document.getElementById('app').classList.add('active');
    } else {
        const el = document.getElementById(id);
        if (el) el.classList.add('active');
    }
    if (id === 'auth' && authTab) switchAuth(authTab);
}

function switchAuth(tab) {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('on'));
    document.querySelectorAll('.aform').forEach(f => f.classList.remove('on'));
    const tabEl  = document.getElementById('tab-'  + tab);
    const formEl = document.getElementById('form-' + tab);
    if (tabEl)  tabEl.classList.add('on');
    if (formEl) formEl.classList.add('on');
}

/* ════════════════════════════════════════════
   AUTH — LOGIN
   ════════════════════════════════════════════ */
function doLogin() {
    const email = document.getElementById('login-email').value.trim();
    const pass  = document.getElementById('login-pass').value;
    if (!email || !pass) { showToast('Please fill in all fields', 'error'); return; }

    const btn = document.getElementById('btn-login');
    if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }

    fetch(API + '/auth/login.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: pass })
    })
    .then(r => { if (!r.ok && r.status === 0) throw new Error('network'); return r.json(); })
    .then(data => {
        if (btn) { btn.disabled = false; btn.textContent = 'Sign In'; }
        if (!data.success) { showToast(data.message || 'Incorrect email or password', 'error'); return; }

        if (data.user.role === 'admin') {
            const auth = {
                role:'admin', id:data.user.id, name:data.user.name, email:data.user.email,
                initials:data.user.name.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2)
            };
            sessionStorage.setItem('bc_auth', JSON.stringify(auth));
            window.location.href = 'admin.html';
            return;
        }

        currentUser = {
            role:'user', id:data.user.id, name:data.user.name, email:data.user.email,
            initials:data.user.name.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2)
        };
        sessionStorage.setItem('bc_auth', JSON.stringify(currentUser));
        applyUserToUI();
        fetchReports().then(() => { showPage('app'); switchTab('home'); showToast('Welcome back, ' + currentUser.name.split(' ')[0] + '!', 'success'); });
    })
    .catch(() => {
        if (btn) { btn.disabled = false; btn.textContent = 'Sign In'; }
        showToast(window.location.protocol === 'file:' ? 'Open via http://localhost/ — not as a file!' : 'Cannot connect. Is XAMPP running?', 'error');
    });
}

/* ════════════════════════════════════════════
   AUTH — REGISTER  (strict phone validation)
   ════════════════════════════════════════════ */
function doRegister() {
    const fname = document.getElementById('reg-fname').value.trim();
    const lname = document.getElementById('reg-lname').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const phone = document.getElementById('reg-phone').value.trim();
    const pass  = document.getElementById('reg-pass').value;

    /* ── 1. All fields present ── */
    if (!fname || !lname || !email || !phone || !pass) {
        showToast('Please complete all fields before registering.', 'error'); return;
    }

    /* ── 2. Phone must be digits only ── */
    if (!/^\d+$/.test(phone)) {
        showPhoneError('Phone number must contain numbers only — no letters or symbols.');
        document.getElementById('reg-phone').focus();
        showToast('Invalid phone number. Numbers only please.', 'error');
        return;
    }

    /* ── 3. Phone must be exactly 11 digits ── */
    if (phone.length !== 11) {
        showPhoneError(`Phone number must be exactly 11 digits. You entered ${phone.length}.`);
        document.getElementById('reg-phone').focus();
        showToast(`Phone must be 11 digits — you have ${phone.length}.`, 'error');
        return;
    }

    /* ── 4. Must start with 09 ── */
    if (!phone.startsWith('09')) {
        showPhoneError('Philippine mobile numbers must start with 09 (e.g. 09171234567).');
        document.getElementById('reg-phone').focus();
        showToast('Phone number must start with 09.', 'error');
        return;
    }

    /* ── 5. Password length ── */
    if (pass.length < 6) { showToast('Password must be at least 6 characters.', 'error'); return; }

    clearPhoneError();

    const btn = document.getElementById('btn-register');
    if (btn) { btn.disabled = true; btn.textContent = 'Creating account…'; }

    fetch(API + '/auth/register.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ first_name:fname, last_name:lname, email, phone, password:pass })
    })
    .then(r => r.json())
    .then(data => {
        if (btn) { btn.disabled = false; btn.textContent = 'Create Account'; }
        if (!data.success) { showToast(data.message || 'Registration failed', 'error'); return; }

        currentUser = {
            role:'user', id:data.user.id, name:fname+' '+lname, email,
            initials:(fname[0]+lname[0]).toUpperCase()
        };
        sessionStorage.setItem('bc_auth', JSON.stringify(currentUser));
        applyUserToUI();
        fetchReports().then(() => { showPage('app'); switchTab('home'); showWelcomeModal(fname); });
    })
    .catch(() => {
        if (btn) { btn.disabled = false; btn.textContent = 'Create Account'; }
        showToast(window.location.protocol === 'file:' ? 'Open via http://localhost/ — not as a file!' : 'Cannot connect. Is XAMPP running?', 'error');
    });
}

/* ════════════════════════════════════════════
   REGISTRATION WELCOME MODAL
   ════════════════════════════════════════════ */
function showWelcomeModal(firstName) {
    const existing = document.getElementById('welcome-modal-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'welcome-modal-overlay';
    overlay.style.cssText = `
        position:fixed;inset:0;z-index:9000;
        background:rgba(0,30,80,.55);backdrop-filter:blur(6px);
        display:flex;align-items:center;justify-content:center;
        padding:24px;animation:fadeIn .25s ease both;
    `;
    overlay.innerHTML = `
        <div style="background:#fff;border-radius:16px;max-width:420px;width:100%;
            box-shadow:0 8px 40px rgba(0,48,130,.18);overflow:hidden;animation:fadeUp .3s ease both;">
            <div style="background:linear-gradient(135deg,#001F5C,#0A3A8F);padding:28px 28px 22px;text-align:center;">
                <div style="width:64px;height:64px;border-radius:50%;background:rgba(253,183,20,.15);
                    border:2px solid rgba(253,183,20,.4);display:flex;align-items:center;
                    justify-content:center;font-size:28px;margin:0 auto 14px;">🎉</div>
                <h2 style="font-family:'Merriweather',serif;font-size:1.25rem;font-weight:900;color:#fff;margin-bottom:6px;">
                    Welcome, ${escHtml(firstName)}!</h2>
                <p style="font-size:.84rem;color:rgba(255,255,255,.7);line-height:1.5;">
                    Your BarangayConnect account has been created successfully.</p>
            </div>
            <div style="padding:24px 28px;">
                <div style="background:#F0F3FA;border-radius:10px;padding:16px;border:1px solid #D0D9EC;margin-bottom:18px;">
                    <div style="font-size:.7rem;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:#5A6980;margin-bottom:12px;font-family:'Source Sans 3',sans-serif;">What you can do now</div>
                    ${[['📋','File a Complaint','Report issues in your barangay in minutes.'],
                       ['📍','Track Your Reports','Follow real-time status updates on your cases.'],
                       ['🚨','Emergency Contacts','One-tap access to hotlines anytime.']
                      ].map(([icon,title,sub])=>`
                        <div style="display:flex;align-items:flex-start;gap:10px;margin-bottom:10px;">
                            <div style="font-size:18px;flex-shrink:0;">${icon}</div>
                            <div>
                                <div style="font-size:.84rem;font-weight:700;color:#1B2A4A;">${title}</div>
                                <div style="font-size:.75rem;color:#5A6980;">${sub}</div>
                            </div>
                        </div>`).join('')}
                </div>
                <div style="background:#FFF7E0;border:1px solid rgba(253,183,20,.3);border-radius:8px;
                    padding:11px 14px;margin-bottom:20px;font-size:.78rem;color:#8B5E00;line-height:1.55;
                    font-family:'Source Sans 3',sans-serif;">
                    📌 <strong>Barangay Mangga</strong> — Your reports are reviewed by officials within 24–48 hours.
                </div>
                <button onclick="closeWelcomeModal()" style="width:100%;padding:12px;background:#1352B4;color:#fff;
                    border:none;border-radius:8px;font-family:'Source Sans 3',sans-serif;font-size:.93rem;
                    font-weight:700;cursor:pointer;letter-spacing:.2px;"
                    onmouseover="this.style.background='#0E43A0'" onmouseout="this.style.background='#1352B4'">
                    Get Started
                </button>
            </div>
        </div>`;
    overlay.addEventListener('click', e => { if (e.target === overlay) closeWelcomeModal(); });
    document.body.appendChild(overlay);
}

function closeWelcomeModal() {
    const el = document.getElementById('welcome-modal-overlay');
    if (!el) return;
    el.style.opacity = '0'; el.style.transition = 'opacity .2s';
    setTimeout(() => el.remove(), 200);
}

function escHtml(str) {
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ════════════════════════════════════════════
   AUTH — LOGOUT
   ════════════════════════════════════════════ */
function doLogout() {
    if (!confirm('Sign out of BarangayConnect?')) return;
    fetch(API + '/auth/logout.php', { method:'POST' })
        .finally(() => { sessionStorage.removeItem('bc_auth'); currentUser=null; reports=[]; window.location.href='index.html'; });
}

/* ════════════════════════════════════════════
   TAB NAVIGATION
   ════════════════════════════════════════════ */
function switchTab(tab) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tnav-btn').forEach(b => b.classList.remove('on'));
    const tabEl = document.getElementById('tab-' + tab);
    const navEl = document.getElementById('nav-' + tab);
    if (tabEl) tabEl.classList.add('active');
    if (navEl) navEl.classList.add('on');
    if (tab === 'updates') renderUpdates();
    if (tab === 'home')    renderHomeReports();
}

/* ════════════════════════════════════════════
   FETCH REPORTS
   ════════════════════════════════════════════ */
function fetchReports() {
    return fetch(API + '/report/get.php')
        .then(r => r.json())
        .then(data => {
            if (data.success) { reports = data.reports; updateStats(); renderHomeReports(); renderUpdates(); }
        })
        .catch(() => showToast('Could not load reports', 'error'));
}

/* ════════════════════════════════════════════
   CHIP SELECTOR
   ════════════════════════════════════════════ */
function toggleChip(el, label) {
    const idx = selectedChips.indexOf(label);
    if (idx === -1) { selectedChips.push(label); el.classList.add('selected'); }
    else            { selectedChips.splice(idx,1); el.classList.remove('selected'); }
    refreshSelectionBar();
}

function refreshSelectionBar() {
    const bar=document.getElementById('selection-bar'), count=document.getElementById('selection-count'), tags=document.getElementById('selection-tags');
    if (selectedChips.length===0) { bar.style.display='none'; return; }
    bar.style.display='flex';
    count.textContent=selectedChips.length+' selected';
    tags.innerHTML=selectedChips.map(s=>`<span class="sel-tag">${s}</span>`).join('');
}

function proceedToForm() {
    if (!selectedChips.length) { showToast('Please select at least one category','error'); return; }
    document.getElementById('form-cat-label').innerHTML = selectedChips.map(s=>`<span class="form-cat-badge-item">${s}</span>`).join('');
    document.getElementById('cat-view').style.display='none';
    document.getElementById('form-view').style.display='block';
    document.getElementById('success-view').classList.remove('show');
    document.getElementById('success-view').style.display='none';
    const now=new Date(); now.setMinutes(now.getMinutes()-now.getTimezoneOffset());
    document.getElementById('f-datetime').value=now.toISOString().slice(0,16);
    window.scrollTo({top:0,behavior:'smooth'});
}

function showCatView() {
    document.getElementById('cat-view').style.display='block';
    document.getElementById('form-view').style.display='none';
    document.getElementById('success-view').classList.remove('show');
    document.getElementById('success-view').style.display='none';
    resetForm();
}

function resetForm() {
    safeVal('f-location',''); safeVal('f-desc',''); safeSet('char-count','0 / 500');
    selectedChips=[];
    document.querySelectorAll('.cat-chip.selected').forEach(c=>c.classList.remove('selected'));
    const bar=document.getElementById('selection-bar'); if (bar) bar.style.display='none';
    removeImage(null);
    const now=new Date(); now.setMinutes(now.getMinutes()-now.getTimezoneOffset());
    safeVal('f-datetime',now.toISOString().slice(0,16));
}

/* ════════════════════════════════════════════
   SUBMIT REPORT — photo required
   ════════════════════════════════════════════ */
function submitReport() {
    const loc       = document.getElementById('f-location').value.trim();
    const desc      = document.getElementById('f-desc').value.trim();
    const dt        = document.getElementById('f-datetime').value;
    const fileInput = document.getElementById('file-input');

    if (!loc)            { showToast('Please enter the location','error'); return; }
    if (!desc)           { showToast('Please describe the issue','error'); return; }
    if (desc.length<20)  { showToast('Description too short (min 20 chars)','error'); return; }

    /* ── Photo required ── */
    if (!fileInput || !fileInput.files || !fileInput.files[0]) {
        showToast('📷 Please attach a photo as evidence before submitting','error');
        const area=document.getElementById('upload-area');
        if (area) {
            area.style.borderColor='var(--red)';
            area.style.background='var(--red-light)';
            setTimeout(()=>{ area.style.borderColor=''; area.style.background=''; }, 2500);
            area.scrollIntoView({behavior:'smooth',block:'center'});
        }
        return;
    }

    const btn=document.getElementById('submit-btn');
    if (btn) { btn.innerHTML='<span class="loader"></span> Submitting...'; btn.disabled=true; }

    const catLabel=selectedChips.join(', ');
    const fd=new FormData();
    fd.append('category',    catLabel);
    fd.append('title',       catLabel.split(',')[0].trim()+' — '+loc.split(',')[0].trim());
    fd.append('description', desc);
    fd.append('location',    loc);
    if (dt) fd.append('incident_datetime', dt);
    fd.append('image', fileInput.files[0]);

    fetch(API+'/report/create.php', { method:'POST', body:fd })
    .then(r=>r.json())
    .then(data=>{
        if (btn) { btn.innerHTML='Submit Report'; btn.disabled=false; }
        if (!data.success) { showToast(data.message||'Submission failed','error'); return; }
        safeSet('ticket-id',data.report.id);
        document.getElementById('form-view').style.display='none';
        document.getElementById('success-view').style.display='block';
        document.getElementById('success-view').classList.add('show');
        fetchReports();
        showToast('Report submitted successfully!','success');
    })
    .catch(()=>{ if (btn) { btn.innerHTML='Submit Report'; btn.disabled=false; } showToast('Could not connect to server. Is XAMPP running?','error'); });
}

/* ════════════════════════════════════════════
   IMAGE UPLOAD
   ════════════════════════════════════════════ */
function triggerUpload() {
    if (!document.getElementById('upload-area').classList.contains('has-img'))
        document.getElementById('file-input').click();
}
function handleImageUpload(e) {
    const file=e.target.files[0]; if (!file) return;
    if (file.size>5*1024*1024) { showToast('Image must be under 5MB','error'); return; }
    const reader=new FileReader();
    reader.onload=ev=>{
        document.getElementById('img-preview').src=ev.target.result;
        document.getElementById('upload-area').classList.add('has-img');
        const area=document.getElementById('upload-area');
        area.style.borderColor=''; area.style.background='';
    };
    reader.readAsDataURL(file);
}
function removeImage(e) {
    if (e) e.stopPropagation();
    const preview=document.getElementById('img-preview'), input=document.getElementById('file-input'), area=document.getElementById('upload-area');
    if (preview) preview.src='';
    if (area)    area.classList.remove('has-img');
    if (input)   input.value='';
}
function updateCharCount(el) { safeSet('char-count',el.value.length+' / 500'); }

/* ════════════════════════════════════════════
   HOME — RECENT REPORTS
   ════════════════════════════════════════════ */
function renderHomeReports() {
    const el=document.getElementById('recent-reports'); if (!el) return;
    if (!reports.length) { el.innerHTML=`<div class="empty-state"><h3>No reports yet</h3><p>Tap "File Complaint" to submit your first report.</p></div>`; return; }
    el.innerHTML=reports.slice(0,3).map(r=>{
        const lbl={pending:'Pending',progress:'In Progress',resolved:'Resolved'}[r.status];
        const cls={pending:'status-pending',progress:'status-progress',resolved:'status-resolved'}[r.status];
        return `<div class="report-card" onclick="switchTab('updates')">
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
   MY REPORTS — ACCORDION
   ════════════════════════════════════════════ */
function renderUpdates(filter='all') {
    const el=document.getElementById('updates-list'); if (!el) return;
    const list=filter==='all'?reports:reports.filter(r=>r.status===filter);
    if (!list.length) { el.innerHTML=`<div class="empty-state"><h3>No reports found</h3><p>No ${filter==='all'?'':filter} reports at the moment.</p></div>`; return; }
    el.innerHTML=list.map(r=>{
        const lbl={pending:'Pending',progress:'In Progress',resolved:'Resolved'}[r.status];
        const cls={pending:'status-pending',progress:'status-progress',resolved:'status-resolved'}[r.status];
        const tl=r.timeline.map(t=>`<div class="tl-item"><div class="tl-dot ${t.done?'done':''} ${t.active?'active':''}"></div><div class="tl-label">${t.label}</div><div class="tl-time">${t.time}</div></div>`).join('');
        const imgHtml=r.image?`<div class="evidence-img"><img src="${r.image}" alt="Photo evidence" loading="lazy"></div>`:'';
        return `<div class="acc-card" id="acc-${r.id}">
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
                <p class="acc-desc">${r.desc}</p>${imgHtml}
                <div class="timeline">${tl}</div>
                <div class="acc-footer">
                    <div><div class="meta-item">Location: ${r.location}</div><div class="meta-item" style="margin-top:4px">Filed: ${r.date}</div></div>
                    <span class="acc-id">${r.id}</span>
                </div>
            </div>
        </div>`;
    }).join('');
}

function toggleAcc(id) {
    const card=document.getElementById('acc-'+id); if (!card) return;
    const wasOpen=card.classList.contains('open');
    document.querySelectorAll('.acc-card.open').forEach(c=>c.classList.remove('open'));
    if (!wasOpen) card.classList.add('open');
}
function filterReports(filter,btn) {
    document.querySelectorAll('.filter-chip').forEach(c=>c.classList.remove('on'));
    btn.classList.add('on'); renderUpdates(filter);
}

/* ════════════════════════════════════════════
   STATS
   ════════════════════════════════════════════ */
function updateStats() {
    const total=reports.length, pending=reports.filter(r=>r.status==='pending').length, resolved=reports.filter(r=>r.status==='resolved').length, rate=total?Math.round((resolved/total)*100):0;
    safeSet('stat-total',total); safeSet('stat-pending',pending); safeSet('stat-resolved',resolved);
    safeSet('count-all',total); safeSet('stat-rate',rate+'%');
    const bar=document.getElementById('stat-bar'); if (bar) bar.style.width=rate+'%';
}

/* ════════════════════════════════════════════
   TOAST
   ════════════════════════════════════════════ */
function showToast(msg,type='') {
    const t=document.getElementById('toast'); if (!t) return;
    t.textContent=msg; t.className='toast show '+type;
    clearTimeout(window._toastTimer);
    window._toastTimer=setTimeout(()=>t.classList.remove('show'),3800);
}

/* ════════════════════════════════════════════
   ACCOUNT PANEL
   ════════════════════════════════════════════ */
function openAccount() {
    const overlay=document.getElementById('account-overlay'); if (!overlay) return;
    overlay.classList.add('open'); document.body.style.overflow='hidden';
    if (currentUser) { safeSet('acct-name',currentUser.name); safeSet('acct-avatar-img',currentUser.initials); safeVal('pi-name',currentUser.name); safeVal('pi-email',currentUser.email||''); }
    const joinedEl=document.getElementById('acct-joined');
    if (joinedEl) joinedEl.textContent=new Date().toLocaleDateString('en-PH',{month:'long',day:'numeric',year:'numeric'});
}
function closeAccount(e) {
    if (e && e.target!==document.getElementById('account-overlay')) return;
    const overlay=document.getElementById('account-overlay'); if (overlay) overlay.classList.remove('open');
    document.body.style.overflow='';
}
function openAccountModal(name) { const modal=document.getElementById('modal-'+name); if (modal) modal.classList.add('open'); }
function closeModal(name,e) {
    if (e) { const modal=document.getElementById('modal-'+name); if (e.target!==modal) return; }
    const modal=document.getElementById('modal-'+name); if (modal) modal.classList.remove('open');
}
function savePersonalInfo() {
    const name=(document.getElementById('pi-name')||{}).value||'', email=(document.getElementById('pi-email')||{}).value||'';
    if (name && currentUser) {
        currentUser.name=name; currentUser.email=email;
        currentUser.initials=name.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
        sessionStorage.setItem('bc_auth',JSON.stringify(currentUser));
        applyUserToUI(); safeSet('acct-name',currentUser.name); safeSet('acct-avatar-img',currentUser.initials);
    }
    closeModal('personal'); showToast('Personal info updated','success');
}
function toggleFaq(el) {
    const item=el.closest('.faq-item'); if (!item) return;
    const isOpen=item.classList.contains('open');
    document.querySelectorAll('.faq-item.open').forEach(i=>i.classList.remove('open'));
    if (!isOpen) item.classList.add('open');
}