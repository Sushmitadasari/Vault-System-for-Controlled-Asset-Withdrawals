const { ethers } = require("hardhat");

async function main() {
  console.log("🚀 Starting deployment process...");
  console.log("=====================================");

  // Get the deployer account
  const [deployer] = await ethers.getSigners();
  console.log("📝 Deploying contracts with account:", deployer.address);
  console.log("💰 Account balance:", ethers.utils.formatEther(await deployer.getBalance()), "ETH");
  console.log("🌐 Network:", (await ethers.provider.getNetwork()).name);
  console.log("🔗 Chain ID:", (await ethers.provider.getNetwork()).chainId);
  console.log();

  // Step 1: Deploy AuthorizationManager
  console.log("📦 Deploying AuthorizationManager...");
  const AuthorizationManager = await ethers.getContractFactory("AuthorizationManager");
  const authorizationManager = await AuthorizationManager.deploy();
  await authorizationManager.deployed();
  
  console.log("✅ AuthorizationManager deployed to:", authorizationManager.address);
  console.log("🔄 Transaction hash:", authorizationManager.deployTransaction.hash);
  console.log();

  // Step 2: Deploy SecureVault
  console.log("📦 Deploying SecureVault...");
  const SecureVault = await ethers.getContractFactory("SecureVault");
  const secureVault = await SecureVault.deploy();
  await secureVault.deployed();
  
  console.log("✅ SecureVault deployed to:", secureVault.address);
  console.log("🔄 Transaction hash:", secureVault.deployTransaction.hash);
  console.log();

  // Step 3: Initialize AuthorizationManager with deployer as authorized signer
  console.log("🔧 Initializing AuthorizationManager...");
  const initAuthTx = await authorizationManager.initialize([deployer.address]);
  await initAuthTx.wait();
  console.log("✅ AuthorizationManager initialized with signer:", deployer.address);
  console.log("🔄 Transaction hash:", initAuthTx.hash);
  console.log();

  // Step 4: Initialize SecureVault with AuthorizationManager address
  console.log("🔧 Initializing SecureVault...");
  const initVaultTx = await secureVault.initialize(authorizationManager.address);
  await initVaultTx.wait();
  console.log("✅ SecureVault initialized with AuthorizationManager:", authorizationManager.address);
  console.log("🔄 Transaction hash:", initVaultTx.hash);
  console.log();

  // Step 5: Verify deployment
  console.log("🔍 Verifying deployment...");
  const isVaultInitialized = await secureVault.isInitialized();
  const vaultAuthManager = await secureVault.getAuthorizationManager();
  const isSignerAuthorized = await authorizationManager.authorizedSigners(deployer.address);
  
  console.log("✅ Vault initialized:", isVaultInitialized);
  console.log("✅ Vault auth manager matches:", vaultAuthManager === authorizationManager.address);
  console.log("✅ Deployer is authorized signer:", isSignerAuthorized);
  console.log();

  // Final Summary
  console.log("🎉 DEPLOYMENT COMPLETED SUCCESSFULLY!");
  console.log("=====================================");
  console.log("📋 DEPLOYMENT SUMMARY:");
  console.log("  • Network:", (await ethers.provider.getNetwork()).name);
  console.log("  • Chain ID:", (await ethers.provider.getNetwork()).chainId);
  console.log("  • Deployer:", deployer.address);
  console.log("  • AuthorizationManager:", authorizationManager.address);
  console.log("  • SecureVault:", secureVault.address);
  console.log("  • Authorized Signer:", deployer.address);
  console.log();

  // Create deployment info file
  const deploymentInfo = {
    network: (await ethers.provider.getNetwork()).name,
    chainId: (await ethers.provider.getNetwork()).chainId,
    deployer: deployer.address,
    contracts: {
      AuthorizationManager: authorizationManager.address,
      SecureVault: secureVault.address
    },
    authorizedSigners: [deployer.address],
    deploymentTime: new Date().toISOString(),
    rpcUrl: "http://localhost:8545"
  };

  const fs = require('fs');
  fs.writeFileSync('deployment-info.json', JSON.stringify(deploymentInfo, null, 2));
  console.log("📄 Deployment info saved to: deployment-info.json");
  
  console.log();
  console.log("🔗 You can now interact with the contracts:");
  console.log("  • Make deposits to SecureVault by sending ETH to:", secureVault.address);
  console.log("  • Generate withdrawal signatures using the deployer private key");
  console.log("  • Call withdraw() on SecureVault with valid signatures");
  console.log();
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
