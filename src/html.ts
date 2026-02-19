export const loginHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Login — DBSC Demo</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Inter', sans-serif;
      background: #0f1117;
      color: #e2e8f0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .card {
      background: #1a1d27;
      border: 1px solid #2d3148;
      border-radius: 16px;
      padding: 48px 44px;
      width: 100%;
      max-width: 420px;
      box-shadow: 0 0 60px rgba(99, 102, 241, 0.08);
    }

    .logo {
      text-align: center;
      margin-bottom: 32px;
    }

    .logo-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 56px;
      height: 56px;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      border-radius: 16px;
      margin-bottom: 16px;
      font-size: 28px;
      box-shadow: 0 8px 24px rgba(99, 102, 241, 0.35);
    }

    h1 {
      font-size: 22px;
      font-weight: 700;
      color: #f1f5f9;
    }

    .subtitle {
      font-size: 13px;
      color: #64748b;
      margin-top: 4px;
    }

    label {
      display: block;
      font-size: 13px;
      font-weight: 500;
      color: #94a3b8;
      margin-bottom: 6px;
      margin-top: 20px;
    }

    input[type="text"], input[type="password"] {
      width: 100%;
      padding: 11px 14px;
      background: #0f1117;
      border: 1px solid #2d3148;
      border-radius: 8px;
      color: #e2e8f0;
      font-size: 15px;
      font-family: inherit;
      transition: border-color 0.15s;
      outline: none;
    }

    input:focus {
      border-color: #6366f1;
      box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15);
    }

    .btn {
      display: block;
      width: 100%;
      margin-top: 28px;
      padding: 13px;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      color: #fff;
      border: none;
      border-radius: 8px;
      font-size: 15px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      transition: opacity 0.15s, transform 0.1s;
    }

    .btn:hover { opacity: 0.9; transform: translateY(-1px); }
    .btn:active { transform: translateY(0); }

    .notice {
      margin-top: 20px;
      padding: 12px 14px;
      background: rgba(99, 102, 241, 0.08);
      border: 1px solid rgba(99, 102, 241, 0.2);
      border-radius: 8px;
      font-size: 12px;
      color: #818cf8;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">
      <div class="logo-icon">🔐</div>
      <h1>DBSC Demo</h1>
      <p class="subtitle">Device Bound Session Credentials</p>
    </div>

    <form method="POST" action="/login">
      <label for="username">Username</label>
      <input id="username" type="text" name="username" value="testuser" required autocomplete="username">

      <label for="password">Password</label>
      <input id="password" type="password" name="password" value="password" required autocomplete="current-password">

      <button class="btn" type="submit">Sign In</button>
    </form>

    <div class="notice">
      Any username / password accepted.<br>
      Server sends <code>Secure-Session-Registration</code> header on login.<br>
      Chrome (with DBSC flags) handles registration natively.<br>
      JS simulator is available as fallback for browsers without DBSC support.
    </div>
  </div>
</body>
</html>`;

// ─────────────────────────────────────────────────────────────────────────────
//  Home page — Hybrid mode
//
//  Two modes of operation:
//  A) Native Chrome DBSC:  Chrome handles everything after seeing
//     Secure-Session-Registration header. Dashboard polls /api/status.
//  B) JS Simulator (fallback): For browsers without DBSC support.
//     Manual buttons to register device and refresh cookie.
// ─────────────────────────────────────────────────────────────────────────────

export const homeHtml = (username: string, sessionId: string, isDbsc: boolean, isRegistered: boolean) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>DBSC Demo — Home</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Inter', sans-serif;
      background: #0f1117;
      color: #e2e8f0;
      min-height: 100vh;
      padding: 28px 24px 60px;
    }

    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      max-width: 960px;
      margin: 0 auto 28px;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 18px;
      font-weight: 700;
      color: #f1f5f9;
    }

    .brand-icon {
      width: 36px;
      height: 36px;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
    }

    .logout {
      font-size: 13px;
      color: #64748b;
      text-decoration: none;
      padding: 6px 14px;
      border: 1px solid #2d3148;
      border-radius: 6px;
      transition: color 0.15s, border-color 0.15s;
    }
    .logout:hover { color: #e2e8f0; border-color: #475569; }

    .grid {
      max-width: 960px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
    }

    @media (max-width: 720px) { .grid { grid-template-columns: 1fr; } }

    .card {
      background: #1a1d27;
      border: 1px solid #2d3148;
      border-radius: 14px;
      padding: 24px;
    }

    .card.full { grid-column: 1 / -1; }

    .card-title {
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #64748b;
      margin-bottom: 16px;
    }

    /* Status badge */
    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 10px 16px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
      margin-bottom: 16px;
      width: 100%;
      transition: all 0.4s ease;
    }
    .status-badge.dbsc {
      background: rgba(16, 185, 129, 0.1);
      border: 1px solid rgba(16, 185, 129, 0.25);
      color: #10b981;
    }
    .status-badge.standard {
      background: rgba(245, 158, 11, 0.1);
      border: 1px solid rgba(245, 158, 11, 0.25);
      color: #f59e0b;
    }
    .status-badge.registered {
      background: rgba(96, 165, 250, 0.1);
      border: 1px solid rgba(96, 165, 250, 0.25);
      color: #60a5fa;
    }

    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: currentColor;
      animation: pulse 2s infinite;
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.4; }
    }

    .info-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
      padding: 8px 0;
      border-bottom: 1px solid #1e2235;
    }
    .info-row:last-child { border-bottom: none; }
    .info-label { color: #64748b; }
    .info-value {
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
      color: #a5b4fc;
      transition: color 0.3s;
    }

    /* Steps */
    .steps { display: flex; flex-direction: column; gap: 8px; }
    .step {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      font-size: 12.5px;
      color: #94a3b8;
      line-height: 1.5;
    }
    .step-num {
      flex-shrink: 0;
      width: 20px; height: 20px;
      border-radius: 50%;
      background: #2d3148;
      color: #818cf8;
      font-size: 11px; font-weight: 700;
      display: flex; align-items: center; justify-content: center;
      margin-top: 1px;
      transition: all 0.3s;
    }
    .step.done .step-num { background: rgba(16,185,129,0.15); color: #10b981; }
    .step.active .step-num { background: rgba(99,102,241,0.2); color: #818cf8; animation: pulse 1.5s infinite; }
    .step.waiting .step-num { background: rgba(245,158,11,0.15); color: #f59e0b; animation: pulse 1s infinite; }

    /* Console / Event log */
    #console {
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
      background: #080a10;
      border: 1px solid #1e2235;
      border-radius: 8px;
      padding: 14px;
      max-height: 280px;
      overflow-y: auto;
      line-height: 1.7;
    }

    .log-info     { color: #94a3b8; }
    .log-send     { color: #818cf8; }
    .log-receive  { color: #c084fc; }
    .log-success  { color: #10b981; }
    .log-warning  { color: #f59e0b; }
    .log-error    { color: #f87171; }
    .log-header   { color: #60a5fa; font-style: italic; }

    /* Buttons */
    .btn-row { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 16px; }
    .btn {
      padding: 9px 18px;
      border: none;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      transition: opacity 0.15s, transform 0.1s;
    }
    .btn:hover:not(:disabled) { opacity: 0.85; transform: translateY(-1px); }
    .btn:active:not(:disabled) { transform: translateY(0); }
    .btn:disabled { opacity: 0.35; cursor: not-allowed; }
    .btn-primary { background: linear-gradient(135deg, #6366f1, #8b5cf6); color: #fff; }
    .btn-secondary { background: #2d3148; color: #94a3b8; }

    /* Stats */
    .stats-row { display: flex; gap: 16px; margin-bottom: 16px; }
    .stat { flex: 1; text-align: center; }
    .stat-label {
      font-size: 11px; color: #64748b; margin-bottom: 6px;
      text-transform: uppercase; letter-spacing: 0.05em;
    }
    .counter {
      display: inline-flex; align-items: center; justify-content: center;
      background: rgba(99, 102, 241, 0.12);
      border: 1px solid rgba(99, 102, 241, 0.25);
      border-radius: 8px;
      padding: 8px 16px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 20px; font-weight: 700;
      color: #818cf8;
      min-width: 60px;
    }

    /* Mode tabs */
    .mode-tabs {
      display: flex;
      gap: 0;
      margin-bottom: 16px;
      background: #080a10;
      border-radius: 8px;
      padding: 3px;
      border: 1px solid #1e2235;
    }
    .mode-tab {
      flex: 1;
      padding: 8px 12px;
      text-align: center;
      font-size: 12px;
      font-weight: 600;
      color: #64748b;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.2s;
      border: none;
      background: transparent;
      font-family: inherit;
    }
    .mode-tab.active {
      background: #2d3148;
      color: #e2e8f0;
    }
    .mode-tab:hover:not(.active) { color: #94a3b8; }

    .mode-panel { display: none; }
    .mode-panel.active { display: block; }
  </style>
</head>
<body>

<div class="topbar">
  <div class="brand">
    <div class="brand-icon">🔐</div>
    DBSC Demo
  </div>
  <a class="logout" href="/logout">Sign out</a>
</div>

<div class="grid">

  <!-- Session Status -->
  <div class="card">
    <div class="card-title">Session Status</div>
    <div class="status-badge" id="status-badge">
      <span class="status-dot"></span>
      <span id="status-text">Checking…</span>
    </div>
    <div class="info-row">
      <span class="info-label">User</span>
      <span class="info-value">${username}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Session ID</span>
      <span class="info-value">${sessionId.substring(0, 16)}…</span>
    </div>
    <div class="info-row">
      <span class="info-label">auth_cookie</span>
      <span class="info-value">30d · long-lived</span>
    </div>
    <div class="info-row">
      <span class="info-label">sl_auth_cookie</span>
      <span class="info-value" id="sl-status">checking…</span>
    </div>
    <div class="info-row">
      <span class="info-label">Device registered</span>
      <span class="info-value" id="reg-status">checking…</span>
    </div>
  </div>

  <!-- Protocol Steps -->
  <div class="card">
    <div class="card-title">DBSC Protocol State</div>
    <div class="steps">
      <div class="step done" id="step-login">
        <span class="step-num">✓</span>
        <span>Login: server issued <code>auth_cookie</code> + <code>Secure-Session-Registration</code> header</span>
      </div>
      <div class="step" id="step-register">
        <span class="step-num" id="step-register-num">2</span>
        <span id="step-register-text">Registration: generate key pair → POST /StartSession with signed JWT → server stores public key</span>
      </div>
      <div class="step" id="step-refresh">
        <span class="step-num" id="step-refresh-num">3</span>
        <span id="step-refresh-text">Refresh cycle: detect expired <code>sl_auth_cookie</code> → challenge-response → new cookie</span>
      </div>
    </div>
  </div>

  <!-- Main panel with mode tabs -->
  <div class="card full">
    <div class="card-title">Protocol Execution</div>

    <div class="mode-tabs">
      <button class="mode-tab active" id="tab-auto" onclick="switchMode('auto')">
        📡 Auto Monitor (polls /api/status)
      </button>
      <button class="mode-tab" id="tab-sim" onclick="switchMode('sim')">
        🧪 JS Simulator (manual fallback)
      </button>
    </div>

    <!-- Auto Monitor mode -->
    <div class="mode-panel active" id="panel-auto">
      <div class="stats-row">
        <div class="stat">
          <div class="stat-label">Refreshes observed</div>
          <div class="counter" id="refresh-count">0</div>
        </div>
        <div class="stat">
          <div class="stat-label">Last active</div>
          <div class="counter" id="last-active" style="font-size:14px;">—</div>
        </div>
        <div class="stat">
          <div class="stat-label">Poll interval</div>
          <div class="counter" style="font-size:14px;">2s</div>
        </div>
      </div>
    </div>

    <!-- JS Simulator mode -->
    <div class="mode-panel" id="panel-sim">
      <div class="btn-row">
        <button id="btn-register" class="btn btn-primary" onclick="doRegisterSession()"
          ${isRegistered ? 'disabled' : ''}>
          📱 1: Register Device (StartSession)
        </button>
        <button id="btn-refresh" class="btn btn-secondary" onclick="doRefreshSession()"
          ${!isRegistered ? 'disabled' : ''}>
          🔄 2: Refresh Cookie (Challenge-Response)
        </button>
      </div>
    </div>

    <div style="display:flex; gap:8px; margin-bottom:12px;">
      <button class="btn btn-secondary" onclick="clearConsole()" style="padding:6px 14px; font-size:11px;">Clear log</button>
    </div>

    <div id="console">
      <div class="log-info">Ready.</div>
    </div>
  </div>

</div>

<script>
// ─── State ────────────────────────────────────────────────────────────────────
const PAGE_SESSION_ID = "${sessionId}";
let dbscKeyPair = null;
let prevDbscActive = ${isDbsc};
let prevRegistered = ${isRegistered};
let refreshCount = 0;
let activeMode = 'auto';
const COOKIE_TTL = 30;
let cookieCountdown = 0;
let countdownInterval = null;

// ─── Mode switching ──────────────────────────────────────────────────────────
function switchMode(mode) {
  activeMode = mode;
  document.getElementById('panel-auto').classList.toggle('active', mode === 'auto');
  document.getElementById('panel-sim').classList.toggle('active', mode === 'sim');
  document.getElementById('tab-auto').classList.toggle('active', mode === 'auto');
  document.getElementById('tab-sim').classList.toggle('active', mode === 'sim');
}

// ─── Console ─────────────────────────────────────────────────────────────────
function log(msg, cls = 'log-info') {
  const el = document.getElementById('console');
  const div = document.createElement('div');
  div.className = cls;
  div.textContent = '[' + new Date().toLocaleTimeString() + '] ' + msg;
  el.appendChild(div);
  el.scrollTop = el.scrollHeight;
  while (el.children.length > 300) el.removeChild(el.firstChild);
}

function clearConsole() {
  const el = document.getElementById('console');
  el.innerHTML = '<div class="log-info">Console cleared.</div>';
}

// ─── Status Polling (Auto Monitor) ──────────────────────────────────────────
async function pollStatus() {
  try {
    const r = await fetch('/api/status');
    if (!r.ok) {
      log('Session expired — redirecting to login.', 'log-error');
      setTimeout(() => location.href = '/login', 1000);
      return;
    }
    const s = await r.json();

    // Detect registration
    if (s.registered && !prevRegistered) {
      log('✅ Device registered! Public key stored by server.', 'log-success');
      prevRegistered = true;
    }

    // Detect refresh (cookie became active again)
    if (s.dbscActive && !prevDbscActive) {
      refreshCount++;
      document.getElementById('refresh-count').textContent = refreshCount;
      if (refreshCount === 1 && s.registered) {
        log('🎉 First sl_auth_cookie issued! DBSC is now active.', 'log-success');
      } else {
        log('🔄 sl_auth_cookie refreshed (refresh #' + refreshCount + ')', 'log-receive');
      }
      startCountdown();
    }

    // Detect expiry
    if (!s.dbscActive && prevDbscActive) {
      log('⏱️ sl_auth_cookie expired. Awaiting refresh…', 'log-warning');
      stopCountdown();
    }

    prevDbscActive = s.dbscActive;
    updateUI(s);
  } catch (e) {
    log('Poll error: ' + e, 'log-error');
  }
}

function updateUI(s) {
  const badge = document.getElementById('status-badge');
  const statusText = document.getElementById('status-text');
  const slStatus = document.getElementById('sl-status');
  const regStatus = document.getElementById('reg-status');

  badge.className = 'status-badge';
  if (s.dbscActive) {
    badge.classList.add('dbsc');
    statusText.textContent = 'DBSC Protected';
    slStatus.textContent = cookieCountdown > 0 ? 'expires in ' + cookieCountdown + 's' : '30s · active';
    slStatus.style.color = '#10b981';
  } else if (s.registered) {
    badge.classList.add('registered');
    statusText.textContent = 'Registered — cookie expired';
    slStatus.textContent = 'expired · awaiting refresh';
    slStatus.style.color = '#f59e0b';
  } else {
    badge.classList.add('standard');
    statusText.textContent = 'Standard Session';
    slStatus.textContent = 'not set';
    slStatus.style.color = '#f59e0b';
  }

  regStatus.textContent = s.registered ? '✓ yes' : '✗ not yet';
  regStatus.style.color = s.registered ? '#10b981' : '#f59e0b';

  // Steps
  const stepReg = document.getElementById('step-register');
  const stepRegNum = document.getElementById('step-register-num');
  stepReg.className = s.registered ? 'step done' : 'step waiting';
  stepRegNum.textContent = s.registered ? '✓' : '⟳';

  const stepRef = document.getElementById('step-refresh');
  const stepRefNum = document.getElementById('step-refresh-num');
  if (s.registered) {
    stepRef.className = s.dbscActive ? 'step active' : 'step waiting';
    stepRefNum.textContent = s.dbscActive ? '3' : '⟳';
  }

  // Sim buttons
  if (s.registered) {
    document.getElementById('btn-register').disabled = true;
    document.getElementById('btn-refresh').disabled = false;
  }

  if (s.dbscActive) {
    document.getElementById('last-active').textContent = new Date().toLocaleTimeString();
  }
}

// ─── Countdown Timer ────────────────────────────────────────────────────────
function startCountdown() {
  stopCountdown();
  cookieCountdown = COOKIE_TTL;
  updateSlDisplay();
  countdownInterval = setInterval(() => {
    cookieCountdown--;
    updateSlDisplay();
    if (cookieCountdown <= 0) {
      stopCountdown();
    }
  }, 1000);
}

function stopCountdown() {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
  cookieCountdown = 0;
}

function updateSlDisplay() {
  const el = document.getElementById('sl-status');
  if (cookieCountdown > 0) {
    el.textContent = 'expires in ' + cookieCountdown + 's';
    el.style.color = cookieCountdown <= 5 ? '#f87171' : cookieCountdown <= 10 ? '#f59e0b' : '#10b981';
  } else {
    el.textContent = 'expired · awaiting refresh';
    el.style.color = '#f59e0b';
  }
}

// ─── JS Simulator: Crypto Helpers ───────────────────────────────────────────
function b64url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
}

async function buildDbscJwt(privateKey, payload, includePublicKey) {
  const header = { alg: 'ES256', typ: 'dbsc+jwt' };

  if (includePublicKey) {
    const pubJwk = await crypto.subtle.exportKey('jwk', includePublicKey);
    delete pubJwk.key_ops;
    delete pubJwk.ext;
    header.jwk = pubJwk;
  }

  const enc = new TextEncoder();
  const headerB64 = b64url(enc.encode(JSON.stringify(header)));
  const payloadB64 = b64url(enc.encode(JSON.stringify(payload)));
  const sigInput = headerB64 + '.' + payloadB64;

  const rawSig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    enc.encode(sigInput)
  );

  return sigInput + '.' + b64url(rawSig);
}

// ─── JS Simulator: Registration ─────────────────────────────────────────────
async function doRegisterSession() {
  document.getElementById('btn-register').disabled = true;
  log('─── StartSession (Registration) ─────────────────', 'log-header');

  try {
    log('Generating ECDSA P-256 key pair (simulating TPM/Secure Enclave)…', 'log-info');
    const kp = await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true, ['sign', 'verify']
    );

    const pubJwk = await crypto.subtle.exportKey('jwk', kp.publicKey);
    log('Key pair generated. Public key: crv=' + pubJwk.crv + ' x=' + pubJwk.x.substring(0,10) + '…', 'log-info');

    // Get registration challenge
    log('→ GET /GetRegistrationChallenge', 'log-send');
    const chalResp = await fetch('/GetRegistrationChallenge');
    if (!chalResp.ok) {
      log('ERROR: No registration challenge available. Please log in again.', 'log-error');
      document.getElementById('btn-register').disabled = false;
      return;
    }
    const { challenge } = await chalResp.json();
    log('← Challenge: ' + challenge, 'log-receive');

    // Build registration JWT
    const jwt = await buildDbscJwt(kp.privateKey, { jti: challenge }, kp.publicKey);
    log('Signed registration JWT (typ=dbsc+jwt, jwk in header, jti=challenge).', 'log-info');

    // POST /StartSession
    log('→ POST /StartSession  Secure-Session-Response: <dbsc+jwt>', 'log-send');
    const resp = await fetch('/StartSession', {
      method: 'POST',
      headers: { 'Secure-Session-Response': jwt },
    });

    if (!resp.ok) {
      log('Registration FAILED: ' + resp.status + ' ' + await resp.text(), 'log-error');
      document.getElementById('btn-register').disabled = false;
      return;
    }

    const config = await resp.json();
    log('← 200 OK  Session config received:', 'log-receive');
    log('  session_identifier: ' + config.session_identifier, 'log-info');
    log('  refresh_url: ' + config.refresh_url, 'log-info');
    log('sl_auth_cookie set by server (30s lifetime). Device REGISTERED! 🎉', 'log-success');

    dbscKeyPair = { privateKey: kp.privateKey };
    const privJwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
    sessionStorage.setItem('dbsc_priv_jwk', JSON.stringify(privJwk));

    document.getElementById('btn-refresh').disabled = false;
    prevRegistered = true;
    prevDbscActive = true;
    refreshCount++;
    document.getElementById('refresh-count').textContent = refreshCount;

    log('Reloading page to reflect state…', 'log-info');
    setTimeout(() => location.reload(), 1500);

  } catch (e) {
    log('ERROR: ' + e, 'log-error');
    document.getElementById('btn-register').disabled = false;
  }
}

// ─── JS Simulator: Refresh ──────────────────────────────────────────────────
async function doRefreshSession() {
  if (!dbscKeyPair) {
    log('No device key available. Register first.', 'log-error');
    return;
  }

  document.getElementById('btn-refresh').disabled = true;
  log('─── RefreshSession (Challenge-Response) ─────────', 'log-header');

  try {
    log('→ POST /RefreshSession (no proof yet)', 'log-send');
    const r1 = await fetch('/RefreshSession', { method: 'POST' });

    if (r1.status !== 403) {
      log('Unexpected response: ' + r1.status + ' ' + await r1.text(), 'log-warning');
      document.getElementById('btn-refresh').disabled = false;
      return;
    }

    const challengeHeader = r1.headers.get('Secure-Session-Challenge');
    log('← 403  Secure-Session-Challenge: ' + challengeHeader, 'log-receive');

    if (!challengeHeader) {
      log('No Secure-Session-Challenge header received.', 'log-error');
      document.getElementById('btn-refresh').disabled = false;
      return;
    }

    const challengeMatch = challengeHeader.match(/^"([^"]+)"/);
    if (!challengeMatch) {
      log('Could not parse challenge: ' + challengeHeader, 'log-error');
      document.getElementById('btn-refresh').disabled = false;
      return;
    }
    const challenge = challengeMatch[1];
    log('Challenge: ' + challenge, 'log-info');

    const proofJwt = await buildDbscJwt(dbscKeyPair.privateKey, { jti: challenge });
    log('Signed proof JWT (typ=dbsc+jwt, payload.jti=challenge).', 'log-info');

    log('→ POST /RefreshSession  Secure-Session-Response: <dbsc+jwt proof>', 'log-send');
    const r2 = await fetch('/RefreshSession', {
      method: 'POST',
      headers: { 'Secure-Session-Response': proofJwt },
    });

    if (r2.ok) {
      const config = await r2.json();
      log('← 200 OK  New sl_auth_cookie issued! 🎉', 'log-success');
      log('  session_identifier: ' + config.session_identifier, 'log-info');
      log('Session refreshed. Cookie renewed for 30s.', 'log-success');
      prevDbscActive = true;
      refreshCount++;
      document.getElementById('refresh-count').textContent = refreshCount;
      startCountdown();
    } else {
      log('Refresh FAILED: ' + r2.status + ' ' + await r2.text(), 'log-error');
    }
  } catch (e) {
    log('ERROR: ' + e, 'log-error');
  }

  document.getElementById('btn-refresh').disabled = false;
}

// ─── Init ────────────────────────────────────────────────────────────────────
async function init() {
  log('Session: user=${username}, id=${sessionId.substring(0, 16)}…');
  log('Initial state: registered=${isRegistered}, dbscActive=${isDbsc}');

  // Restore simulator key if available
  const stored = sessionStorage.getItem('dbsc_priv_jwk');
  if (stored) {
    try {
      const jwk = JSON.parse(stored);
      const key = await crypto.subtle.importKey(
        'jwk', jwk,
        { name: 'ECDSA', namedCurve: 'P-256' },
        true, ['sign']
      );
      dbscKeyPair = { privateKey: key };
      log('Restored device key from sessionStorage.', 'log-info');
    } catch (e) {
      log('Could not restore key: ' + e, 'log-warning');
    }
  }

  // If registered but expired, auto-refresh via simulator
  if (${isRegistered} && !${isDbsc} && dbscKeyPair) {
    log('Cookie expired, device registered. Auto-refreshing…', 'log-warning');
    setTimeout(() => doRefreshSession(), 500);
  }

  // Start status polling (detects both native Chrome DBSC and simulator actions)
  pollStatus();
  setInterval(pollStatus, 2000);

  // Start countdown if cookie already active
  if (${isDbsc}) startCountdown();
}

window.addEventListener('load', init);
</script>
</body>
</html>`;
