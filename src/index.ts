import { Hono } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { SignJWT, jwtVerify, importJWK } from 'jose'

type Env = { Bindings: { SECRET_KEY?: string } }
const app = new Hono<Env>()

// ─── Constants ──────────────────────────────────────────────────────────────

// Secret is loaded from env in each request via getSecret().
// Fallback is for local development ONLY.
const DEV_SECRET = 'my-super-secret-key-for-demo-purposes-only'

function getSecret(c: { env: { SECRET_KEY?: string } }): Uint8Array {
  const key = c.env.SECRET_KEY || DEV_SECRET
  return new TextEncoder().encode(key)
}

// Cookie names
const LONG_LIVED_COOKIE = 'auth_cookie'    // Long-lived session (30d)
const SHORT_LIVED_COOKIE = 'sl_auth_cookie' // DBSC-protected, short-lived (30s demo)
const DBSC_STATE_COOKIE = 'dbsc_state'     // Signed cookie storing {sessionId, publicKey JWK}
const CHALLENGE_COOKIE = 'dbsc_challenge' // Signed cookie storing current challenge (stateless nonce)

// Allowed DBSC signature algorithms (whitelist — prevents alg substitution attacks)
const ALLOWED_ALGS = ['ES256', 'RS256']

// Detect production: secure cookies require HTTPS
function isSecure(c: { req: { url: string } }): boolean {
  return new URL(c.req.url).protocol === 'https:'
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function signCookie(secret: Uint8Array, payload: Record<string, unknown>, expiry: string | number): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiry)
    .sign(secret)
}

async function verifyCookie(secret: Uint8Array, token: string): Promise<Record<string, unknown> | null> {
  try {
    const { payload } = await jwtVerify(token, secret)
    return payload as Record<string, unknown>
  } catch {
    return null
  }
}

/** Decode a base64url string to a JS string (UTF-8). */
function decodeBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(
    input.length + (4 - input.length % 4) % 4, '='
  )
  return atob(padded)
}

/**
 * Parse and validate a DBSC Registration JWT sent in the `Secure-Session-Response` header.
 *
 * Spec (StartSession): the JWT has the public key in the *header* as `jwk`,
 * and the challenge value in the payload as `jti`.
 * typ = "dbsc+jwt"
 *
 * Returns { publicKeyJwk, jti } or throws on error.
 */
async function parseDbscRegistrationJwt(jwt: string, expectedChallenge: string) {
  const parts = jwt.split('.')
  if (parts.length !== 3) throw new Error('Invalid JWT structure')

  const header = JSON.parse(decodeBase64Url(parts[0]))
  const payload = JSON.parse(decodeBase64Url(parts[1]))

  // typ must be dbsc+jwt
  if (header.typ !== 'dbsc+jwt') throw new Error(`Invalid typ: ${header.typ}`)

  // Algorithm whitelist
  if (!header.alg || !ALLOWED_ALGS.includes(header.alg)) {
    throw new Error(`Unsupported algorithm: ${header.alg}. Allowed: ${ALLOWED_ALGS.join(', ')}`)
  }

  // Public key is in the HEADER as `jwk`
  const jwk = header.jwk
  if (!jwk || !jwk.kty) throw new Error('Missing JWK in header')

  // Challenge must match (jti in payload)
  if (payload.jti !== expectedChallenge) {
    throw new Error(`Challenge mismatch: expected ${expectedChallenge}, got ${payload.jti}`)
  }

  // Verify signature using the public key
  const publicKey = await importJWK(jwk, header.alg)
  await jwtVerify(jwt, publicKey)

  return { publicKeyJwk: jwk, jti: payload.jti as string }
}

/**
 * Parse and validate a DBSC Refresh JWT sent in the `Secure-Session-Response` header.
 *
 * Spec: typ = "dbsc+jwt", payload.jti = challenge value.
 * The public key is NOT in the header — it's already stored server-side in dbsc_state.
 */
async function parseDbscRefreshJwt(jwt: string, publicKeyJwk: JsonWebKey, expectedChallenge: string) {
  const parts = jwt.split('.')
  if (parts.length !== 3) throw new Error('Invalid JWT structure')

  const header = JSON.parse(decodeBase64Url(parts[0]))
  const payload = JSON.parse(decodeBase64Url(parts[1]))

  if (header.typ !== 'dbsc+jwt') throw new Error(`Invalid typ: ${header.typ}`)

  // Algorithm whitelist
  if (!header.alg || !ALLOWED_ALGS.includes(header.alg)) {
    throw new Error(`Unsupported algorithm: ${header.alg}. Allowed: ${ALLOWED_ALGS.join(', ')}`)
  }

  if (payload.jti !== expectedChallenge) {
    throw new Error(`Challenge mismatch: expected ${expectedChallenge}, got ${payload.jti}`)
  }

  const publicKey = await importJWK(publicKeyJwk as Parameters<typeof importJWK>[0], header.alg)
  await jwtVerify(jwt, publicKey)
}

// ─── Request Logging Middleware ───────────────────────────────────────────────

app.use('*', async (c, next) => {
  const start = Date.now()
  await next()
  const ms = Date.now() - start
  const status = c.res.status
  const method = c.req.method
  const path = new URL(c.req.url).pathname
  console.log(`[dbsc] ${method} ${path} ${status} (${ms}ms)`)
})

// ─── Routes ──────────────────────────────────────────────────────────────────

app.get('/', (c) => c.redirect('/login'))

// ── Login page ────────────────────────────────────────────────────────────────

app.get('/login', async (c) => {
  const { loginHtml } = await import('./html')
  return c.html(loginHtml)
})

// ── POST /login ───────────────────────────────────────────────────────────────

app.post('/login', async (c) => {
  const secret = getSecret(c)
  const secure = isSecure(c)
  const body = await c.req.parseBody()
  const username = body['username'] as string

  if (!username) return c.redirect('/login')

  // Issue long-lived cookie (traditional session)
  const sessionId = crypto.randomUUID()
  const token = await signCookie(secret, { username, sessionId }, '30d')

  setCookie(c, LONG_LIVED_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: 'Lax',
    path: '/',
    maxAge: 30 * 24 * 60 * 60,
  })

  // Clear old DBSC state
  deleteCookie(c, SHORT_LIVED_COOKIE)
  deleteCookie(c, DBSC_STATE_COOKIE)
  deleteCookie(c, CHALLENGE_COOKIE)

  // ── DBSC Registration Header (spec-compliant) ──────────────────────────────
  // Format: Secure-Session-Registration: (ES256 RS256);path="/StartSession";challenge="<value>"
  // The challenge here is a *registration* challenge — the browser must sign it immediately
  // in the StartSession JWT (as `jti` in the payload).
  const registrationChallenge = crypto.randomUUID()

  // Store it in a signed cookie so we can verify it in /StartSession
  const challengeToken = await signCookie(secret, { challenge: registrationChallenge }, '5m')
  setCookie(c, CHALLENGE_COOKIE, challengeToken, {
    httpOnly: true,
    secure,
    sameSite: 'Lax',
    path: '/',
    maxAge: 300,
  })

  c.header(
    'Secure-Session-Registration',
    `(ES256 RS256);path="/StartSession";challenge="${registrationChallenge}"`
  )

  return c.redirect('/home')
})

// ── GET /home ─────────────────────────────────────────────────────────────────

app.get('/home', async (c) => {
  const secret = getSecret(c)
  const { homeHtml } = await import('./html')

  // Prefer short-lived cookie (DBSC-protected)
  const slToken = getCookie(c, SHORT_LIVED_COOKIE)
  let isDbsc = false
  let isRegistered = false
  let username = ''
  let sessionId = ''

  if (slToken) {
    const p = await verifyCookie(secret, slToken)
    if (p) {
      isDbsc = true
      isRegistered = true
      username = p.username as string
      sessionId = p.sessionId as string
    }
  }

  // Fallback to long-lived cookie
  if (!isDbsc) {
    const llToken = getCookie(c, LONG_LIVED_COOKIE)
    if (llToken) {
      const p = await verifyCookie(secret, llToken)
      if (p) {
        username = p.username as string
        sessionId = p.sessionId as string

        // Check if device was already registered (dbsc_state exists)
        // even though the short-lived cookie has expired.
        // In real DBSC, the browser would auto-refresh here.
        const dbscStateToken = getCookie(c, DBSC_STATE_COOKIE)
        if (dbscStateToken) {
          const state = await verifyCookie(secret, dbscStateToken)
          if (state) {
            isRegistered = true
          }
        }
      } else {
        return c.redirect('/login')
      }
    } else {
      return c.redirect('/login')
    }
  }

  return c.html(homeHtml(username, sessionId, isDbsc, isRegistered))
})

// ── GET /api/status ───────────────────────────────────────────────────────────
//
// JSON endpoint for the monitoring dashboard to poll session state.
// Shows whether DBSC registration + short-lived cookie are active.

app.get('/api/status', async (c) => {
  const secret = getSecret(c)

  const llToken = getCookie(c, LONG_LIVED_COOKIE)
  if (!llToken) return c.json({ authenticated: false }, 401)
  const session = await verifyCookie(secret, llToken)
  if (!session) return c.json({ authenticated: false }, 401)

  const slToken = getCookie(c, SHORT_LIVED_COOKIE)
  const slValid = slToken ? !!(await verifyCookie(secret, slToken)) : false

  const dbscStateToken = getCookie(c, DBSC_STATE_COOKIE)
  const registered = dbscStateToken ? !!(await verifyCookie(secret, dbscStateToken)) : false

  return c.json({
    authenticated: true,
    username: session.username,
    sessionId: session.sessionId,
    registered,
    dbscActive: slValid,
    timestamp: Date.now(),
  })
})

// ── GET /GetRegistrationChallenge (JS Simulator helper) ───────────────────────
//
// Only needed by the JS simulator fallback. Native Chrome reads the challenge
// from the Secure-Session-Registration header directly.

app.get('/GetRegistrationChallenge', async (c) => {
  const secret = getSecret(c)

  const llToken = getCookie(c, LONG_LIVED_COOKIE)
  if (!llToken || !await verifyCookie(secret, llToken)) {
    return c.json({ error: 'Unauthorized' }, 401)
  }

  const challengeCookieToken = getCookie(c, CHALLENGE_COOKIE)
  if (!challengeCookieToken) {
    return c.json({ error: 'No pending registration challenge' }, 404)
  }

  const data = await verifyCookie(secret, challengeCookieToken)
  if (!data) {
    return c.json({ error: 'Challenge expired' }, 410)
  }

  return c.json({ challenge: data.challenge })
})

//
// Spec flow:
//   Browser → POST /StartSession
//     Header: Secure-Session-Response: <dbsc+jwt>
//     JWT header: { alg, typ: "dbsc+jwt", jwk: <publicKeyJwk> }
//     JWT payload: { jti: "<challenge_from_registration_header>" }
//
// Server must:
//   1. Verify the JWT signature using the embedded JWK
//   2. Verify jti == registration challenge
//   3. Store the public key associated with this session
//   4. Return session config JSON + Set-Cookie for short-lived cookie

app.post('/StartSession', async (c) => {
  const secret = getSecret(c)
  const secure = isSecure(c)
  const origin = new URL(c.req.url).origin

  // Auth: must have valid long-lived cookie
  const llToken = getCookie(c, LONG_LIVED_COOKIE)
  if (!llToken) return c.text('Unauthorized', 401)
  const session = await verifyCookie(secret, llToken)
  if (!session) return c.text('Unauthorized', 401)

  // Retrieve and verify registration challenge
  const challengeCookieToken = getCookie(c, CHALLENGE_COOKIE)
  if (!challengeCookieToken) return c.text('Registration challenge expired or missing', 400)
  const challengeData = await verifyCookie(secret, challengeCookieToken)
  if (!challengeData) return c.text('Invalid challenge cookie', 400)
  const expectedChallenge = challengeData.challenge as string

  // Read the JWT from the Secure-Session-Response header (spec uses this header at StartSession too)
  const registrationJwt = c.req.header('Secure-Session-Response')
  if (!registrationJwt) return c.text('Missing Secure-Session-Response header', 400)

  try {
    const { publicKeyJwk } = await parseDbscRegistrationJwt(registrationJwt, expectedChallenge)

    // Store public key + identity in a signed DBSC state cookie (stateless server)
    const dbscState = await signCookie(
      secret,
      { jwk: publicKeyJwk, username: session.username, sessionId: session.sessionId },
      '30d'
    )
    setCookie(c, DBSC_STATE_COOKIE, dbscState, {
      httpOnly: true,
      secure,
      sameSite: 'Lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
    })

    // Clear registration challenge (one-time use)
    deleteCookie(c, CHALLENGE_COOKIE)

    // Issue first short-lived cookie
    const slToken = await signCookie(
      secret,
      { username: session.username, sessionId: session.sessionId },
      '30s' // 30 seconds for demo (5 minutes recommended in prod)
    )
    setCookie(c, SHORT_LIVED_COOKIE, slToken, {
      httpOnly: true,
      secure,
      sameSite: 'Lax',
      path: '/',
      maxAge: 30,
    })

    // ── Session configuration JSON (spec-compliant) ────────────────────────
    return c.json({
      session_identifier: session.sessionId,
      refresh_url: '/RefreshSession',
      scope: {
        origin,
        include_site: false,
      },
      credentials: [
        {
          type: 'cookie',
          name: SHORT_LIVED_COOKIE,
          attributes: `Path=/; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`,
        },
      ],
    })

  } catch (e: unknown) {
    console.error('StartSession error:', e)
    const msg = e instanceof Error ? e.message : String(e)
    return c.text(`Registration failed: ${msg}`, 403)
  }
})

// ── POST /RefreshSession (DBSC Refresh Endpoint) ──────────────────────────────
//
// Spec flow:
//   1. Browser → POST /RefreshSession  (no proof header)
//      Server → 403  Secure-Session-Challenge: "<challenge>";id="<sessionId>"
//
//   2. Browser → POST /RefreshSession
//      Header: Secure-Session-Response: <dbsc+jwt signed with private key>
//      JWT payload: { jti: "<challenge>" }
//      Server → 200 + Set-Cookie: sl_auth_cookie=...  + JSON session config

app.post('/RefreshSession', async (c) => {
  const secret = getSecret(c)
  const secure = isSecure(c)
  const origin = new URL(c.req.url).origin

  // Must have DBSC state (stores public key + identity)
  const dbscStateToken = getCookie(c, DBSC_STATE_COOKIE)
  if (!dbscStateToken) return c.text('Session not registered', 403)

  const state = await verifyCookie(secret, dbscStateToken)
  if (!state) return c.text('Invalid DBSC state', 403)

  const sessionId = state.sessionId as string

  const proof = c.req.header('Secure-Session-Response')

  if (!proof) {
    // ── Step 1: Issue challenge ────────────────────────────────────────────
    const challenge = crypto.randomUUID()

    // Store challenge in a signed cookie to verify on next request (stateless)
    const challengeToken = await signCookie(secret, { challenge }, '2m')
    setCookie(c, CHALLENGE_COOKIE, challengeToken, {
      httpOnly: true,
      secure,
      sameSite: 'Lax',
      path: '/',
      maxAge: 120,
    })

    // Spec header format: Secure-Session-Challenge: "challenge_value";id="session_id"
    c.header('Secure-Session-Challenge', `"${challenge}";id="${sessionId}"`)
    c.status(403)
    return c.text('Challenge Required')
  }

  // ── Step 2: Verify proof and issue new short-lived cookie ─────────────────
  try {
    const challengeCookieToken = getCookie(c, CHALLENGE_COOKIE)
    if (!challengeCookieToken) return c.text('Challenge expired', 403)

    const challengeData = await verifyCookie(secret, challengeCookieToken)
    if (!challengeData) return c.text('Invalid challenge cookie', 403)
    const expectedChallenge = challengeData.challenge as string

    // Verify the DBSC refresh JWT
    await parseDbscRefreshJwt(proof, state.jwk as JsonWebKey, expectedChallenge)

    // Clear used challenge (one-time use)
    deleteCookie(c, CHALLENGE_COOKIE)

    // Issue new short-lived cookie
    const newSlToken = await signCookie(
      secret,
      { username: state.username, sessionId: state.sessionId },
      '30s'
    )
    setCookie(c, SHORT_LIVED_COOKIE, newSlToken, {
      httpOnly: true,
      secure,
      sameSite: 'Lax',
      path: '/',
      maxAge: 30,
    })

    // Return session config JSON (spec says same shape as StartSession response)
    return c.json({
      session_identifier: sessionId,
      refresh_url: '/RefreshSession',
      scope: {
        origin,
        include_site: false,
      },
      credentials: [
        {
          type: 'cookie',
          name: SHORT_LIVED_COOKIE,
          attributes: `Path=/; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`,
        },
      ],
    })

  } catch (e: unknown) {
    console.error('RefreshSession error:', e)
    const msg = e instanceof Error ? e.message : String(e)
    return c.text(`Proof verification failed: ${msg}`, 403)
  }
})

// ── GET /logout ───────────────────────────────────────────────────────────────

app.get('/logout', (c) => {
  deleteCookie(c, LONG_LIVED_COOKIE)
  deleteCookie(c, SHORT_LIVED_COOKIE)
  deleteCookie(c, DBSC_STATE_COOKIE)
  deleteCookie(c, CHALLENGE_COOKIE)
  return c.redirect('/login')
})

export default app
