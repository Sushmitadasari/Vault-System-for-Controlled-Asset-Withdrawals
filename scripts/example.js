// Example script showing how to interact with the deployed contracts
const { ethers } = require("ethers");

async function main() {
  console.log("🔗 Secure Vault System - Interaction Example");
  console.log("============================================");

  try {
    // Connect to local blockchain
    const provider = new ethers.providers.JsonRpcProvider("http://localhost:8545");
    
    // Use the deterministic account from Ganache
    const privateKey = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
    const signer = new ethers.Wallet(privateKey, provider);
    
    console.log("📝 Connected with account:", signer.address);
    console.log("💰 Account balance:", ethers.utils.formatEther(await signer.getBalance()), "ETH");
    console.log();

    // Load deployment info
    let deploymentInfo;
    try {
      deploymentInfo = require('./deployment-info.json');
    } catch (error) {
      console.error("❌ Could not load deployment-info.json. Make sure contracts are deployed.");
      console.log("   Run: docker-compose up");
      return;
    }

    console.log("📋 Contract Addresses:");
    console.log("   AuthorizationManager:", deploymentInfo.contracts.AuthorizationManager);
    console.log("   SecureVault:", deploymentInfo.contracts.SecureVault);
    console.log();

    // Load contract ABIs (simplified for example)
    const secureVaultAddress = deploymentInfo.contracts.SecureVault;
    const authManagerAddress = deploymentInfo.contracts.AuthorizationManager;

    // For this example, we'll create minimal ABIs
    const secureVaultABI = [
      "function deposit() external payable",
      "function withdraw(address payable recipient, uint256 amount, uint256 nonce, bytes calldata signature) external",
      "function getBalance() external view returns (uint256)",
      "function getContractBalance() external view returns (uint256)",
      "event Deposit(address indexed depositor, uint256 amount, uint256 newBalance)",
      "event Withdrawal(address indexed recipient, uint256 amount, uint256 remainingBalance, bytes32 indexed authorizationId)"
    ];

    const authManagerABI = [
      "function getMessageHash(address vault, address recipient, uint256 amount, uint256 nonce) external view returns (bytes32)",
      "function authorizedSigners(address) external view returns (bool)"
    ];

    const secureVault = new ethers.Contract(secureVaultAddress, secureVaultABI, signer);
    const authManager = new ethers.Contract(authManagerAddress, authManagerABI, signer);

    // Check initial state
    console.log("📊 Initial Vault State:");
    console.log("   Tracked Balance:", ethers.utils.formatEther(await secureVault.getBalance()), "ETH");
    console.log("   Contract Balance:", ethers.utils.formatEther(await secureVault.getContractBalance()), "ETH");
    console.log("   Is Signer Authorized:", await authManager.authorizedSigners(signer.address));
    console.log();

    // Make a deposit
    console.log("💵 Making deposit of 2.0 ETH...");
    const depositAmount = ethers.utils.parseEther("2.0");
    const depositTx = await secureVault.deposit({ value: depositAmount });
    await depositTx.wait();
    console.log("✅ Deposit successful! TX:", depositTx.hash);
    
    console.log("   New Vault Balance:", ethers.utils.formatEther(await secureVault.getBalance()), "ETH");
    console.log();

    // Create withdrawal authorization
    const recipient = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"; // Second account from mnemonic
    const withdrawAmount = ethers.utils.parseEther("0.5");
    const nonce = Date.now(); // Use timestamp as nonce
    
    console.log("🔐 Creating withdrawal authorization...");
    console.log("   Recipient:", recipient);
    console.log("   Amount:", ethers.utils.formatEther(withdrawAmount), "ETH");
    console.log("   Nonce:", nonce);

    // Get message hash
    const messageHash = await authManager.getMessageHash(
      secureVault.address,
      recipient,
      withdrawAmount,
      nonce
    );
    
    console.log("   Message Hash:", messageHash);

    // Sign the message
    const signature = await signer.signMessage(ethers.utils.arrayify(messageHash));
    console.log("   Signature:", signature);
    console.log();

    // Execute withdrawal
    console.log("💸 Executing withdrawal...");
    const withdrawTx = await secureVault.withdraw(
      recipient,
      withdrawAmount,
      nonce,
      signature
    );
    await withdrawTx.wait();
    
    console.log("✅ Withdrawal successful! TX:", withdrawTx.hash);
    console.log("   Final Vault Balance:", ethers.utils.formatEther(await secureVault.getBalance()), "ETH");
    console.log();

    console.log("🎉 Example completed successfully!");
    
  } catch (error) {
    console.error("❌ Error:", error.message);
    if (error.reason) {
      console.error("   Reason:", error.reason);
    }
  }
}

if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = main;
