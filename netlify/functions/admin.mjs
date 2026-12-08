import crypto from 'node:crypto';

export const config = {
  path: '/api/admin'
};

const COOKIE_NAME = 'mgc_admin_session';
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days
const ALLOWED_STATUSES = new Set(['접수완료', '검토중', '합격', '보류', '불합격']);

let cachedAccessToken = null;
let cachedTokenExpiresAt = 0;

/* ==================== HELPERS ==================== */
function base64Url(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function timingSafeCompare(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signSession(expTs, secret) {
  const payload = `admin.${expTs}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifySession(req) {
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || '';
  if (!secret) return false;

  const cookieHeader = req.headers.get('cookie') || '';
  const match = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`));

  if (!match) return false;
  const raw = decodeURIComponent(match.slice(COOKIE_NAME.length + 1));
  const parts = raw.split('.');
  if (parts.length !== 3 || parts[0] !== 'admin') return false;

  const expTs = Number(parts[1]);
  if (!Number.isFinite(expTs) || Date.now() > expTs) return false;

  const expected = signSession(expTs, secret);
  return timingSafeCompare(raw, expected);
}

function makeCookieHeader(value, maxAge, isHttps) {
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(value)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${maxAge}`
  ];
  if (isHttps) attrs.push('Secure');
  return attrs.join('; ');
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders
    }
  });
}

/* ==================== GOOGLE SERVICE ACCOUNT OAUTH ==================== */
async function getGoogleAccessToken() {
  if (cachedAccessToken && Date.now() < cachedTokenExpiresAt - 60_000) {
    return cachedAccessToken;
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKeyB64 = process.env.FIREBASE_PRIVATE_KEY_B64;
  if (!clientEmail || !privateKeyB64) {
    throw new Error('Firebase 서비스 계정 환경 변수가 설정되지 않았습니다.');
  }

  const privateKey = Buffer.from(privateKeyB64, 'base64').toString('utf8');
  const now = Math.floor(Date.now() / 1000);

  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600
    })
  );

  const unsignedJwt = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsignedJwt);
  const signature = base64Url(signer.sign(privateKey));
  const assertion = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion
    })
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Google OAuth 토큰 발급 실패 (${tokenRes.status}): ${errText.slice(0, 180)}`);
  }

  const tokenData = await tokenRes.json();
  cachedAccessToken = tokenData.access_token;
  cachedTokenExpiresAt = Date.now() + (tokenData.expires_in || 3600) * 1000;
  return cachedAccessToken;
}

/* ==================== FIRESTORE VALUE DECODER ==================== */
function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map(decodeFirestoreValue);
  }
  if ('mapValue' in val) {
    const out = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function decodeDocument(doc) {
  const id = (doc.name || '').split('/').pop() || '';
  const fields = doc.fields || {};
  const data = {};
  for (const [k, v] of Object.entries(fields)) {
    data[k] = decodeFirestoreValue(v);
  }

  return {
    id,
    name: data.name || '',
    ageBirth: data.ageBirth || '',
    schoolMajor: data.schoolMajor || '',
    region: data.region || '',
    contact: data.contact || '',
    studyTopics: Array.isArray(data.studyTopics) ? data.studyTopics : [],
    studyTopicsText: data.studyTopicsText || '',
    studyStyles: Array.isArray(data.studyStyles) ? data.studyStyles : [],
    studyStylesText: data.studyStylesText || '',
    studyNeeds: Array.isArray(data.studyNeeds) ? data.studyNeeds : [],
    studyNeedsText: data.studyNeedsText || '',
    offlineStudy: data.offlineStudy || '',
    kakaoCert: data.kakaoCert || '',
    story: data.story || '',
    bonusPraise: data.bonusPraise || '',
    submittedAtKst: data.submittedAtKst || '',
    createdAt: data.createdAt || doc.createTime || '',
    updatedAt: data.updatedAt || doc.updateTime || '',
    status: ALLOWED_STATUSES.has(data.status) ? data.status : '접수완료',
    adminMemo: typeof data.adminMemo === 'string' ? data.adminMemo : ''
  };
}

function firestoreBaseUrl() {
  const projectId = process.env.FIREBASE_PROJECT_ID || 'mugongching-form';
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/applications`;
}

/* ==================== MAIN HANDLER ==================== */
export default async function handler(req) {
  const url = new URL(req.url);
  const isHttps = url.protocol === 'https:';

  try {
    // POST: login / logout
    if (req.method === 'POST') {
      const body = await req.json().catch(() => ({}));

      if (body.action === 'logout') {
        return jsonResponse(
          { ok: true },
          200,
          { 'Set-Cookie': makeCookieHeader('', 0, isHttps) }
        );
      }

      if (body.action === 'login') {
        const expectedPw = process.env.ADMIN_PASSWORD || '';
        const secret = process.env.ADMIN_SESSION_SECRET || expectedPw;
        const inputPw = typeof body.password === 'string' ? body.password : '';

        if (!expectedPw || !timingSafeCompare(inputPw, expectedPw)) {
          return jsonResponse({ error: '비밀번호가 일치하지 않습니다.' }, 401);
        }

        const expTs = Date.now() + SESSION_TTL_SEC * 1000;
        const cookieVal = signSession(expTs, secret);
        return jsonResponse(
          { ok: true },
          200,
          { 'Set-Cookie': makeCookieHeader(cookieVal, SESSION_TTL_SEC, isHttps) }
        );
      }

      return jsonResponse({ error: '지원하지 않는 요청입니다.' }, 400);
    }

    // All other methods require authenticated admin session
    if (!verifySession(req)) {
      return jsonResponse({ error: '관리자 인증이 필요합니다.' }, 401);
    }

    const accessToken = await getGoogleAccessToken();
    const authHeader = { Authorization: `Bearer ${accessToken}` };

    // GET: list all applications
    if (req.method === 'GET') {
      const allDocs = [];
      let pageToken = '';

      do {
        const listUrl = new URL(firestoreBaseUrl());
        listUrl.searchParams.set('pageSize', '200');
        if (pageToken) listUrl.searchParams.set('pageToken', pageToken);

        const res = await fetch(listUrl.toString(), { headers: authHeader });
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`Firestore 목록 조회 실패 (${res.status}): ${text.slice(0, 180)}`);
        }

        const payload = await res.json();
        if (Array.isArray(payload.documents)) {
          allDocs.push(...payload.documents.map(decodeDocument));
        }
        pageToken = payload.nextPageToken || '';
      } while (pageToken);

      // Sort newest first
      allDocs.sort((a, b) => {
        const tA = Date.parse(a.createdAt || '') || 0;
        const tB = Date.parse(b.createdAt || '') || 0;
        return tB - tA;
      });

      return jsonResponse({ ok: true, applications: allDocs });
    }

    // PATCH: update status and/or adminMemo
    if (req.method === 'PATCH') {
      const body = await req.json().catch(() => ({}));
      const id = typeof body.id === 'string' ? body.id.trim() : '';
      if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
        return jsonResponse({ error: '유효하지 않은 문서 ID입니다.' }, 400);
      }

      const fields = {
        updatedAt: { timestampValue: new Date().toISOString() }
      };
      const maskParams = ['updatedAt'];

      if (typeof body.status === 'string') {
        if (!ALLOWED_STATUSES.has(body.status)) {
          return jsonResponse({ error: '유효하지 않은 상태 값입니다.' }, 400);
        }
        fields.status = { stringValue: body.status };
        maskParams.push('status');
      }

      if (typeof body.adminMemo === 'string') {
        fields.adminMemo = { stringValue: body.adminMemo.slice(0, 2000) };
        maskParams.push('adminMemo');
      }

      const patchUrl = new URL(`${firestoreBaseUrl()}/${encodeURIComponent(id)}`);
      maskParams.forEach((field) => patchUrl.searchParams.append('updateMask.fieldPaths', field));

      const res = await fetch(patchUrl.toString(), {
        method: 'PATCH',
        headers: {
          ...authHeader,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ fields })
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Firestore 업데이트 실패 (${res.status}): ${text.slice(0, 180)}`);
      }

      const updated = decodeDocument(await res.json());
      return jsonResponse({ ok: true, application: updated });
    }

    // DELETE: delete application by ID
    if (req.method === 'DELETE') {
      const body = await req.json().catch(() => ({}));
      const id = typeof body.id === 'string' ? body.id.trim() : '';
      if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
        return jsonResponse({ error: '유효하지 않은 문서 ID입니다.' }, 400);
      }

      const delUrl = `${firestoreBaseUrl()}/${encodeURIComponent(id)}`;
      const res = await fetch(delUrl, {
        method: 'DELETE',
        headers: authHeader
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Firestore 삭제 실패 (${res.status}): ${text.slice(0, 180)}`);
      }

      return jsonResponse({ ok: true, deletedId: id });
    }

    return jsonResponse({ error: '허용되지 않은 메서드입니다.' }, 405);
  } catch (err) {
    console.error('[admin function error]', err);
    return jsonResponse({ error: err.message || '서버 오류가 발생했습니다.' }, 500);
  }
}
