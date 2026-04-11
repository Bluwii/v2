/* ════════════════════════════════════════════
   BARANGAYCONNECT — admin.js  (v2)
   - Photo evidence displayed in detail modal
   - Philippine Government theme labels
   ════════════════════════════════════════════ */

const API = 'api';
let allReports = [];
let tableFilter = 'all';

/* ════════════════════════════════════════════
   INIT
   ════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
    let auth = null;
    try { auth = JSON.parse(sessionStorage.getItem('bc_auth')); } catch (e) {}

    if (!auth || auth.role !== 'admin') {
        window.location.href = 'index.html';
        return;
    }

    const initials = auth.initials ||
        (auth.name || 'AD').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
    safeSet('admin-avatar',       initials);
    safeSet('admin-display-name', auth.name || 'Administrator');

    document.getElementById('session-loader').style.display = 'none';
    document.getElementById('admin-shell').classList.add('active');

    refreshData();
});

/* ════════════════════════════════════════════
   HELPERS
   ════════════════════════════════════════════ */
function safeSet(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}

/* ════════════════════════════════════════════
   DATA REFRESH
   ════════════════════════════════════════════ */
function refreshData() {
    fetch(API + '/admin/stats.php')
        .then(r => r.json())
        .then(data => {
            if (!data.success) return;
            safeSet('ov-total',    data.reports.total);
            safeSet('ov-pending',  data.reports.pending);
            safeSet('ov-progress', data.reports.progress);
            safeSet('ov-resolved', data.reports.resolved);
        })
        .catch(() => showToast('Could not load stats', 'error'));

    fetch(API + '/report/get.php')
        .then(r => r.json())
        .then(data => {
            if (!data.success) return;
            allReports = data.reports;
            renderOverviewTable();
            renderReportsTable();
        })
        .catch(() => showToast('Could not load reports', 'error'));

    showToast('Data refreshed', 'success');
}

/* ════════════════════════════════════════════
   SECTION NAV
   ════════════════════════════════════════════ */
function showSection(name) {
    document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    document.getElementById('section-' + name).classList.add('active');
    const btn = document.getElementById('snav-' + name);
    if (btn) btn.classList.add('active');
    safeSet('topbar-title', { overview:'Overview', reports:'All Reports' }[name] || name);
    if (name === 'reports') renderReportsTable();
}

/* ════════════════════════════════════════════
   RENDER — OVERVIEW (latest 5)
   ════════════════════════════════════════════ */
function renderOverviewTable() {
    const tbody = document.getElementById('overview-tbody');
    if (!tbody) return;
    tbody.innerHTML = allReports.slice(0, 5).map(r => buildRow(r, true)).join('');
}

/* ════════════════════════════════════════════
   RENDER — ALL REPORTS
   ════════════════════════════════════════════ */
function renderReportsTable() {
    const tbody = document.getElementById('reports-tbody');
    if (!tbody) return;

    const q = (document.getElementById('search-input')?.value || '').toLowerCase();

    let list = tableFilter === 'all'
        ? allReports
        : allReports.filter(r => r.status === tableFilter);

    if (q) {
        list = list.filter(r =>
            r.title.toLowerCase().includes(q) ||
            r.cat.toLowerCase().includes(q)   ||
            r.id.toLowerCase().includes(q)    ||
            r.location.toLowerCase().includes(q)
        );
    }

    if (!list.length) {
        tbody.innerHTML = `
        <tr><td colspan="6">
          <div class="table-empty">
            <h3>No reports found</h3>
            <p>Try a different filter or search term.</p>
          </div>
        </td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(r => buildRow(r, false)).join('');
}

/* ── Row builder ── */
function buildRow(r, compact) {
    const lbl = { pending:'Pending', progress:'In Progress', resolved:'Resolved' }[r.status];
    const cls = { pending:'sb-pending', progress:'sb-progress', resolved:'sb-resolved' }[r.status];
    const hasImg = r.image ? '📎 ' : '';
    return `
    <tr>
      <td class="td-id">${r.id}</td>
      <td class="td-title">
        <div>${hasImg}${r.title}</div>
        ${!compact ? `<div class="td-sub">${r.location}</div>` : ''}
      </td>
      <td style="font-size:.74rem;font-weight:700;color:var(--muted)">${r.cat}</td>
      <td class="td-date">${r.date}</td>
      <td><span class="sbadge ${cls}"><span class="sb-dot"></span>${lbl}</span></td>
      <td>
        <div class="td-actions">
          <button class="btn btn-ghost btn-sm" onclick="openDetail('${r.id}')">View</button>
          ${!compact ? `
          <select class="status-select" onchange="changeStatus('${r.id}', this.value)">
            <option value="pending"  ${r.status === 'pending'  ? 'selected' : ''}>Pending</option>
            <option value="progress" ${r.status === 'progress' ? 'selected' : ''}>In Progress</option>
            <option value="resolved" ${r.status === 'resolved' ? 'selected' : ''}>Resolved</option>
          </select>` : ''}
        </div>
      </td>
    </tr>`;
}

/* ── Filter tab ── */
function filterTable(filter, btn) {
    tableFilter = filter;
    document.querySelectorAll('.ftab').forEach(b => b.classList.remove('on'));
    btn.classList.add('on');
    renderReportsTable();
}

/* ════════════════════════════════════════════
   STATUS UPDATE
   ════════════════════════════════════════════ */
function changeStatus(ticketId, newStatus) {
    fetch(API + '/report/update.php', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticket_id: ticketId, status: newStatus })
    })
    .then(r => r.json())
    .then(data => {
        if (!data.success) { showToast(data.message || 'Update failed', 'error'); return; }

        const r = allReports.find(x => x.id === ticketId);
        if (r) r.status = newStatus;
        renderOverviewTable();
        renderReportsTable();

        const lbl = { pending:'Pending', progress:'In Progress', resolved:'Resolved' }[newStatus];
        showToast(ticketId + ' marked as ' + lbl, 'success');

        fetch(API + '/admin/stats.php')
            .then(r => r.json())
            .then(data => {
                if (!data.success) return;
                safeSet('ov-total',    data.reports.total);
                safeSet('ov-pending',  data.reports.pending);
                safeSet('ov-progress', data.reports.progress);
                safeSet('ov-resolved', data.reports.resolved);
            });
    })
    .catch(() => showToast('Could not connect to server', 'error'));
}

/* ════════════════════════════════════════════
   DETAIL MODAL — now shows photo evidence
   ════════════════════════════════════════════ */
function openDetail(ticketId) {
    fetch(API + '/report/get.php?id=' + ticketId)
        .then(r => r.json())
        .then(data => {
            if (!data.success) { showToast('Could not load report', 'error'); return; }

            const r   = data.report;
            const lbl = { pending:'Pending', progress:'In Progress', resolved:'Resolved' }[r.status];
            const cls = { pending:'sb-pending', progress:'sb-progress', resolved:'sb-resolved' }[r.status];

            const tl = (r.timeline || []).map(t => `
            <div class="tl-row">
              <div class="tl-pip ${t.done ? 'done' : ''} ${t.active ? 'active' : ''}"></div>
              <div class="tl-step">${t.label}</div>
              <div class="tl-time">${t.time}</div>
            </div>`).join('');

            /* Photo evidence block */
            const imgBlock = r.image
                ? `<div class="detail-row">
                     <div class="detail-label">Evidence</div>
                     <div class="detail-value">
                       <div class="modal-evidence">
                         <img src="${r.image}" alt="Photo evidence" loading="lazy">
                       </div>
                     </div>
                   </div>`
                : '';

            safeSet('modal-title', r.id);
            document.getElementById('modal-body').innerHTML = `
            <div class="detail-row">
              <div class="detail-label">Status</div>
              <div class="detail-value"><span class="sbadge ${cls}"><span class="sb-dot"></span>${lbl}</span></div>
            </div>
            <div class="detail-row">
              <div class="detail-label">Category</div>
              <div class="detail-value">${r.cat}</div>
            </div>
            <div class="detail-row">
              <div class="detail-label">Title</div>
              <div class="detail-value" style="font-weight:700">${r.title}</div>
            </div>
            <div class="detail-row">
              <div class="detail-label">Description</div>
              <div class="detail-value" style="color:var(--muted)">${r.desc}</div>
            </div>
            ${imgBlock}
            <div class="detail-row">
              <div class="detail-label">Location</div>
              <div class="detail-value">${r.location}</div>
            </div>
            <div class="detail-row">
              <div class="detail-label">Reporter</div>
              <div class="detail-value">${r.reporter}</div>
            </div>
            <div class="detail-row">
              <div class="detail-label">Date Filed</div>
              <div class="detail-value">${r.date}</div>
            </div>
            <div class="detail-divider"></div>
            <div style="font-size:.7rem;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:var(--muted);margin-bottom:12px">Status Timeline</div>
            <div class="timeline-mini">${tl}</div>
            <div class="modal-actions">
              <button class="btn btn-primary btn-sm" onclick="changeStatus('${r.id}','resolved');closeModal(event)">Mark Resolved</button>
              <button class="btn btn-ghost btn-sm"   onclick="changeStatus('${r.id}','progress');closeModal(event)">Set In Progress</button>
              <button class="btn btn-danger btn-sm"  onclick="changeStatus('${r.id}','pending');closeModal(event)">Reset to Pending</button>
            </div>`;

            document.getElementById('detail-modal').classList.add('open');
        })
        .catch(() => showToast('Could not load report', 'error'));
}

function closeModal(e) {
    if (e && e.target !== document.getElementById('detail-modal')) return;
    document.getElementById('detail-modal').classList.remove('open');
}

/* ════════════════════════════════════════════
   LOGOUT
   ════════════════════════════════════════════ */
function doAdminLogout() {
    if (!confirm('Sign out of the admin panel?')) return;
    fetch(API + '/auth/logout.php', { method: 'POST' })
        .finally(() => {
            sessionStorage.removeItem('bc_auth');
            window.location.href = 'index.html';
        });
}

/* ════════════════════════════════════════════
   TOAST
   ════════════════════════════════════════════ */
function showToast(msg, type = '') {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.className   = 'toast show ' + type;
    clearTimeout(window._tt);
    window._tt = setTimeout(() => t.classList.remove('show'), 3500);
}