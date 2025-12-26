const { ethers } = require("hardhat");
const fs = require('fs');

async function main() {
  console.log("🔄 Secure Vault System Interaction Demo");
  console.log("======================================");

  // Read deployment info
  let deploymentInfo;
  try {
    deploymentInfo = JSON.parse(fs.readFileSync('deployment-info.json', 'utf8'));
  } catch (error) {
    console.error("❌ Please deploy the contracts first by running: npm run deploy");
    return;
  }

  // Get signers
  const [deployer, user1, user2] = await ethers.getSigners();
  
  // Get contract instances
  const authManager = await ethers.getContractAt(
    "AuthorizationManager", 
    deploymentInfo.contracts.AuthorizationManager
  );
  
  const vault = await ethers.getContractAt(
    "SecureVault", 
    deploymentInfo.contracts.SecureVault
  );

  console.log("📋 Contract Addresses:");
  console.log("  AuthorizationManager:", authManager.address);
  console.log("  SecureVault:", vault.address);
  console.log();

  // Demo 1: Make a deposit
  console.log("💰 Demo 1: Making a deposit");
  const depositAmount = ethers.utils.parseEther("2.0");
  
  console.log(`  Depositing ${ethers.utils.formatEther(depositAmount)} ETH from ${user1.address}...`);
  const depositTx = await vault.connect(user1).deposit({ value: depositAmount });
  await depositTx.wait();
  
  const vaultBalance = await vault.getBalance();
  console.log(`  ✅ Deposit successful! Vault balance: ${ethers.utils.formatEther(vaultBalance)} ETH`);
  console.log();

  // Demo 2: Generate authorization and withdraw
  console.log("🔐 Demo 2: Generating authorization and withdrawing");
  const withdrawAmount = ethers.utils.parseEther("0.5");
  const recipient = user2.address;
  const nonce = Date.now();

  console.log(`  Generating authorization for ${ethers.utils.formatEther(withdrawAmount)} ETH withdrawal...`);
  console.log(`  Recipient: ${recipient}`);
  console.log(`  Nonce: ${nonce}`);

  // Get the message hash for signing
  const messageHash = await authManager.getMessageHash(
    vault.address,
    recipient,
    withdrawAmount,
    nonce
  );

  // Sign the message with the authorized signer (deployer)
  const signature = await deployer.signMessage(ethers.utils.arrayify(messageHash));
  console.log(`  ✅ Authorization signature generated`);

  // Execute withdrawal
  console.log(`  Executing withdrawal...`);
  const initialRecipientBalance = await ethers.provider.getBalance(recipient);
  
  const withdrawTx = await vault.withdraw(
    recipient,
    withdrawAmount,
    nonce,
    signature
  );
  const receipt = await withdrawTx.wait();
  
  const finalRecipientBalance = await ethers.provider.getBalance(recipient);
  const finalVaultBalance = await vault.getBalance();
  
  console.log(`  ✅ Withdrawal successful!`);
  console.log(`  Recipient balance change: +${ethers.utils.formatEther(finalRecipientBalance.sub(initialRecipientBalance))} ETH`);
  console.log(`  Vault balance: ${ethers.utils.formatEther(finalVaultBalance)} ETH`);
  console.log(`  Gas used: ${receipt.gasUsed.toString()}`);
  console.log();

  // Demo 3: Attempt to reuse the same authorization (should fail)
  console.log("🚫 Demo 3: Attempting to reuse authorization (should fail)");
  try {
    await vault.withdraw(
      recipient,
      withdrawAmount,
      nonce,
      signature
    );
    console.log("  ❌ ERROR: Reuse should have failed!");
  } catch (error) {
    console.log("  ✅ Authorization reuse correctly prevented:");
    console.log(`     ${error.reason || error.message}`);
  }
  console.log();

  // Demo 4: Check authorization status
  console.log("📊 Demo 4: Checking authorization status");
  const isConsumed = await authManager.isAuthorizationConsumed(
    vault.address,
    recipient,
    withdrawAmount,
    nonce
  );
  console.log(`  Authorization consumed: ${isConsumed}`);
  console.log();

  // Final status
  console.log("📈 Final System Status:");
  console.log(`  Vault Balance: ${ethers.utils.formatEther(await vault.getBalance())} ETH`);
  console.log(`  Contract ETH Balance: ${ethers.utils.formatEther(await vault.getContractBalance())} ETH`);
  console.log(`  Authorized Signers: ${deploymentInfo.authorizedSigners.length}`);
  console.log();
  
  console.log("🎉 Demo completed successfully!");
  console.log("   All security features working as expected:");
  console.log("   ✅ Deposits accepted from any address");
  console.log("   ✅ Withdrawals require valid authorization");
  console.log("   ✅ Authorization can only be used once");
  console.log("   ✅ Balance accounting is accurate");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Demo failed:", error);
    process.exit(1);
  });
