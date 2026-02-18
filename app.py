import secrets
import json
import base64
from flask import Flask, request, make_response, render_template, redirect, url_for
import jwt
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.types import PUBLIC_KEY_TYPES

app = Flask(__name__)
app.secret_key = secrets.token_hex(32)

# In-memory session storage (for demo purposes)
# Structure: { session_id: { 'username': str, 'public_key': key_obj, 'challenge': str, 'short_lived_valid_until': float } }
SESSIONS = {}

# Constants
LONG_LIVED_COOKIE_NAME = "auth_cookie"
SHORT_LIVED_COOKIE_NAME = "sl_auth_cookie"
SESSION_ID_HEADER = "X-Secure-Session-Id"
CHALLENGE_HEADER = "X-Secure-Session-Challenge"
RESPONSE_HEADER = "X-Secure-Session-Response"

def generate_session_id():
    return secrets.token_urlsafe(32)

@app.route('/')
def login_page():
    return render_template('login.html')

@app.route('/login', methods=['POST'])
def login():
    username = request.form.get('username')
    
    # Create a long-lived session
    session_id = generate_session_id()
    SESSIONS[session_id] = {'username': username}
    
    # In a real app, you would set the long-lived cookie here.
    # For DBSC, we advertise the registration endpoint.
    resp = make_response(redirect(url_for('home')))
    
    # Set long-lived cookie
    resp.set_cookie(LONG_LIVED_COOKIE_NAME, session_id, httponly=True, secure=False, samesite='Lax', max_age=2592000)
    
    # Clear any old short-lived cookie to avoid session ID confusion
    resp.set_cookie(SHORT_LIVED_COOKIE_NAME, '', expires=0)
    
    # DBSC Registration Header
    resp.headers['Secure-Session-Registration'] = '(ES256 RS256); path="/StartSession"'
    
    print(f"[*] Login successful for {username}")
    return resp

@app.route('/StartSession', methods=['POST'])
def start_session():
    # This endpoint is called by the browser (or client) to register a public key
    # Payload is a JWT containing the public key.
    
    # In a real implementation, we would verify the attestation data in the JWT.
    # Here we just extract the public key.
    
    try:
        # The body is the JWT.
        token = request.get_data(as_text=True)
        # Decode without verification first to get headers/claims if needed, 
        # or just assume it's a self-signed structure for the demo if not using real TPM attestation
        
        # NOTE: The browser sends a specific format. For this demo, we accept a JWT where the body contains the public key.
        # Real DBSC uses a more complex structure often involving an attestation statement.
        # We will assume our client_simulator sends a standard JWT signed by the created key, containing the public key JWK.
        
        # Verify signature? Since we don't have the key yet, we implicitly trust the first message 
        # binds the key to the session if the auth cookie is present.
        
        long_lived_session_id = request.cookies.get(LONG_LIVED_COOKIE_NAME)
        if not long_lived_session_id or long_lived_session_id not in SESSIONS:
            return "Unauthorized", 401

        # In this demo, the client sends the public key in the JWT payload 'key' claim as a JWK
        decoded = jwt.decode(token, options={"verify_signature": False})
        jwk = decoded.get('key')
        
        # Convert JWK to cryptography key object
        # This is a simplification.
        if jwk['kty'] == 'EC':
            public_key = jwt.algorithms.ECAlgorithm.from_jwk(json.dumps(jwk))
        elif jwk['kty'] == 'RSA':
            public_key = jwt.algorithms.RSAAlgorithm.from_jwk(json.dumps(jwk))
        else:
            return "Unsupported key type", 400

        # Bind public key to session
        SESSIONS[long_lived_session_id]['public_key'] = public_key
        print(f"[*] DBSC Registration successful for session {long_lived_session_id[:8]}...")
        
        resp = make_response(json.dumps({
            "session_identifier": long_lived_session_id,
            "refresh_url": "/RefreshEndpoint",
            "scope": {
                "origin": request.host_url.rstrip('/'),
                "include_site": True
            },
            "credentials": [{
                "type": "cookie",
                "name": SHORT_LIVED_COOKIE_NAME,
                "attributes": "SameSite=Lax"
            }]
        }))
        resp.headers['Content-Type'] = 'application/json'
        # Set short-lived cookie (30 seconds)
        resp.set_cookie(SHORT_LIVED_COOKIE_NAME, long_lived_session_id, max_age=30, secure=False, samesite='Lax', httponly=True)
        
        return resp

    except Exception as e:
        app.logger.error(f"Error in StartSession: {e}")
        return f"Error: {e}", 500

@app.route('/RefreshEndpoint', methods=['POST'])
def refresh_endpoint():
    session_id = request.headers.get(SESSION_ID_HEADER)
    if not session_id or session_id not in SESSIONS:
        return "Session not found", 403
        
    session_data = SESSIONS[session_id]
    if 'public_key' not in session_data:
        return "Session not registered", 403

    # Check for proof
    proof = request.headers.get(RESPONSE_HEADER)
    
    if not proof:
        # Step 2: Challenge
        challenge = secrets.token_urlsafe(32)
        session_data['challenge'] = challenge
        
        resp = make_response("Challenge Required", 403)
        resp.headers[CHALLENGE_HEADER] = challenge
        return resp
    
    # Step 4: Validate Proof
    try:
        # The proof is a JWT signed with the private key.
        # The payload should contain the challenge.
        public_key = session_data['public_key']
        
        # Verify JWT signature using the stored public key
        # We need to know the algorithm. The header has it.
        header = jwt.get_unverified_header(proof)
        algo = header['alg']
        
        decoded = jwt.decode(proof, key=public_key, algorithms=[algo])
        
        if decoded.get('challenge') != session_data.get('challenge'):
            return "Invalid challenge", 403
            
        # Clear used challenge
        session_data['challenge'] = None
        
        # Issue new short-lived cookie
        resp = make_response("Refreshed")
        resp.set_cookie(SHORT_LIVED_COOKIE_NAME, session_id, max_age=30, secure=False, samesite='Lax', httponly=True)
        return resp
        
    except jwt.InvalidTokenError as e:
         return f"Invalid proof: {e}", 403


@app.route('/home')
def home():
    # Check for short-lived cookie first (DBSC enforced)
    session_id = request.cookies.get(SHORT_LIVED_COOKIE_NAME)
    
    # If not present or invalid, check long-lived (fallback)
    if not session_id or session_id not in SESSIONS:
        session_id = request.cookies.get(LONG_LIVED_COOKIE_NAME)
    
    if session_id and session_id in SESSIONS:
        user_data = SESSIONS[session_id]
        is_dbsc = 'public_key' in user_data
        
        # If DBSC is registered but we are using long-lived cookie, 
        # it might mean the short-lived one expired and wasn't refreshed, 
        # or we haven't completed registration yet.
        
        username = user_data['username']
        # Pass session_id and is_dbsc to template
        return render_template('home.html', 
                             username=username + (" (DBSC Protected)" if is_dbsc else " (Standard Session)"), 
                             session_id=session_id,
                             is_dbsc=is_dbsc)
    
    return redirect(url_for('login_page'))

if __name__ == '__main__':
    # SSL is required for DBSC usually, but for localhost dev it might work without or with self-signed.
    # We will run standard HTTP for simplicity unless simulator calls for HTTPS.
    # Flask default is HTTP.
    app.run(debug=True, port=5000)
