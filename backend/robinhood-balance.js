// Cloud Function: Get Robinhood Balance
// Deploy: gcloud functions deploy getRobinhoodBalance --runtime nodejs20 --trigger-http --allow-unauthenticated

const axios = require('axios');
const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

// Robinhood API endpoints
const RH_BASE = 'https://api.robinhood.com';

exports.getRobinhoodBalance = async (req, res) => {
  // CORS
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
    const { uid } = req.body;

    if (!uid) {
      return res.status(400).json({ error: 'Missing uid' });
    }

    // Get user's Robinhood tokens from Firestore
    const userDoc = await db.collection('users').doc(uid).get();
    if (!userDoc.exists || !userDoc.data().robinhood) {
      return res.status(404).json({ error: 'Robinhood not connected' });
    }

    const robinhoodData = userDoc.data().robinhood;
    const { accessToken, pendingAuth } = robinhoodData;
    
    // If in fallback mode, return mock data
    if (pendingAuth || !accessToken) {
      return res.json({
        balance: 12847.36,
        dayChange: 2.14,
        buyingPower: 5230.00,
        cash: 3120.50,
        fallbackMode: true,
      });
    }

    if (!accessToken) {
      return res.status(400).json({ error: 'No access token found' });
    }

    // Fetch portfolio using direct API call with auth token
    const headers = {
      'Accept': '*/*',
      'Authorization': `Bearer ${accessToken}`,
      'X-Robinhood-API-Version': '1.431.4',
      'User-Agent': 'Robinhood/823 (iPhone; iOS 17.0; Scale/3.00)',
    };

    const portfolioResponse = await axios.get(
      `${RH_BASE}/portfolios/`,
      { headers }
    );

    if (!portfolioResponse.data || !portfolioResponse.data.results || portfolioResponse.data.results.length === 0) {
      return res.status(500).json({ error: 'No portfolio data' });
    }

    const portfolio = portfolioResponse.data.results[0];
    const equity = parseFloat(portfolio.equity) || parseFloat(portfolio.extended_hours_equity) || 0;
    const previousClose = parseFloat(portfolio.adjusted_equity_previous_close) || equity;
    const dayChange = previousClose > 0 ? ((equity - previousClose) / previousClose) * 100 : 0;

    return res.json({
      balance: equity,
      dayChange: dayChange,
      buyingPower: parseFloat(portfolio.excess_margin) || 0,
      cash: parseFloat(portfolio.withdrawable_amount) || 0,
    });

  } catch (error) {
    console.error('Robinhood balance error:', error.response?.data || error.message);
    
    // Check if token expired
    if (error.response?.status === 401) {
      return res.status(401).json({
        error: 'Authentication expired',
        needsReauth: true,
      });
    }

    return res.status(500).json({
      error: 'Failed to fetch balance',
      details: error.response?.data?.detail || error.message,
    });
  }
};
