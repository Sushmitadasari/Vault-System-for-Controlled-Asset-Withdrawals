# Secure Vault System

Welcome to the Secure Vault System - a smart contract solution that takes a unique approach to handling cryptocurrency funds. Instead of cramming everything into one contract, we've deliberately separated the responsibilities: one contract holds the money, and another decides who can withdraw it.

Why did we do this? Because in the world of decentralized finance, the more you can isolate and simplify each component's job, the safer and more auditable your system becomes.

## How It Works

Think of this system like a high-security bank vault with two different keys. You need both keys to open it, but they're held by different systems that don't trust each other blindly.

### The Authorization Manager

This is our "permission checker." It doesn't hold any money - it just knows who's allowed to take money out and makes sure each permission slip can only be used once. Think of it as the bank manager who verifies your withdrawal slip.

Here's what it does:
- Checks if withdrawal requests have valid digital signatures
- Makes sure each authorization can only be used once (no double-spending!)
- Keeps track of who's allowed to sign off on withdrawals
- Binds each permission to specific details (which vault, how much, to whom, etc.)

The key thing: this contract never touches your actual ETH.

### The Secure Vault

This is where your money actually lives. It's like a digital safe that only opens when the Authorization Manager gives it the green light.

What it does:
- Accepts ETH deposits from anyone (like a public donation box)
- Only releases funds when the Authorization Manager says it's okay
- Keeps perfect records of how much money it has
- Never makes decisions about permissions on its own

## Security Features We've Built In

We've learned from years of smart contract hacks and built in protections against the most common attack vectors:

- **No Replay Attacks**: Each authorization is like a check - once it's cashed, it can't be used again
- **Context Matters**: Every authorization is tied to specific details - you can't just copy someone else's permission and use it
- **Reentrancy Protection**: We prevent the classic "attack while processing" exploit
- **Strict Access Control**: Only designated people can create valid authorizations
- **Safe Update Pattern**: We update our internal records before sending any money

## What's In The Box

Here's how we've organized everything:

```
WITHDRAW_SYSTEM/
├─ contracts/
│  ├─ AuthorizationManager.sol   # The permission checker
│  └─ SecureVault.sol           # The money holder
├─ scripts/
│  └─ deploy.js                 # Sets everything up
├─ tests/
│  └─ system.spec.js           # Makes sure everything works
├─ docker/                      # For easy deployment
│  ├─ Dockerfile
│  └─ entrypoint.sh
├─ docker-compose.yml          # One-command setup
├─ hardhat.config.js           # Blockchain settings
├─ package.json                # Dependencies
└─ README.md                   # You're reading it!
```

## Getting Started

### What You'll Need

- Docker (the easiest way to run everything)
- Docker Compose (usually comes with Docker)
- Git (if you want to clone the repo)

### The Easy Way (Docker)

If you just want to see it working, run this command and grab a coffee:

```bash
docker-compose up --build
```

This will:
- Start a local blockchain (like your own mini-Ethereum)
- Compile and deploy both contracts
- Set up all the permissions
- Show you where everything is deployed

### After It's Running

Once everything's deployed, you can find the contract addresses and other important info in a few places:

- Check the deployer container logs
- Look at the `deployment-info.json` file that gets created
- Visit http://localhost:3000/deployment-info.json in your browser

### Your Local Blockchain Details

We use a deterministic setup so you'll always get the same addresses:

- **Test Phrase**: "test test test test test test test test test test test junk"
- **Main Account**: `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`
- **Connect Here**: `http://localhost:8545`
- **Chain ID**: `1337`

## How To Use It

### Putting Money In

This is the easy part - just send ETH to the vault address like you would to any other address:

```javascript
await signer.sendTransaction({
  to: secureVaultAddress,
  value: ethers.utils.parseEther("1.0") // Send 1 ETH
});
```

### Taking Money Out

This is where things get more interesting. You need to create a valid authorization first.

**Step 1: Create the authorization message**
```javascript
const messageHash = await authorizationManager.getMessageHash(
  vaultAddress,     // Which vault
  recipientAddress, // Who gets the money
  amount,          // How much
  nonce            // A unique number (prevents replay attacks)
);
```

**Step 2: Sign it with an authorized key**
```javascript
const signature = await authorizedSigner.signMessage(
  ethers.utils.arrayify(messageHash)
);
```

**Step 3: Execute the withdrawal**
```javascript
await secureVault.withdraw(
  recipientAddress,
  amount,
  nonce,
  signature
);
```

### A Complete Example

Here's a full example of how you might use this in practice:

```javascript
const { ethers } = require("ethers");

async function demonstrateVaultUsage() {
  // Connect to your local blockchain
  const provider = new ethers.providers.JsonRpcProvider("http://localhost:8545");
  const signer = new ethers.Wallet(YOUR_PRIVATE_KEY, provider);

  // Load the deployment info
  const deploymentInfo = require("./deployment-info.json");

  // Connect to the contracts
  const secureVault = new ethers.Contract(
    deploymentInfo.contracts.SecureVault,
    SecureVaultABI,
    signer
  );

  const authManager = new ethers.Contract(
    deploymentInfo.contracts.AuthorizationManager,
    AuthorizationManagerABI,
    signer
  );

  // First, let's put some money in
  console.log("Making a deposit...");
  await secureVault.deposit({ value: ethers.utils.parseEther("1") });

  // Now let's take some out
  const recipient = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
  const amount = ethers.utils.parseEther("0.5");
  const nonce = Date.now(); // Simple way to get a unique number

  console.log("Creating withdrawal authorization...");
  const messageHash = await authManager.getMessageHash(
    secureVault.address,
    recipient,
    amount,
    nonce
  );    

  const signature = await signer.signMessage(ethers.utils.arrayify(messageHash));

  console.log("Executing withdrawal...");
  await secureVault.withdraw(recipient, amount, nonce, signature);
  
  console.log("Done! Money has been transferred.");
}
```

## Testing Everything

We've written comprehensive tests to make sure everything works as expected. To run them:

```bash
npm install    # Get the dependencies
npm test      # Run all tests
```

If you want to see how much of the code is covered by tests:
```bash
npx hardhat coverage
```

You can also test everything through Docker:
```bash
docker-compose -f docker-compose.test.yml up --build
```

## Development Commands

Some handy commands if you're developing or modifying the system:

```bash
npm run compile  # Compile the smart contracts
npm run deploy   # Deploy to your local blockchain
npm run clean    # Clean up compiled files
npm run demo     # Run an interactive demonstration
```

## What Each Contract Does

### Authorization Manager
- Sets up the list of people allowed to sign withdrawals
- Checks if a withdrawal signature is valid
- Makes sure each authorization can only be used once
- Keeps track of what's been used
- Sends out events when authorizations are consumed

### Secure Vault
- Accepts ETH deposits from anyone
- Only allows withdrawals with valid authorizations
- Keeps accurate records of how much ETH it holds
- Sends out events for deposits and withdrawals
- Never makes authorization decisions itself

## Important Security Notes

Here are some things you should know:

- **One-time use**: Each authorization is like a check - once it's cashed, it's gone
- **Safe updates**: We always update our internal records before sending any ETH
- **No takebacks**: Once contracts are deployed and initialized, certain settings can't be changed
- **Standard signatures**: We follow Ethereum's standard way of verifying signatures

## Docker Services Explained

When you run `docker-compose up`, you get three services:

- **blockchain**: Your own private Ethereum network (running on port 8545)
- **deployer**: Compiles and deploys the contracts
- **info_server**: A simple web server that shows deployment info (port 3000)

## When Things Go Wrong

**Can't see the logs?**
```bash
docker-compose logs -f deployer
```

**Want to start fresh?**
```bash
docker-compose down -v          # Stop and remove everything
docker-compose up --build       # Start over
```

**Is the blockchain running?**
```bash
curl -X POST -H "Content-Type: application/json" \
--data '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' \
http://localhost:8545
```

## What We Guarantee

This system is designed with these promises in mind:

- **No double-spending**: Each authorization works exactly once
- **Complete context**: Withdrawals are tied to specific vaults, amounts, and recipients
- **Accurate bookkeeping**: The vault always knows exactly how much ETH it has
- **Attack protection**: Built-in defenses against common smart contract exploits  
- **Predictable deployment**: Same commands, same results, every time
- **Full transparency**: Every action generates an event you can track

## License and Contributing

This project is open source under the MIT License. If you want to contribute:

1. Fork the repository
2. Make your changes in a feature branch
3. Write tests for any new functionality
4. Submit a pull request

## A Word of Caution

This project is intended for learning and development. Before using it in production, conduct proper security audits and adjust parameters based on your specific requirements.