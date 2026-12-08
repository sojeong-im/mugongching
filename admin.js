const API_URL = '/api/admin';
const STATUSES = ['접수완료', '검토중', '합격', '보류', '불합격'];

/* ==================== DOM ELEMENTS ==================== */
const loginView = document.getElementById('loginView');
const dashboardView = document.getElementById('dashboardView');
const loginForm = document.getElementById('loginForm');
const adminPasswordInput = document.getElementById('adminPassword');
const pwToggleBtn = document.getElementById('pwToggleBtn');
const loginError = document.getElementById('loginError');
const loginSubmitBtn = document.getElementById('loginSubmitBtn');

const exportCsvBtn = document.getElementById('exportCsvBtn');
const refreshBtn = document.getElementById('refreshBtn');
const logoutBtn = document.getElementById('logoutBtn');

const kpiTotal = document.getElementById('kpiTotal');
const kpiTotalBar = document.getElementById('kpiTotalBar');
const kpiPass = document.getElementById('kpiPass');
const kpiPassHint = document.getElementById('kpiPassHint');
const kpiPending = document.getElementById('kpiPending');
const kpiPendingHint = document.getElementById('kpiPendingHint');
const kpiOffline = document.getElementById('kpiOffline');
const kpiOfflineHint = document.getElementById('kpiOfflineHint');

const topicStats = document.getElementById('topicStats');
const praiseStats = document.getElementById('praiseStats');

const statusFilterTabs = document.getElementById('statusFilterTabs');
const searchInput = document.getElementById('searchInput');
const resultCountText = document.getElementById('resultCountText');
const lastSyncText = document.getElementById('lastSyncText');
const loadingState = document.getElementById('loadingState');
const emptyState = document.getElementById('emptyState');
const emptyTitle = document.getElementById('emptyTitle');
const emptyDesc = document.getElementById('emptyDesc');
const applicationsList = document.getElementById('applicationsList');

const detailModal = document.getElementById('detailModal');
const closeDetailBtn = document.getElementById('closeDetailBtn');
const detailReceipt = document.getElementById('detailReceipt');
const detailName = document.getElementById('detailName');
const detailTime = document.getElementById('detailTime');
const detailAgeBirth = document.getElementById('detailAgeBirth');
const detailContact = document.getElementById('detailContact');
const detailSchool = document.getElementById('detailSchool');
const detailRegion = document.getElementById('detailRegion');
const detailTopics = document.getElementById('detailTopics');
const detailStyles = document.getElementById('detailStyles');
const detailNeeds = document.getElementById('detailNeeds');
const detailOffline = document.getElementById('detailOffline');
const detailKakao = document.getElementById('detailKakao');
const detailStory = document.getElementById('detailStory');
const detailPraise = document.getElementById('detailPraise');
const detailStatusSelect = document.getElementById('detailStatusSelect');
const detailMemoInput = document.getElementById('detailMemoInput');
const saveDetailBtn = document.getElementById('saveDetailBtn');
const copyDetailBtn = document.getElementById('copyDetailBtn');
const deleteDetailBtn = document.getElementById('deleteDetailBtn');

const toastEl = document.getElementById('toast');

/* ==================== STATE ==================== */
let applications = [];
let activeStatus = '전체';
let searchQuery = '';
let selectedAppId = null;
let toastTimer = null;

/* ==================== UTILITIES ==================== */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message, isError = false) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.toggle('is-error', isError);
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
  }, 2600);
}

function shortId(id) {
  return `#${String(id || '').slice(0, 6).toUpperCase()}`;
}

function formatDate(app) {
  if (app.submittedAtKst) return app.submittedAtKst;
  if (!app.createdAt) return '-';
  const d = new Date(app.createdAt);
  if (Number.isNaN(d.getTime())) return app.createdAt;
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(d);
}

function formatApplicationText(app) {
  return [
    `⚡️ [무공칭 2기 지원서 ${shortId(app.id)}]`,
    `상태: ${app.status} | 제출: ${formatDate(app)}`,
    '',
    '01. 기본 정보',
    `- 이름: ${app.name}`,
    `- 나이/출생연도: ${app.ageBirth}`,
    `- 학교/전공/학년: ${app.schoolMajor}`,
    `- 거주 지역: ${app.region}`,
    `- 연락처: ${app.contact || '-'}`,
    '',
    '02. 공부 스타일',
    `- 주로 하는 공부: ${app.studyTopicsText || app.studyTopics.join(', ')}`,
    `- 혼자 공부할 때 모습: ${app.studyStylesText || app.studyStyles.join(', ')}`,
    `- 공부할 때 필요한 것: ${app.studyNeedsText || app.studyNeeds.join(', ')}`,
    '',
    '03. 활동 참여',
    `- 정기 대면 스터디 (월 2회 이상): ${app.offlineStudy}`,
    `- 카톡 공부 인증 (주 3회 이상): ${app.kakaoCert}`,
    '',
    '04. 무공칭 이야기',
    `${app.story}`,
    '',
    'BONUS 🏆 받고 싶은 칭찬',
    `- ${app.bonusPraise}`,
    app.adminMemo ? `\n📝 운영진 메모: ${app.adminMemo}` : ''
  ]
    .filter((line) => line !== undefined)
    .join('\n')
    .trim();
}

/* ==================== AUTH FLOW ==================== */
function showLoginView() {
  loginView.hidden = false;
  dashboardView.hidden = true;
  adminPasswordInput.value = '';
  setTimeout(() => adminPasswordInput.focus(), 50);
}

function showDashboardView() {
  loginView.hidden = true;
  dashboardView.hidden = false;
}

if (pwToggleBtn && adminPasswordInput) {
  pwToggleBtn.addEventListener('click', () => {
    const isPw = adminPasswordInput.type === 'password';
    adminPasswordInput.type = isPw ? 'text' : 'password';
    pwToggleBtn.textContent = isPw ? '숨김' : '보기';
  });
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.textContent = '';

  const password = adminPasswordInput.value;
  if (!password) {
    loginError.textContent = '비밀번호를 입력해 주세요.';
    return;
  }

  loginSubmitBtn.disabled = true;
  loginSubmitBtn.textContent = '인증 확인 중...';

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', password })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      loginError.textContent = data.error || '로그인에 실패했습니다.';
      return;
    }

    showDashboardView();
    await loadApplications();
    showToast('⚡️ 운영진 인증 완료! 어서 오세요.');
  } catch {
    loginError.textContent = '서버에 연결할 수 없습니다. 배포 환경에서 접속해 주세요.';
  } finally {
    loginSubmitBtn.disabled = false;
    loginSubmitBtn.textContent = '⚡️ 관리자 입장하기';
  }
});

logoutBtn.addEventListener('click', async () => {
  try {
    await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' })
    });
  } finally {
    applications = [];
    closeDetailModal();
    showLoginView();
    showToast('안전하게 로그아웃되었습니다.');
  }
});

/* ==================== DATA LOADING & STATS ==================== */
async function loadApplications(silent = false) {
  if (!silent) {
    loadingState.hidden = false;
    emptyState.hidden = true;
    applicationsList.innerHTML = '';
  }

  refreshBtn.disabled = true;
  try {
    const res = await fetch(API_URL, { method: 'GET' });
    if (res.status === 401) {
      showLoginView();
      return false;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || '데이터를 불러오지 못했습니다.');
    }

    applications = Array.isArray(data.applications) ? data.applications : [];
    const nowTime = new Intl.DateTimeFormat('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).format(new Date());
    lastSyncText.textContent = `SYNC ${nowTime}`;

    renderAll();
    return true;
  } catch (err) {
    showToast(err.message || '불러오기 오류가 발생했습니다.', true);
    return false;
  } finally {
    loadingState.hidden = true;
    refreshBtn.disabled = false;
  }
}

function renderStats() {
  const total = applications.length;
  const passCount = applications.filter((a) => a.status === '합격').length;
  const pendingCount = applications.filter(
    (a) => a.status === '접수완료' || a.status === '검토중'
  ).length;
  const offlineYesCount = applications.filter(
    (a) => a.offlineStudy === '네, 가능합니다!'
  ).length;
  const offlinePct = total > 0 ? Math.round((offlineYesCount / total) * 100) : 0;

  kpiTotal.innerHTML = `${total}<small>명</small>`;
  kpiTotalBar.style.width = `${Math.min(100, Math.round((total / 10) * 100))}%`;

  kpiPass.innerHTML = `${passCount}<small>명</small>`;
  kpiPassHint.textContent =
    passCount >= 10
      ? '🎉 정원 10명 달성!'
      : `정원(10명)까지 ${Math.max(0, 10 - passCount)}자리 남음`;

  kpiPending.innerHTML = `${pendingCount}<small>명</small>`;
  kpiPendingHint.textContent =
    pendingCount > 0 ? '검토가 필요한 지원서가 있어요' : '모든 지원서 검토 완료!';

  kpiOffline.innerHTML = `${offlinePct}<small>%</small>`;
  kpiOfflineHint.textContent = `“네, 가능합니다!” 응답 ${offlineYesCount}명`;

  // Update tab counts
  const counts = { 전체: total };
  STATUSES.forEach((st) => {
    counts[st] = applications.filter((a) => a.status === st).length;
  });

  document.querySelectorAll('[data-count]').forEach((el) => {
    const key = el.getAttribute('data-count');
    el.textContent = String(counts[key] ?? 0);
  });

  // Topic stats
  const topicMap = new Map();
  applications.forEach((app) => {
    const list = app.studyTopics.length
      ? app.studyTopics
      : (app.studyTopicsText || '').split(',').map((s) => s.trim()).filter(Boolean);
    list.forEach((item) => {
      const normalized = item.startsWith('기타') ? '기타' : item;
      topicMap.set(normalized, (topicMap.get(normalized) || 0) + 1);
    });
  });

  if (topicMap.size === 0) {
    topicStats.innerHTML = '<span class="muted-text">지원서가 쌓이면 자동 집계됩니다</span>';
  } else {
    const sortedTopics = [...topicMap.entries()].sort((a, b) => b[1] - a[1]);
    topicStats.innerHTML = sortedTopics
      .map(
        ([label, cnt]) =>
          `<span class="stat-pill">${escapeHtml(label)} <strong>${cnt}</strong></span>`
      )
      .join('');
  }

  // Bonus praise stats
  const praiseMap = new Map();
  applications.forEach((app) => {
    if (!app.bonusPraise) return;
    praiseMap.set(app.bonusPraise, (praiseMap.get(app.bonusPraise) || 0) + 1);
  });

  if (praiseMap.size === 0) {
    praiseStats.innerHTML = '<span class="muted-text">지원서가 쌓이면 자동 집계됩니다</span>';
  } else {
    const [[topPraise, topCount]] = [...praiseMap.entries()].sort((a, b) => b[1] - a[1]);
    praiseStats.innerHTML = `“${escapeHtml(topPraise)}”<small>${total}명 중 ${topCount}명 선택</small>`;
  }
}

function getFilteredApplications() {
  const q = searchQuery.trim().toLowerCase();
  return applications.filter((app) => {
    if (activeStatus !== '전체' && app.status !== activeStatus) return false;
    if (!q) return true;

    const haystack = [
      app.id,
      app.name,
      app.ageBirth,
      app.contact,
      app.schoolMajor,
      app.region,
      app.studyTopicsText,
      app.studyStylesText,
      app.studyNeedsText,
      app.story,
      app.bonusPraise,
      app.adminMemo
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}

function renderList() {
  const filtered = getFilteredApplications();
  resultCountText.textContent = `표시 중 ${filtered.length}건 (전체 ${applications.length}건)`;

  if (filtered.length === 0) {
    applicationsList.innerHTML = '';
    emptyState.hidden = false;
    if (applications.length === 0) {
      emptyTitle.textContent = '아직 접수된 지원서가 없습니다';
      emptyDesc.textContent = '지원서 페이지에서 신청이 들어오면 이곳에 바로 표시됩니다!';
    } else {
      emptyTitle.textContent = '조건에 맞는 지원서가 없습니다';
      emptyDesc.textContent = '다른 상태 탭을 선택하거나 검색어를 지워보세요.';
    }
    return;
  }

  emptyState.hidden = true;
  applicationsList.innerHTML = filtered
    .map((app) => {
      const topics = app.studyTopics.length
        ? app.studyTopics
        : (app.studyTopicsText || '').split(',').map((s) => s.trim()).filter(Boolean);

      const offlineClass =
        app.offlineStudy === '네, 가능합니다!' ? 'mini-chip--ok' : 'mini-chip--warn';
      const kakaoClass =
        app.kakaoCert === '네, 가능합니다!' ? 'mini-chip--ok' : 'mini-chip--warn';

      const statusOptions = STATUSES.map(
        (st) => `<option value="${st}" ${app.status === st ? 'selected' : ''}>${st}</option>`
      ).join('');

      return `
        <article class="app-card" data-id="${escapeHtml(app.id)}">
          <div class="app-card__top">
            <div class="app-card__id-group">
              <span class="mono-badge">${escapeHtml(shortId(app.id))}</span>
              <span class="app-card__time">${escapeHtml(formatDate(app))}</span>
            </div>
            <select
              class="status-select js-card-status"
              data-id="${escapeHtml(app.id)}"
              data-status="${escapeHtml(app.status)}"
              aria-label="${escapeHtml(app.name)} 상태 변경"
            >
              ${statusOptions}
            </select>
          </div>

          <div class="app-card__identity">
            <div class="app-card__name-row">
              <h3 class="app-card__name">${escapeHtml(app.name)}</h3>
              <span class="app-card__age">${escapeHtml(app.ageBirth)}</span>
            </div>
            <p class="app-card__school">${escapeHtml(app.schoolMajor)} · ${escapeHtml(app.region)}</p>
            <p class="app-card__contact">📞 ${escapeHtml(app.contact || '미기재')}</p>
          </div>

          <div class="app-card__tags">
            <span class="mini-chip ${offlineClass}">대면: ${escapeHtml(app.offlineStudy)}</span>
            <span class="mini-chip ${kakaoClass}">카톡: ${escapeHtml(app.kakaoCert)}</span>
            ${topics
              .slice(0, 3)
              .map((t) => `<span class="mini-chip">${escapeHtml(t)}</span>`)
              .join('')}
          </div>

          <p class="app-card__story">${escapeHtml(app.story)}</p>

          <div class="app-card__praise">🏆 “${escapeHtml(app.bonusPraise)}”</div>

          <div class="app-card__footer">
            <span class="memo-indicator ${app.adminMemo ? 'has-memo' : ''}">
              ${app.adminMemo ? `📝 ${escapeHtml(app.adminMemo)}` : '메모 없음'}
            </span>
            <button type="button" class="btn btn--ghost btn--sm js-open-detail" data-id="${escapeHtml(app.id)}">
              상세 보기
            </button>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderAll() {
  renderStats();
  renderList();
}

/* ==================== FILTER & SEARCH EVENTS ==================== */
statusFilterTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-status]');
  if (!btn) return;
  activeStatus = btn.getAttribute('data-status');

  statusFilterTabs.querySelectorAll('.filter-tab').forEach((tab) => {
    const active = tab === btn;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  });

  renderList();
});

searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value;
  renderList();
});

refreshBtn.addEventListener('click', async () => {
  const ok = await loadApplications(true);
  if (ok) showToast('⚡️ 최신 지원서 목록을 불러왔습니다.');
});

/* ==================== CARD INTERACTIONS ==================== */
applicationsList.addEventListener('change', async (e) => {
  const select = e.target.closest('.js-card-status');
  if (!select) return;

  const id = select.getAttribute('data-id');
  const nextStatus = select.value;
  select.setAttribute('data-status', nextStatus);

  await updateApplication(id, { status: nextStatus });
});

applicationsList.addEventListener('click', (e) => {
  const openBtn = e.target.closest('.js-open-detail');
  if (openBtn) {
    openDetailModal(openBtn.getAttribute('data-id'));
    return;
  }

  // Clicking anywhere on card except select opens detail modal
  if (e.target.closest('select, button')) return;
  const card = e.target.closest('.app-card');
  if (card) {
    openDetailModal(card.getAttribute('data-id'));
  }
});

/* ==================== UPDATE & DELETE API ==================== */
async function updateApplication(id, patch) {
  try {
    const res = await fetch(API_URL, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch })
    });

    if (res.status === 401) {
      showLoginView();
      return false;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || '저장에 실패했습니다.');

    const idx = applications.findIndex((a) => a.id === id);
    if (idx !== -1 && data.application) {
      applications[idx] = data.application;
    }
    renderAll();
    showToast('⚡️ 변경 사항이 Firestore에 저장되었습니다.');
    return true;
  } catch (err) {
    showToast(err.message || '저장 중 오류가 발생했습니다.', true);
    renderAll();
    return false;
  }
}

async function deleteApplication(id) {
  try {
    const res = await fetch(API_URL, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });

    if (res.status === 401) {
      showLoginView();
      return false;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || '삭제에 실패했습니다.');

    applications = applications.filter((a) => a.id !== id);
    renderAll();
    closeDetailModal();
    showToast('🗑 지원서가 삭제되었습니다.');
    return true;
  } catch (err) {
    showToast(err.message || '삭제 중 오류가 발생했습니다.', true);
    return false;
  }
}

/* ==================== DETAIL MODAL ==================== */
function openDetailModal(id) {
  const app = applications.find((a) => a.id === id);
  if (!app) return;

  selectedAppId = id;
  detailReceipt.textContent = `RECEIPT ${shortId(app.id)}`;
  detailName.textContent = app.name || '이름 없음';
  detailTime.textContent = `제출 일시: ${formatDate(app)}`;
  detailAgeBirth.textContent = app.ageBirth || '-';
  detailContact.textContent = app.contact || '-';
  detailSchool.textContent = app.schoolMajor || '-';
  detailRegion.textContent = app.region || '-';
  detailTopics.textContent = app.studyTopicsText || app.studyTopics.join(', ') || '-';
  detailStyles.textContent = app.studyStylesText || app.studyStyles.join(', ') || '-';
  detailNeeds.textContent = app.studyNeedsText || app.studyNeeds.join(', ') || '-';
  detailOffline.textContent = app.offlineStudy || '-';
  detailKakao.textContent = app.kakaoCert || '-';
  detailStory.textContent = app.story || '-';
  detailPraise.textContent = `“${app.bonusPraise || '-'}”`;

  detailStatusSelect.value = app.status || '접수완료';
  detailStatusSelect.setAttribute('data-status', detailStatusSelect.value);
  detailMemoInput.value = app.adminMemo || '';

  detailModal.hidden = false;
  document.body.classList.add('modal-open');
}

function closeDetailModal() {
  detailModal.hidden = true;
  document.body.classList.remove('modal-open');
  selectedAppId = null;
}

detailStatusSelect.addEventListener('change', () => {
  detailStatusSelect.setAttribute('data-status', detailStatusSelect.value);
});

saveDetailBtn.addEventListener('click', async () => {
  if (!selectedAppId) return;
  saveDetailBtn.disabled = true;
  saveDetailBtn.textContent = '저장 중...';
  await updateApplication(selectedAppId, {
    status: detailStatusSelect.value,
    adminMemo: detailMemoInput.value.trim()
  });
  saveDetailBtn.disabled = false;
  saveDetailBtn.textContent = '💾 상태·메모 저장';
});

copyDetailBtn.addEventListener('click', async () => {
  const app = applications.find((a) => a.id === selectedAppId);
  if (!app) return;
  const text = formatApplicationText(app);
  try {
    await navigator.clipboard.writeText(text);
    showToast('📋 지원서 전문을 클립보드에 복사했습니다.');
  } catch {
    showToast('복사에 실패했습니다.', true);
  }
});

deleteDetailBtn.addEventListener('click', async () => {
  const app = applications.find((a) => a.id === selectedAppId);
  if (!app) return;
  const ok = window.confirm(
    `[${app.name}]님의 지원서(${shortId(app.id)})를 정말 삭제하시겠습니까?\n삭제 후에는 복구할 수 없습니다.`
  );
  if (!ok) return;

  deleteDetailBtn.disabled = true;
  await deleteApplication(selectedAppId);
  deleteDetailBtn.disabled = false;
});

closeDetailBtn.addEventListener('click', closeDetailModal);
detailModal.addEventListener('click', (e) => {
  if (e.target === detailModal) closeDetailModal();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !detailModal.hidden) {
    closeDetailModal();
  }
});

/* ==================== EXCEL CSV EXPORT ==================== */
function csvEscape(val) {
  const str = String(val ?? '').replace(/\r?\n/g, ' ');
  return `"${str.replace(/"/g, '""')}"`;
}

exportCsvBtn.addEventListener('click', () => {
  const rowsToExport = getFilteredApplications();
  if (rowsToExport.length === 0) {
    showToast('내보낼 지원서가 없습니다.', true);
    return;
  }

  const headers = [
    '접수번호',
    '상태',
    '제출일시',
    '이름',
    '연락처',
    '나이/출생연도',
    '학교/전공/학년',
    '거주지역',
    '주로 하는 공부',
    '혼자 공부 스타일',
    '공부 시 필요한 것',
    '정기 대면(월2회)',
    '카톡 인증(주3회)',
    '지원동기 및 기대',
    '받고 싶은 칭찬',
    '운영진 메모'
  ];

  const lines = [
    headers.map(csvEscape).join(','),
    ...rowsToExport.map((app) =>
      [
        shortId(app.id),
        app.status,
        formatDate(app),
        app.name,
        app.contact || '',
        app.ageBirth,
        app.schoolMajor,
        app.region,
        app.studyTopicsText || app.studyTopics.join(', '),
        app.studyStylesText || app.studyStyles.join(', '),
        app.studyNeedsText || app.studyNeeds.join(', '),
        app.offlineStudy,
        app.kakaoCert,
        app.story,
        app.bonusPraise,
        app.adminMemo
      ]
        .map(csvEscape)
        .join(',')
    )
  ];

  // UTF-8 BOM for clean Korean display in Excel
  const blob = new Blob(['\uFEFF' + lines.join('\n')], {
    type: 'text/csv;charset=utf-8;'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `무공칭_2기_지원서_${today}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast(`📥 ${rowsToExport.length}건 CSV 파일 다운로드 완료!`);
});

/* ==================== BOOTSTRAP ==================== */
(async function init() {
  // Check existing session cookie silently
  try {
    const res = await fetch(API_URL, { method: 'GET' });
    if (res.ok) {
      const data = await res.json();
      applications = Array.isArray(data.applications) ? data.applications : [];
      showDashboardView();
      const nowTime = new Intl.DateTimeFormat('ko-KR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).format(new Date());
      lastSyncText.textContent = `SYNC ${nowTime}`;
      renderAll();
      return;
    }
  } catch {
    // Ignore and show login screen
  }

  showLoginView();
})();
