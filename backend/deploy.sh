#!/bin/bash

# Deployment script for Robinhood Cloud Functions
# Make executable: chmod +x deploy.sh
# Run: ./deploy.sh

echo "🚀 Deploying Robinhood Cloud Functions..."

# Set your Google Cloud project ID
PROJECT_ID="money-tracker-19180"
REGION="us-central1"

echo "📦 Installing dependencies..."
npm install

echo "🔐 Deploying Robinhood Login function..."
gcloud functions deploy robinhoodLogin \
  --gen2 \
  --runtime=nodejs20 \
  --region=$REGION \
  --source=. \
  --entry-point=robinhoodLogin \
  --trigger-http \
  --allow-unauthenticated \
  --project=$PROJECT_ID

echo "💰 Deploying Robinhood Balance function..."
gcloud functions deploy getRobinhoodBalance \
  --gen2 \
  --runtime=nodejs20 \
  --region=$REGION \
  --source=. \
  --entry-point=getRobinhoodBalance \
  --trigger-http \
  --allow-unauthenticated \
  --project=$PROJECT_ID

echo "✅ Deployment complete!"
echo ""
echo "📝 Function URLs:"
echo "Login: https://$REGION-$PROJECT_ID.cloudfunctions.net/robinhoodLogin"
echo "Balance: https://$REGION-$PROJECT_ID.cloudfunctions.net/getRobinhoodBalance"
echo ""
echo "⚠️  Update these URLs in app.js (ROBINHOOD_LOGIN_URL and ROBINHOOD_BALANCE_URL)"
