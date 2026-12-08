import { saveApplicationToFirestore } from './firebase-config.js';

/* ==================== 1. PLAYFUL PRAISE DISPENSER ==================== */
const SAMPLE_PRAISES = [
  '지원서 링크 누른 것만으로도 이미 상위 1% 갓생러 🤓',
  '어? 지금 스크롤 내리면서 글 읽고 있어? 집중력 미쳤다 진짜 👏',
  '공부할 마음을 먹었다는 것 자체가 대단한 거 알지? ⚡️',
  '오늘도 살아 숨 쉬고 있는 너, 존재 자체로 100점 만점에 200점 ❤️',
  '너 딱 보니까 무공칭 오면 공부왕 될 관상이다. 무조건 된다!',
  '“공부하기 싫다”를 솔직하게 인정하는 용기, 아주 멋져요 👍',
  '지금 이 버튼 누른 손가락 근육마저 성실해 보인다… 대단해 ⚡️',
  '너 없었으면 우리 스터디 분위기 안 살았을 듯! 어서 와요 🔥',
  '아직 책 안 폈어도 괜찮아, 지원서 쓰는 것도 공부의 시작이야 🤓',
  '칭찬은 고래도 춤추게 하고, 너는 오늘 당장 필기구 잡게 만든다!'
];

const praiseTasteBtn = document.getElementById('praiseTasteBtn');
const praiseBubble = document.getElementById('praiseBubble');
const praiseBubbleText = document.getElementById('praiseBubbleText');
let lastPraiseIdx = -1;

if (praiseTasteBtn && praiseBubble && praiseBubbleText) {
  praiseTasteBtn.addEventListener('click', () => {
    let nextIdx;
    do {
      nextIdx = Math.floor(Math.random() * SAMPLE_PRAISES.length);
    } while (nextIdx === lastPraiseIdx && SAMPLE_PRAISES.length > 1);
    lastPraiseIdx = nextIdx;

    praiseBubbleText.textContent = SAMPLE_PRAISES[nextIdx];
    praiseBubble.classList.remove('is-pop');
    void praiseBubble.offsetWidth;
    praiseBubble.classList.add('is-pop');
  });
}

/* ==================== 2. FORM STATE & PROGRESS HUD ==================== */
const form = document.getElementById('mugongchingForm');
const formSection = document.getElementById('application-form');
const progressHud = document.getElementById('progressHud');
const hudCount = document.getElementById('hudCount');
const hudPraise = document.getElementById('hudPraise');
const hudFill = document.getElementById('hudFill');
const hudProgressBar = document.getElementById('hudProgressBar');

const TOTAL_QUESTIONS = 12;

const PROGRESS_PRAISES = [
  { min: 0, text: '시작이 반! 벌써 멋지다 ⚡️' },
  { min: 1, text: '첫 칸 채웠다! 기세 너무 좋은데요?! 👏' },
  { min: 3, text: '오, 술술 잘 쓰시네요! 아주 칭찬해 🤓' },
  { min: 6, text: '벌써 절반 돌파! 집중력 최고다 🔥' },
  { min: 8, text: '와, 진짜 꾸준하다! 조금만 더 힘내요 ⚡️' },
  { min: 10, text: '거의 다 왔어요! 마지막 칭찬만 고르면 끝 🏆' },
  { min: 12, text: '12/12 완벽 클리어! 지원서 작성 천재시네요 ❤️' }
];

const TEXT_FIELDS = [
  { id: 'q1_name', block: 'q1' },
  { id: 'q2_age_birth', block: 'q2' },
  { id: 'q3_school_major', block: 'q3' },
  { id: 'q4_region', block: 'q4' },
  { id: 'q_contact', block: 'q_contact' },
  { id: 'q10_story', block: 'q10' }
];

const CHECKBOX_GROUPS = [
  { name: 'q5_study_topic', otherId: 'q5_study_topic_other', block: 'q5' },
  { name: 'q6_study_style', otherId: 'q6_study_style_other', block: 'q6' },
  { name: 'q7_study_need', otherId: 'q7_study_need_other', block: 'q7' }
];

const RADIO_GROUPS = [
  { name: 'q8_offline_study', block: 'q8' },
  { name: 'q9_kakao_cert', block: 'q9' },
  { name: 'bonus_praise', block: 'bonus' }
];

function getQuestionBlock(key) {
  return form.querySelector(`[data-question="${key}"]`);
}

function clearBlockError(blockEl) {
  if (!blockEl) return;
  blockEl.classList.remove('has-error');
  const errEl = blockEl.querySelector('.field-error');
  if (errEl) errEl.textContent = '';
}

function setBlockError(blockEl, message) {
  if (!blockEl) return;
  blockEl.classList.add('has-error');
  const errEl = blockEl.querySelector('.field-error');
  if (errEl) errEl.textContent = message;
}

function updateProgress() {
  let completed = 0;

  TEXT_FIELDS.forEach(({ id, block }) => {
    const input = document.getElementById(id);
    const blockEl = getQuestionBlock(block);
    const filled = Boolean(input && input.value.trim().length > 0);
    if (blockEl) blockEl.classList.toggle('is-filled', filled);
    if (filled) {
      completed += 1;
      clearBlockError(blockEl);
    }
  });

  CHECKBOX_GROUPS.forEach(({ name, block }) => {
    const checked = form.querySelectorAll(`input[name="${name}"]:checked`);
    const blockEl = getQuestionBlock(block);
    if (checked.length > 0) {
      completed += 1;
      clearBlockError(blockEl);
    }
  });

  RADIO_GROUPS.forEach(({ name, block }) => {
    const checked = form.querySelector(`input[name="${name}"]:checked`);
    const blockEl = getQuestionBlock(block);
    if (checked) {
      completed += 1;
      clearBlockError(blockEl);
    }
  });

  const pct = Math.round((completed / TOTAL_QUESTIONS) * 100);
  if (hudCount) hudCount.textContent = `${completed} / ${TOTAL_QUESTIONS}`;
  if (hudFill) hudFill.style.width = `${pct}%`;
  if (hudProgressBar) hudProgressBar.setAttribute('aria-valuenow', String(completed));

  if (hudPraise) {
    let currentMsg = PROGRESS_PRAISES[0].text;
    for (const step of PROGRESS_PRAISES) {
      if (completed >= step.min) currentMsg = step.text;
    }
    hudPraise.textContent = currentMsg;
  }
}

function updateHudVisibility() {
  if (!formSection || !progressHud) return;
  const rect = formSection.getBoundingClientRect();
  const shouldShow = rect.top < 140;
  progressHud.classList.toggle('is-visible', shouldShow);
}

window.addEventListener('scroll', updateHudVisibility, { passive: true });
updateHudVisibility();

/* ==================== 3. CONDITIONAL "기타" INPUTS ==================== */
form.querySelectorAll('[data-other-trigger]').forEach((checkbox) => {
  const wrapId = checkbox.getAttribute('data-other-trigger');
  const wrapEl = document.getElementById(wrapId);
  if (!wrapEl) return;
  const textInput = wrapEl.querySelector('input[type="text"]');

  checkbox.addEventListener('change', () => {
    if (checkbox.checked) {
      wrapEl.hidden = false;
      if (textInput) {
        setTimeout(() => textInput.focus(), 60);
      }
    } else {
      wrapEl.hidden = true;
      if (textInput) textInput.value = '';
    }
  });
});

/* ==================== 4. Q10 TEXTAREA CHEER & COUNTER ==================== */
const q10Textarea = document.getElementById('q10_story');
const textareaCount = document.getElementById('textareaCount');
const textareaCheer = document.getElementById('textareaCheer');

function updateTextareaUI() {
  if (!q10Textarea || !textareaCount || !textareaCheer) return;
  const len = q10Textarea.value.trim().length;
  textareaCount.textContent = `${len}자`;

  if (len === 0) {
    textareaCheer.textContent = '짧아도 진심이면 무조건 칭찬해 드림 🤓';
    textareaCheer.classList.remove('is-hyped');
  } else if (len < 25) {
    textareaCheer.textContent = '좋아요! 솔직하게 적어주셔서 감사해요 ⚡️';
    textareaCheer.classList.add('is-hyped');
  } else if (len < 80) {
    textareaCheer.textContent = '오! 정성이 느껴지는데요? 이미 합격 기운 물씬 👏';
    textareaCheer.classList.add('is-hyped');
  } else {
    textareaCheer.textContent = '와, 진심이 꽉꽉 담겼다! 읽으면서 칭찬 폭격 예정 ❤️';
    textareaCheer.classList.add('is-hyped');
  }
}

if (q10Textarea) {
  q10Textarea.addEventListener('input', updateTextareaUI);
}

form.addEventListener('input', updateProgress);
form.addEventListener('change', updateProgress);
updateProgress();

/* ==================== 5. VALIDATION & SUBMISSION (FIREBASE + NETLIFY) ==================== */
const submitBtn = document.getElementById('submitBtn');
const submitLabel = submitBtn ? submitBtn.querySelector('.submit-btn__label') : null;
const submitError = document.getElementById('submitError');
let lastSummaryText = '';

function validateForm() {
  let firstInvalidBlock = null;

  const textMessages = {
    q1: '이름을 알려주세요!',
    q2: '나이와 출생연도를 입력해 주세요!',
    q3: '학교·전공·학년 (또는 휴학/졸업 여부)을 입력해 주세요!',
    q4: '거주 지역을 알려주세요!',
    q_contact: '연락처(전화번호 또는 카카오톡 ID)를 입력해 주세요!',
    q10: '지원 동기와 기대하는 점을 한 줄이라도 적어주세요!'
  };

  TEXT_FIELDS.forEach(({ id, block }) => {
    const input = document.getElementById(id);
    const blockEl = getQuestionBlock(block);
    if (!input || !input.value.trim()) {
      setBlockError(blockEl, textMessages[block]);
      if (!firstInvalidBlock) firstInvalidBlock = blockEl;
    } else {
      clearBlockError(blockEl);
    }
  });

  CHECKBOX_GROUPS.forEach(({ name, otherId, block }) => {
    const checked = Array.from(form.querySelectorAll(`input[name="${name}"]:checked`));
    const blockEl = getQuestionBlock(block);
    if (checked.length === 0) {
      setBlockError(blockEl, '최소 1개 이상 선택해 주세요!');
      if (!firstInvalidBlock) firstInvalidBlock = blockEl;
      return;
    }

    const otherChecked = checked.some((el) => el.value === '기타');
    const otherInput = document.getElementById(otherId);
    if (otherChecked && otherInput && !otherInput.value.trim()) {
      setBlockError(blockEl, '‘기타’ 항목의 내용을 간단히 적어주세요!');
      if (!firstInvalidBlock) firstInvalidBlock = blockEl;
      return;
    }

    clearBlockError(blockEl);
  });

  RADIO_GROUPS.forEach(({ name, block }) => {
    const checked = form.querySelector(`input[name="${name}"]:checked`);
    const blockEl = getQuestionBlock(block);
    if (!checked) {
      setBlockError(
        blockEl,
        block === 'bonus'
          ? '가장 받고 싶은 칭찬을 하나 골라주세요 🏆'
          : '항목을 선택해 주세요!'
      );
      if (!firstInvalidBlock) firstInvalidBlock = blockEl;
    } else {
      clearBlockError(blockEl);
    }
  });

  if (firstInvalidBlock) {
    firstInvalidBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const focusable = firstInvalidBlock.querySelector('input:not([type="hidden"]), textarea');
    if (focusable) {
      setTimeout(() => focusable.focus({ preventScroll: true }), 350);
    }
    return false;
  }

  return true;
}

function getGroupValuesArray(name, otherId) {
  return Array.from(form.querySelectorAll(`input[name="${name}"]:checked`)).map((el) => {
    if (el.value === '기타') {
      const otherInput = document.getElementById(otherId);
      const detail = otherInput ? otherInput.value.trim() : '';
      return detail ? `기타 (${detail})` : '기타';
    }
    return el.value;
  });
}

function collectApplicationPayload() {
  const name = document.getElementById('q1_name').value.trim();
  const ageBirth = document.getElementById('q2_age_birth').value.trim();
  const schoolMajor = document.getElementById('q3_school_major').value.trim();
  const region = document.getElementById('q4_region').value.trim();
  const contact = document.getElementById('q_contact').value.trim();

  const studyTopics = getGroupValuesArray('q5_study_topic', 'q5_study_topic_other');
  const studyTopicOther = document.getElementById('q5_study_topic_other').value.trim();
  const studyStyles = getGroupValuesArray('q6_study_style', 'q6_study_style_other');
  const studyStyleOther = document.getElementById('q6_study_style_other').value.trim();
  const studyNeeds = getGroupValuesArray('q7_study_need', 'q7_study_need_other');
  const studyNeedOther = document.getElementById('q7_study_need_other').value.trim();

  const offlineStudy = form.querySelector('input[name="q8_offline_study"]:checked')?.value || '';
  const kakaoCert = form.querySelector('input[name="q9_kakao_cert"]:checked')?.value || '';
  const story = document.getElementById('q10_story').value.trim();
  const bonusPraise = form.querySelector('input[name="bonus_praise"]:checked')?.value || '';

  const firestoreData = {
    name,
    ageBirth,
    schoolMajor,
    region,
    contact,
    studyTopics,
    studyTopicsText: studyTopics.join(', '),
    studyTopicOther,
    studyStyles,
    studyStylesText: studyStyles.join(', '),
    studyStyleOther,
    studyNeeds,
    studyNeedsText: studyNeeds.join(', '),
    studyNeedOther,
    offlineStudy,
    kakaoCert,
    story,
    bonusPraise
  };

  const formattedSummary = [
    '⚡️ [무공칭 2기 지원서]',
    '',
    '01. 기본 정보',
    `- 이름: ${name}`,
    `- 나이/출생연도: ${ageBirth}`,
    `- 학교/전공/학년: ${schoolMajor}`,
    `- 거주 지역: ${region}`,
    `- 연락처: ${contact}`,
    '',
    '02. 공부 스타일',
    `- 주로 하는 공부: ${firestoreData.studyTopicsText}`,
    `- 혼자 공부할 때 모습: ${firestoreData.studyStylesText}`,
    `- 공부할 때 필요한 것: ${firestoreData.studyNeedsText}`,
    '',
    '03. 활동 참여',
    `- 정기 대면 스터디 (월 2회 이상): ${offlineStudy}`,
    `- 카톡 공부 인증 (주 3회 이상): ${kakaoCert}`,
    '',
    '04. 무공칭 이야기',
    `${story}`,
    '',
    'BONUS 🏆 받고 싶은 칭찬',
    `- ${bonusPraise}`
  ].join('\n');

  return { firestoreData, formattedSummary };
}

function encodeFormDataForNetlify(data) {
  const params = new URLSearchParams();
  params.append('form-name', 'mugongching-2nd');
  params.append('q1_name', data.name);
  params.append('q2_age_birth', data.ageBirth);
  params.append('q3_school_major', data.schoolMajor);
  params.append('q4_region', data.region);
  params.append('contact', data.contact);
  params.append('q5_study_topic', data.studyTopicsText);
  params.append('q5_study_topic_other', data.studyTopicOther);
  params.append('q6_study_style', data.studyStylesText);
  params.append('q6_study_style_other', data.studyStyleOther);
  params.append('q7_study_need', data.studyNeedsText);
  params.append('q7_study_need_other', data.studyNeedOther);
  params.append('q8_offline_study', data.offlineStudy);
  params.append('q9_kakao_cert', data.kakaoCert);
  params.append('q10_story', data.story);
  params.append('bonus_praise', data.bonusPraise);
  return params.toString();
}

function resetFormUI() {
  form.reset();
  form.querySelectorAll('.other-input-wrap').forEach((wrap) => {
    wrap.hidden = true;
  });
  updateTextareaUI();
  updateProgress();
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submitError) submitError.textContent = '';

  if (!validateForm()) return;

  const { firestoreData, formattedSummary } = collectApplicationPayload();
  lastSummaryText = formattedSummary;

  if (submitBtn && submitLabel) {
    submitBtn.disabled = true;
    submitLabel.textContent = '⚡️ 지원서 저장 중...';
  }

  let firestoreDocId = '';
  let netlifySaved = false;

  // 1) Save primary record to Firebase Cloud Firestore
  const firestorePromise = saveApplicationToFirestore(firestoreData)
    .then((docId) => {
      firestoreDocId = docId;
      return true;
    })
    .catch((err) => {
      console.error('Firebase Firestore save failed:', err);
      return false;
    });

  // 2) Also submit backup record to Netlify Forms when hosted on HTTP(S)
  const netlifyPromise =
    window.location.protocol === 'http:' || window.location.protocol === 'https:'
      ? fetch('/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: encodeFormDataForNetlify(firestoreData)
        })
          .then((res) => {
            netlifySaved = res.ok;
            return res.ok;
          })
          .catch(() => false)
      : Promise.resolve(false);

  const [firestoreSaved] = await Promise.all([firestorePromise, netlifyPromise]);

  if (submitBtn && submitLabel) {
    submitBtn.disabled = false;
    submitLabel.textContent = '⚡️ 무공칭 2기 지원서 제출하기';
  }

  if (!firestoreSaved && !netlifySaved) {
    if (submitError) {
      submitError.textContent =
        '지원서 전송 중 네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요!';
    }
    return;
  }

  openSuccessModal(firestoreData.name, firestoreData.bonusPraise, firestoreDocId);
  resetFormUI();
});

/* ==================== 6. SUCCESS MODAL & NEON CONFETTI ==================== */
const successModal = document.getElementById('successModal');
const modalApplicantName = document.getElementById('modalApplicantName');
const modalApplicantName2 = document.getElementById('modalApplicantName2');
const modalChosenPraise = document.getElementById('modalChosenPraise');
const modalReceiptNo = document.getElementById('modalReceiptNo');
const closeModalBtn = document.getElementById('closeModalBtn');
const doneModalBtn = document.getElementById('doneModalBtn');
const copySummaryBtn = document.getElementById('copySummaryBtn');
const copyFeedback = document.getElementById('copyFeedback');
const confettiCanvas = document.getElementById('confettiCanvas');
let confettiAnimId = null;

function openSuccessModal(name, praise, docId) {
  if (!successModal) return;
  if (modalApplicantName) modalApplicantName.textContent = name || '지원자';
  if (modalApplicantName2) modalApplicantName2.textContent = name || '지원자';
  if (modalChosenPraise) modalChosenPraise.textContent = `“${praise}”`;
  if (copyFeedback) copyFeedback.textContent = '';

  if (modalReceiptNo) {
    if (docId) {
      modalReceiptNo.textContent = `RECEIPT #${docId.slice(0, 6).toUpperCase()}`;
      modalReceiptNo.hidden = false;
    } else {
      modalReceiptNo.hidden = true;
    }
  }

  successModal.hidden = false;
  document.body.classList.add('modal-open');
  launchNeonConfetti();
}

function closeSuccessModal() {
  if (!successModal) return;
  successModal.hidden = true;
  document.body.classList.remove('modal-open');
  if (confettiAnimId) {
    cancelAnimationFrame(confettiAnimId);
    confettiAnimId = null;
  }
}

if (closeModalBtn) closeModalBtn.addEventListener('click', closeSuccessModal);
if (doneModalBtn) doneModalBtn.addEventListener('click', closeSuccessModal);

if (successModal) {
  successModal.addEventListener('click', (e) => {
    if (e.target === successModal) closeSuccessModal();
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && successModal && !successModal.hidden) {
    closeSuccessModal();
  }
});

if (copySummaryBtn) {
  copySummaryBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(lastSummaryText);
      if (copyFeedback) copyFeedback.textContent = '⚡️ 클립보드에 복사 완료! 어디든 붙여넣기 할 수 있어요.';
    } catch {
      const temp = document.createElement('textarea');
      temp.value = lastSummaryText;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      if (copyFeedback) copyFeedback.textContent = '⚡️ 지원서 내용이 복사되었습니다!';
    }
  });
}

function launchNeonConfetti() {
  if (!confettiCanvas) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const ctx = confettiCanvas.getContext('2d');
  if (!ctx) return;

  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;

  const colors = ['#ebff8a', '#c8ff2e', '#39ff14', '#ffd966', '#f4f2ea'];
  const particles = Array.from({ length: 75 }, () => ({
    x: confettiCanvas.width * (0.2 + Math.random() * 0.6),
    y: confettiCanvas.height * 0.35 + (Math.random() - 0.5) * 80,
    vx: (Math.random() - 0.5) * 11,
    vy: -Math.random() * 11 - 3,
    size: Math.random() * 7 + 4,
    color: colors[Math.floor(Math.random() * colors.length)],
    rotation: Math.random() * Math.PI * 2,
    vRot: (Math.random() - 0.5) * 0.25,
    alpha: 1
  }));

  function draw() {
    ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    let alive = 0;

    particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.28;
      p.vx *= 0.985;
      p.rotation += p.vRot;
      p.alpha -= 0.011;

      if (p.alpha > 0.02 && p.y < confettiCanvas.height + 30) {
        alive += 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
    });

    if (alive > 0) {
      confettiAnimId = requestAnimationFrame(draw);
    } else {
      ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      confettiAnimId = null;
    }
  }

  if (confettiAnimId) cancelAnimationFrame(confettiAnimId);
  confettiAnimId = requestAnimationFrame(draw);
}
