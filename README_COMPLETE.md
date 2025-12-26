# Secure Vault System

A decentralized multi-contract vault system that separates fund custody from authorization validation to provide enhanced security for withdrawal operations.

## 🏗️ System Architecture

The system consists of two smart contracts that work together to provide secure fund management:

### 1. **AuthorizationManager Contract**
- **Responsibility**: Validates withdrawal permissions using cryptographic signatures
- **Key Features**:
  - ECDSA signature verification
  - One-time authorization consumption (prevents replay attacks)
  - Multi-signer support with owner-managed authorization list
  - Network and contract binding for security
  - Nonce-based uniqueness mechanism

### 2. **SecureVault Contract**
- **Responsibility**: Holds and transfers funds based on validated authorizations
- **Key Features**:
  - Accepts deposits from any address
  - Validates withdrawals through AuthorizationManager
  - Maintains accurate internal accounting
  - Follows checks-effects-interactions pattern
  - Reentrancy protection

## 🔒 Security Features

- **Authorization Separation**: Vault never performs signature verification itself
- **One-Time Use**: Each authorization can only be consumed once
- **Network Binding**: Authorizations are bound to specific blockchain networks
- **Contract Binding**: Authorizations are bound to specific vault instances
- **Nonce System**: Prevents replay attacks with unique identifiers
- **Balance Protection**: Withdrawals cannot exceed available funds
- **Reentrancy Guards**: Protection against reentrancy attacks
- **Initialization Protection**: Prevents double initialization

## 📁 Project Structure

```
/
├── contracts/
│   ├── AuthorizationManager.sol    # Authorization validation contract
│   └── SecureVault.sol            # Fund custody contract
├── scripts/
│   └── deploy.js                  # Deployment script with verification
├── tests/
│   └── system.spec.js            # Comprehensive test suite
├── docker/
│   ├── Dockerfile                # Container setup
│   └── entrypoint.sh            # Deployment automation
├── docker-compose.yml            # Multi-service orchestration
├── hardhat.config.js            # Hardhat configuration
├── package.json                 # Dependencies and scripts
└── README.md                    # This file
```

## 🚀 Quick Start

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn
- Docker (for containerized deployment)

### Option 1: Local Development Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Compile contracts**:
   ```bash
   npm run compile
   ```

3. **Run tests**:
   ```bash
   npm test
   ```

4. **Start local blockchain**:
   ```bash
   npx hardhat node
   ```

5. **Deploy contracts** (in a new terminal):
   ```bash
   npm run deploy
   ```

### Option 2: Docker Setup (Recommended for Evaluation)

1. **Start the complete system**:
   ```bash
   docker-compose up --build
   ```

This will:
- Start a local Ethereum blockchain (Ganache)
- Compile and deploy both contracts
- Initialize the contracts with proper configuration
- Output deployment information
- Serve deployment info at `http://localhost:3000/deployment-info.json`

## 📋 Deployment Information

After successful deployment, you'll find contract addresses and network details in:
- `deployment-info.json` (local file)
- `http://localhost:3000/deployment-info.json` (Docker setup)

Example deployment info:
```json
{
  "network": "localhost",
  "chainId": 1337,
  "deployer": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  "contracts": {
    "AuthorizationManager": "0x5FbDB2315678afecb367f032d93F642f64180aa3",
    "SecureVault": "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512"
  },
  "authorizedSigners": ["0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"],
  "rpcUrl": "http://localhost:8545"
}
```

## 💡 Usage Examples

### Making a Deposit

Send ETH directly to the SecureVault contract address:

```javascript
const tx = await signer.sendTransaction({
  to: vaultAddress,
  value: ethers.utils.parseEther("1.0")
});
```

### Generating Authorization for Withdrawal

```javascript
const ethers = require('ethers');

// Parameters
const vaultAddress = "0x...";
const recipient = "0x...";
const amount = ethers.utils.parseEther("0.5");
const nonce = Date.now(); // Use unique nonce

// Create message hash
const messageHash = ethers.utils.solidityKeccak256(
  ["address", "address", "uint256", "uint256", "uint256"],
  [vaultAddress, recipient, amount, nonce, chainId]
);

// Sign the message
const signature = await signer.signMessage(ethers.utils.arrayify(messageHash));
```

### Executing a Withdrawal

```javascript
const tx = await secureVault.withdraw(
  recipientAddress,
  amount,
  nonce,
  signature
);
```

## 🧪 Testing

The system includes comprehensive tests covering:

- **Deployment and Initialization**: Proper contract setup
- **Deposit Functionality**: ETH deposits and balance tracking
- **Authorization System**: Signature generation and validation
- **Withdrawal Security**: Valid/invalid withdrawal attempts
- **Anti-Replay Protection**: Prevention of authorization reuse
- **Access Control**: Signer management by contract owner
- **Event Emission**: Proper logging of all operations
- **Edge Cases**: Zero amounts, invalid addresses, insufficient funds

Run tests with:
```bash
npm test
```

## 🔧 Configuration

### Network Configuration (hardhat.config.js)
- **Solidity Version**: 0.8.19
- **Optimizer**: Enabled (200 runs)
- **Local Network**: Chainid 1337, RPC: http://localhost:8545

### Docker Configuration
- **Blockchain**: Ganache CLI with deterministic accounts
- **Network**: Custom bridge network for service communication
- **Ports**: 8545 (blockchain), 3000 (info server)
- **Persistence**: Deployment info saved to logs volume

## 🔐 Security Considerations

### Authorization Flow
1. Off-chain signature generation using authorized private key
2. Message includes: vault address, recipient, amount, nonce, chain ID
3. On-chain signature verification by AuthorizationManager
4. One-time consumption prevents replay attacks
5. Fund transfer only after successful authorization

### Best Practices Implemented
- **Checks-Effects-Interactions**: State updates before external calls
- **Reentrancy Protection**: NonReentrant modifiers on critical functions
- **Access Control**: Owner-only functions for signer management
- **Input Validation**: Comprehensive parameter checking
- **Event Logging**: Complete audit trail through events

## 🚨 Common Issues & Solutions

### "Port 8545 already in use"
```bash
# Find and kill process using port 8545
netstat -ano | findstr :8545
taskkill /PID <PID> /F
```

### "Docker Desktop not running"
- Start Docker Desktop application
- Or use local development setup instead

### "Authorization verification failed"
- Ensure signature is generated with authorized signer's private key
- Verify message parameters match exactly
- Check that nonce hasn't been used before

### "Insufficient vault balance"
- Make deposits to vault before attempting withdrawals
- Check vault balance: `secureVault.getBalance()`

## 📊 System Invariants

The system maintains these critical invariants:
1. **Balance Consistency**: `vaultBalance >= 0` always
2. **Authorization Uniqueness**: Each authorization ID can only be consumed once
3. **Signature Validation**: Only authorized signers can create valid authorizations
4. **Network Binding**: Authorizations are valid only on intended network
5. **Atomic Operations**: Withdrawal authorization and fund transfer happen atomically

## 🎯 Key Features Demonstrated

- ✅ **Multi-contract architecture** with clear separation of concerns
- ✅ **Cryptographic authorization** using ECDSA signatures
- ✅ **Replay attack prevention** through nonce-based authorization consumption
- ✅ **Network and contract binding** for enhanced security
- ✅ **Comprehensive test coverage** with edge cases
- ✅ **Docker containerization** for reproducible deployments
- ✅ **Event-based observability** for all operations
- ✅ **Reentrancy protection** and secure coding patterns

## 📈 Production Considerations

For production deployment, consider:
- Using hardware security modules (HSMs) for key management
- Implementing multi-signature authorization schemes
- Adding time-based authorization expiry
- Implementing withdrawal limits and rate limiting
- Adding emergency pause functionality
- Comprehensive monitoring and alerting
- Regular security audits

## 📞 Support

For issues or questions:
1. Check the comprehensive test suite for usage examples
2. Review deployment logs for detailed information
3. Verify all prerequisites are installed correctly
4. Ensure Docker Desktop is running (for containerized setup)

---

**Built with security and reliability in mind for decentralized fund management.**
