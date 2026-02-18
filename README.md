# Device Bound Session Credentials (DBSC) Demo

This project demonstrates a Python (Flask) implementation of the [Device Bound Session Credentials (DBSC)](https://github.com/WICG/dbsc) protocol.

It includes:
1.  A Flask server protecting a resource with DBSC.
2.  A client simulator script that emulates a DBSC-compliant browser/client.

## Prerequisites

- Python 3.11+
- Dependencies:
    ```bash
    pip install -r requirements.txt
    ```

## Running the Demo

### 1. Start the Server

```bash
python3.11 app.py
```

The server will run on `http://127.0.0.1:5000`.

*Note: For this local demo, the `Secure` cookie flag is disabled to allow testing over HTTP. In a real deployment, HTTPS and `Secure` cookies are mandatory.*

### 2. Run the Client Simulator

Open a new terminal and run:

```bash
python3.11 client_simulator.py
```

The simulator will:
1.  **Login**: Authenticate and receive a long-lived session cookie + `Secure-Session-Registration` header.
2.  **Date Generation**: Generate an EC key pair (P-256).
3.  **Registration**: Call `/StartSession` to register the public key and obtain a session configuration + short-lived cookie.
4.  **Access**: Access the protected `/home` page using the short-lived cookie.
5.  **Refresh**: Simulate a cookie refresh by:
    -   Calling `/RefreshEndpoint` (receiving a 403 Challenge).
    -   Signing the challenge with the private key.
    -   Calling `/RefreshEndpoint` with the proof to get a refreshed cookie.

### 3. Browser Testing (Experimental)

You can also visit `http://127.0.0.1:5000` in Chrome.
- login with any username.
- You will be redirected to the Home page.
- **Note**: Current stable Chrome versions may not support the DBSC API fully without specific flags (`chrome://flags/#enable-dbsc`) or if the site is not HTTPS (localhost might be an exception depending on flags). The client simulator is the best way to verify the protocol flow.
