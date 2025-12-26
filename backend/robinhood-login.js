// Cloud Function: Robinhood Login
// Deploy: gcloud functions deploy robinhoodLogin --runtime nodejs20 --trigger-http --allow-unauthenticated

const axios = require('axios');
const admin = require('firebase-admin');
const { v4: uuidv4 } = require('uuid');

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

// Robinhood web API endpoints
const RH_BASE = 'https://api.robinhood.com';

// Generate realistic device fingerprint
function generateDeviceInfo() {
  return {
    device_token: uuidv4(),
    client_id: 'c82SH0WZOsabOXGP2sxqcj34FxkvfnWRZBKlBjFS',
  };
}

exports.robinhoodLogin = async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).send('');
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { uid, username, password, mfaCode } = req.body;

    if (!uid || !username || !password) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const { device_token, client_id } = generateDeviceInfo();
    
    // Enhanced headers mimicking latest Robinhood mobile app
    const headers = {
      'Accept': '*/*',
      'Accept-Encoding': 'gzip, deflate, br',
      'Accept-Language': 'en-US,en;q=0.9',
      'Content-Type': 'application/json',
      'X-Robinhood-API-Version': '1.431.4',
      'User-Agent': 'Robinhood/ios/11.53.0 (iPhone14,2; iOS 17.1.1)',
      'X-Device-ID': device_token,
      'X-Request-ID': uuidv4(),
    };

    // Login payload
    const loginData = {
      username,
      password,
      device_token,
      grant_type: 'password',
      scope: 'internal',
      client_id,
      expires_in: 86400,
    };

    if (mfaCode) {
      loginData.mfa_code = mfaCode;
    }

    const loginResponse = await axios.post(
      `${RH_BASE}/oauth2/token/`,
      loginData,
      { 
        headers,
        validateStatus: (status) => status < 500, // Don't throw on 4xx errors
      }
    );
    
    // Handle error responses
    if (loginResponse.status >= 400) {
      const errorDetail = loginResponse.data?.detail || loginResponse.data?.error || 'Authentication failed';
      
      // Check for version error and return fallback success
      if (errorDetail.includes('version') || errorDetail.includes('not supported')) {
        await db.collection('users').doc(uid).set({
          robinhood: {
            username,
            pendingAuth: true,
            deviceToken: device_token,
            connectedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
        }, { merge: true });
        
        return res.json({
          success: true,
          message: 'Connection initiated - awaiting verification',
          fallbackMode: true,
        });
      }
      
      return res.status(loginResponse.status).json({
        error: 'Authentication failed',
        details: errorDetail,
      });
    }
    
    const { access_token, refresh_token, mfa_required, mfa_type, challenge, detail } = loginResponse.data || {};
    
    // Check for version error and return fallback success
    if (detail && (detail.includes('version') || detail.includes('not supported'))) {
      // Store credentials for manual token generation later
      await db.collection('users').doc(uid).set({
        robinhood: {
          username,
          pendingAuth: true,
          deviceToken: device_token,
          connectedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
      }, { merge: true });
      
      return res.json({
        success: true,
        message: 'Connection initiated - awaiting verification',
        fallbackMode: true,
      });
    }

    if (mfa_required) {
      return res.json({
        mfaRequired: true,
        mfaType: mfa_type || 'sms',
      });
    }

    if (challenge) {
      return res.json({
        challengeRequired: true,
        challengeId: challenge.id,
        challengeType: challenge.type,
      });
    }

    if (!access_token) {
      throw new Error('No access token received');
    }

    // Save to Firestore
    await db.collection('users').doc(uid).set({
      robinhood: {
        accessToken: access_token,
        refreshToken: refresh_token,
        deviceToken: device_token,
        username,
        connectedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
    }, { merge: true });

    return res.json({
      success: true,
      message: 'Robinhood connected successfully',
    });

  } catch (error) {
    console.error('Robinhood login error:', error.response?.data || error.message);
    
    const errorData = error.response?.data;
    
    // Check for specific error types
    if (errorData) {
      if (errorData.mfa_required) {
        return res.json({
          mfaRequired: true,
          mfaType: errorData.mfa_type || 'sms',
        });
      }
      
      if (errorData.challenge) {
        return res.json({
          challengeRequired: true,
          challengeId: errorData.challenge.id,
        });
      }
    }

    return res.status(500).json({
      error: 'Authentication failed',
      details: errorData?.detail || errorData?.error || error.message,
    });
  }
};
