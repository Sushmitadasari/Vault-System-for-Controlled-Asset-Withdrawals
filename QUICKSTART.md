# Quick Usage Guide

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Local Blockchain (Terminal 1)
```bash
npx hardhat node
```
Keep this running in the background.

### 3. Deploy Contracts (Terminal 2)
```bash
npm run deploy
```

### 4. Run Tests
```bash
npm test
```

### 5. Run Interactive Demo
```bash
npm run demo
```

## 📋 What Gets Deployed

After running `npm run deploy`, you'll have:

- **AuthorizationManager**: Validates withdrawal signatures
- **SecureVault**: Holds funds and executes withdrawals
- **deployment-info.json**: Contains contract addresses and configuration

## 💡 Basic Operations

### Making a Deposit
Send ETH directly to the vault address:
```javascript
// Using ethers.js
await signer.sendTransaction({
  to: vaultAddress,
  value: ethers.utils.parseEther("1.0")
});
```

### Creating a Withdrawal Authorization
```javascript
// 1. Get message hash from AuthorizationManager
const messageHash = await authManager.getMessageHash(
  vaultAddress,
  recipientAddress, 
  amount,
  uniqueNonce
);

// 2. Sign with authorized private key
const signature = await authorizedSigner.signMessage(
  ethers.utils.arrayify(messageHash)
);
```

### Executing a Withdrawal
```javascript
await vault.withdraw(
  recipientAddress,
  amount,
  nonce,
  signature
);
```

## 🔒 Security Notes

- Each authorization can only be used **once**
- Only **authorized signers** can create valid signatures
- Withdrawals cannot exceed the **vault balance**
- All operations are **logged via events**

## 🐳 Docker Alternative

If you prefer Docker (requires Docker Desktop):
```bash
docker-compose up --build
```

This starts everything automatically and serves deployment info at:
- http://localhost:3000/deployment-info.json
