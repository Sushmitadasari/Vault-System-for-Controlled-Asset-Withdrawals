#!/bin/sh

echo "🐳 Starting Secure Vault System Deployment Container..."
echo "=============================================="

# Wait for blockchain node to be ready
echo "⏳ Waiting for blockchain node to be ready..."
while ! nc -z blockchain 8545; do
  echo "   Blockchain node not ready, waiting 2 seconds..."
  sleep 2
done

echo "✅ Blockchain node is ready!"
echo

# Compile contracts
echo "🔨 Compiling smart contracts..."
npm run compile

if [ $? -ne 0 ]; then
  echo "❌ Contract compilation failed!"
  exit 1
fi

echo "✅ Smart contracts compiled successfully!"
echo

# Deploy contracts
echo "🚀 Deploying contracts to local blockchain..."
npm run deploy

if [ $? -ne 0 ]; then
  echo "❌ Contract deployment failed!"
  exit 1
fi

echo "✅ Contracts deployed successfully!"
echo

# Copy deployment info to logs directory for external access
if [ -f "deployment-info.json" ]; then
  cp deployment-info.json /app/logs/deployment-info.json
  echo "📋 Deployment info copied to logs directory"
  echo
fi

# Display deployment information
if [ -f "deployment-info.json" ]; then
  echo "📄 DEPLOYMENT INFORMATION:"
  echo "=========================="
  cat deployment-info.json
  echo
  echo "=========================="
else
  echo "⚠️  Warning: deployment-info.json not found"
fi

echo "🎉 Deployment container setup complete!"
echo "🔗 RPC URL: http://localhost:8545"
echo "📁 Deployment info available in: /app/logs/deployment-info.json"
echo

# Keep container running for debugging
echo "💤 Container will stay alive for debugging. Press Ctrl+C to exit."
tail -f /dev/null
