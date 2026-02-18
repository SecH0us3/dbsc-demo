import requests
import jwt
import json
import time
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.backends import default_backend

# URL Configuration
BASE_URL = "http://127.0.0.1:5000"
LOGIN_URL = f"{BASE_URL}/login"
START_SESSION_URL = f"{BASE_URL}/StartSession"
REFRESH_URL = f"{BASE_URL}/RefreshEndpoint"
HOME_URL = f"{BASE_URL}/home"

def run_simulation():
    session = requests.Session()
    
    print(f"1. Logging in to {LOGIN_URL}...")
    # Allow redirects but check history for the registration header
    response = session.post(LOGIN_URL, data={'username': 'testuser'}, allow_redirects=True)
    
    print(f"   Final Status Code: {response.status_code}")
    print(f"   Final Cookies: {session.cookies.get_dict()}")
    
    # Check if we were redirected and if the header was on the initial response
    registration_header = None
    if response.history:
        print(f"   Redirect history: {[r.status_code for r in response.history]}")
        for r in response.history:
            if 'Secure-Session-Registration' in r.headers:
                registration_header = r.headers['Secure-Session-Registration']
                print(f"   [SUCCESS] Found header in redirect history: {registration_header}")
                break
    else:
        # Maybe no redirect?
        registration_header = response.headers.get('Secure-Session-Registration')

    if not registration_header:
        print(f"   [FAILURE] Missing Secure-Session-Registration header (checked history)")
        # Debug: print headers
        if response.history:
             print(f"   Initial Response Headers: {response.history[0].headers}")
        else:
             print(f"   Response Headers: {response.headers}")
        return

    # 2. Generate Key Pair (ES256 - EC P-256)
    print("\n2. Generating EC Key Pair...")
    private_key = ec.generate_private_key(ec.SECP256R1(), default_backend())
    public_key = private_key.public_key()
    
    # Export Public Key to JWK format for registration
    # Note: Cryptography library doesn't output JWK directly easily, usually we construct it manually 
    # or use another lib. Let's construct manually for P-256.
    
    numbers = public_key.public_numbers()
    jwk = {
        "kty": "EC",
        "crv": "P-256",
        "x": int.to_bytes(numbers.x, length=32, byteorder='big').hex(), # simplistic hex for debug, but JWK needs base64url usually.
        # Wait, standard JWK uses Base64Url uint. 
        # python-jwt usually handles encoding/decoding but let's use a helper if possible or just construct what pyjwt expects.
        # Actually, pyjwt decode needs standard JWK.
    }
    
    # Let's use jwt.utils base64url_encode if available or do it manually
    def to_b64url(val):
        import base64
        return base64.urlsafe_b64encode(val.to_bytes((val.bit_length() + 7) // 8, 'big')).rstrip(b'=').decode('utf-8')

    jwk = {
        "kty": "EC",
        "crv": "P-256",
        "x": to_b64url(numbers.x),
        "y": to_b64url(numbers.y),
        "kid": "simulated-key-1"
    }

    print(f"   Public Key JWK: {jwk}")
    
    # 3. Register Session
    print(f"\n3. Registering Session at {START_SESSION_URL}...")
    
    # Create registration token (self-signed JWT containing public key)
    # The spec says "Chrome contacts the /StartSession endpoint with a public key in a JSON Web Token (JWT)."
    registration_token = jwt.encode(
         {"key": jwk}, 
         private_key, 
         algorithm="ES256",
         headers={"kid": "simulated-key-1"}
    )
    
    # The endpoint expects the JWT as body
    reg_response = session.post(START_SESSION_URL, data=registration_token)
    
    print(f"   Status Code: {reg_response.status_code}")
    if reg_response.status_code == 200:
        print(f"   Response Body: {reg_response.text}")
        print(f"   Cookies after registration: {session.cookies.get_dict()}")
        if 'sl_auth_cookie' in session.cookies:
            print("   [SUCCESS] Received short-lived cookie.")
        else:
            print("   [FAILURE] No short-lived cookie received.")
    else:
        print(f"   [FAILURE] Registration failed: {reg_response.text}")
        return

    # 4. Access Protected Resource
    print(f"\n4. Accessing Protected Resource at {HOME_URL}...")
    home_response = session.get(HOME_URL)
    if "DBSC Protected" in home_response.text:
         print("   [SUCCESS] Accessed home page with DBSC protection.")
    else:
         print("   [WARNING] Home page accessed but DBSC status unclear.")
         print(home_response.text)

    # 5. Simulate Refresh Flow
    print("\n5. Simulating Refresh Flow...")
    
    # Clear short-lived cookie to force refresh logic (or simulate expiry)
    # Actually, the server checks cookie validity. If we just call refresh endpoint, we can test the logic.
    # The client usually calls refresh when the short-lived cookie is about to expire or failed.
    
    # First request: Get Challenge
    print("   Sending Refresh Request (no challenge)...")
    # We need the session ID for the refresh endpoint header
    long_lived_cookie = session.cookies.get('auth_cookie')
    headers = {'X-Secure-Session-Id': long_lived_cookie}
    
    refresh_response = session.post(REFRESH_URL, headers=headers)
    
    print(f"   Status Code: {refresh_response.status_code}")
    challenge = refresh_response.headers.get('X-Secure-Session-Challenge')
    
    if refresh_response.status_code == 403 and challenge:
        print(f"   [SUCCESS] Received Challenge: {challenge}")
    else:
        print(f"   [FAILURE] Expected 403 and Challenge. Got {refresh_response.status_code}")
        return

    # Second request: Respond to Challenge
    print("   Signing Challenge and Retrying...")
    
    # Create proof JWT
    # "Chrome signs the challenge using the stored private key"
    # Payload usually contains the challenge.
    
    proof_token = jwt.encode(
        {"challenge": challenge},
        private_key,
        algorithm="ES256"
    )
    
    headers['X-Secure-Session-Response'] = proof_token
    
    # Clear existing short-lived cookie to verify we get a new one
    try:
        session.cookies.clear(domain='127.0.0.1', path='/', name='sl_auth_cookie')
    except (KeyError, ValueError):
        # Fallback if specific clear fails or cookie missing
        session.cookies.set('sl_auth_cookie', None)
    
    refresh_verify_response = session.post(REFRESH_URL, headers=headers)
    
    print(f"   Status Code: {refresh_verify_response.status_code}")
    if refresh_verify_response.status_code == 200:
        print("   [SUCCESS] Refresh successful.")
        print(f"   New Cookies: {session.cookies.get_dict()}")
    else:
        print(f"   [FAILURE] Refresh failed: {refresh_verify_response.text}")

if __name__ == "__main__":
    try:
        run_simulation()
    except requests.exceptions.ConnectionError:
        print("[ERROR] Could not connect to server. Make sure app.py is running on port 5000.")
