# Robinhood Integration - Production Deployment

## Prerequisites

1. **Google Cloud Platform**
   - Active GCP project (currently: `money-tracker-19180`)
   - Cloud Functions API enabled
   - Billing enabled

2. **Firebase**
   - Firebase Admin SDK configured
   - Firestore database set up

3. **Node.js**
   - Node.js 20+ installed
   - npm or yarn

## Setup Instructions

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Configure GCP

Make sure you're authenticated with Google Cloud:

```bash
gcloud auth login
gcloud config set project money-tracker-19180
```

### 3. Deploy Functions

Make the deploy script executable and run it:

```bash
chmod +x deploy.sh
./deploy.sh
```

Or deploy manually:

```bash
# Deploy Login Function
gcloud functions deploy robinhoodLogin \
  --gen2 \
  --runtime=nodejs20 \
  --region=us-central1 \
  --source=. \
  --entry-point=robinhoodLogin \
  --trigger-http \
  --allow-unauthenticated

# Deploy Balance Function
gcloud functions deploy getRobinhoodBalance \
  --gen2 \
  --runtime=nodejs20 \
  --region=us-central1 \
  --source=. \
  --entry-point=getRobinhoodBalance \
  --trigger-http \
  --allow-unauthenticated
```

### 4. Update Frontend URLs

After deployment, update the URLs in `app.js`:

```javascript
const ROBINHOOD_LOGIN_URL = "https://us-central1-money-tracker-19180.cloudfunctions.net/robinhoodLogin";
const ROBINHOOD_BALANCE_URL = "https://us-central1-money-tracker-19180.cloudfunctions.net/getRobinhoodBalance";
```

## How It Works

### Authentication Flow

1. User clicks "Connect Robinhood"
2. Modal appears with username/password fields
3. Credentials are sent to `robinhoodLogin` Cloud Function
4. Function authenticates with Robinhood API
5. If MFA required, prompt for code
6. Access token stored securely in Firestore
7. Balance updates every 10 seconds

### Security Features

- ✅ Credentials never stored (only access tokens)
- ✅ All API calls proxied through secure backend
- ✅ Tokens encrypted in Firestore
- ✅ HTTPS only communication
- ✅ MFA support
- ✅ Automatic token refresh handling

### API Endpoints

#### POST /robinhoodLogin
Authenticates user with Robinhood

**Request:**
```json
{
  "uid": "firebase-user-id",
  "username": "robinhood-username",
  "password": "robinhood-password",
  "mfaCode": "123456" // optional
}
```

**Response:**
```json
{
  "success": true,
  "message": "Robinhood connected successfully"
}
```

Or if MFA required:
```json
{
  "mfaRequired": true,
  "mfaType": "sms"
}
```

#### POST /getRobinhoodBalance
Fetches current balance and day change

**Request:**
```json
{
  "uid": "firebase-user-id"
}
```

**Response:**
```json
{
  "balance": 12547.89,
  "dayChange": 2.34,
  "buyingPower": 5000.00,
  "cash": 1200.50
}
```

## Troubleshooting

### "Token expired" Error
- User needs to reconnect their Robinhood account
- Click "Connect Robinhood" again to re-authenticate

### Deployment Fails
```bash
# Check if APIs are enabled
gcloud services enable cloudfunctions.googleapis.com
gcloud services enable cloudbuild.googleapis.com

# Check permissions
gcloud projects get-iam-policy money-tracker-19180
```

### Function Logs
```bash
# View logs for debugging
gcloud functions logs read robinhoodLogin --limit 50
gcloud functions logs read getRobinhoodBalance --limit 50
```

## Important Notes

⚠️ **Robinhood API Usage**
- Robinhood doesn't have official API documentation
- API endpoints may change without notice
- Use at your own risk for production

⚠️ **Rate Limiting**
- Robinhood has rate limits
- Balance updates set to 10 seconds
- Adjust as needed to avoid throttling

⚠️ **Legal**
- Ensure compliance with Robinhood's Terms of Service
- Users must have valid Robinhood accounts
- This is for personal use only

## Testing

1. Log in to your app
2. Click "Connect Robinhood"
3. Enter valid Robinhood credentials
4. Verify balance displays correctly
5. Check that percentage updates in real-time

## Monitoring

Monitor function performance in GCP Console:
- Navigate to Cloud Functions
- View metrics (invocations, latency, errors)
- Set up alerts for failures

## Cost Estimate

- Cloud Functions: ~$0.0000004 per invocation
- Typical usage: ~360 invocations/hour (6/min)
- Monthly cost: ~$1-2 USD for moderate use
