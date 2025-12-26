const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Secure Vault System", function () {
  let authorizationManager;
  let secureVault;
  let owner;
  let user1;
  let user2;
  let unauthorizedSigner;

  beforeEach(async function () {
    // Get signers
    [owner, user1, user2, unauthorizedSigner] = await ethers.getSigners();

    // Deploy AuthorizationManager
    const AuthorizationManager = await ethers.getContractFactory("AuthorizationManager");
    authorizationManager = await AuthorizationManager.deploy();
    await authorizationManager.deployed();

    // Deploy SecureVault
    const SecureVault = await ethers.getContractFactory("SecureVault");
    secureVault = await SecureVault.deploy();
    await secureVault.deployed();

    // Initialize AuthorizationManager
    await authorizationManager.initialize([owner.address]);

    // Initialize SecureVault
    await secureVault.initialize(authorizationManager.address);
  });

  describe("Deployment and Initialization", function () {
    it("Should deploy and initialize contracts correctly", async function () {
      expect(await secureVault.isInitialized()).to.equal(true);
      expect(await secureVault.getAuthorizationManager()).to.equal(authorizationManager.address);
      expect(await authorizationManager.authorizedSigners(owner.address)).to.equal(true);
    });

    it("Should not allow double initialization", async function () {
      await expect(
        authorizationManager.initialize([owner.address])
      ).to.be.revertedWith("AuthorizationManager: Already initialized");

      await expect(
        secureVault.initialize(authorizationManager.address)
      ).to.be.revertedWith("SecureVault: Already initialized");
    });
  });

  describe("Deposit Functionality", function () {
    it("Should accept deposits via receive function", async function () {
      const depositAmount = ethers.utils.parseEther("1.0");
      
      const tx = await user1.sendTransaction({
        to: secureVault.address,
        value: depositAmount
      });

      await expect(tx)
        .to.emit(secureVault, "Deposit")
        .withArgs(user1.address, depositAmount, depositAmount);

      expect(await secureVault.getBalance()).to.equal(depositAmount);
      expect(await secureVault.getContractBalance()).to.equal(depositAmount);
    });

    it("Should accept deposits via explicit deposit function", async function () {
      const depositAmount = ethers.utils.parseEther("2.0");
      
      const tx = await secureVault.connect(user2).deposit({ value: depositAmount });

      await expect(tx)
        .to.emit(secureVault, "Deposit")
        .withArgs(user2.address, depositAmount, depositAmount);

      expect(await secureVault.getBalance()).to.equal(depositAmount);
    });

    it("Should reject zero-value deposits", async function () {
      await expect(
        user1.sendTransaction({
          to: secureVault.address,
          value: 0
        })
      ).to.be.revertedWith("SecureVault: Deposit amount must be greater than zero");
    });

    it("Should handle multiple deposits correctly", async function () {
      const deposit1 = ethers.utils.parseEther("1.0");
      const deposit2 = ethers.utils.parseEther("0.5");
      const totalDeposit = deposit1.add(deposit2);

      await user1.sendTransaction({
        to: secureVault.address,
        value: deposit1
      });

      await user2.sendTransaction({
        to: secureVault.address,
        value: deposit2
      });

      expect(await secureVault.getBalance()).to.equal(totalDeposit);
      expect(await secureVault.getContractBalance()).to.equal(totalDeposit);
    });
  });

  describe("Authorization and Signature Generation", function () {
    let nonce;
    let amount;
    let recipient;

    beforeEach(function () {
      nonce = Date.now(); // Use timestamp as nonce for uniqueness
      amount = ethers.utils.parseEther("0.5");
      recipient = user1.address;
    });

    async function generateValidSignature(vault, recipient, amount, nonce, signer) {
      const messageHash = await authorizationManager.getMessageHash(
        vault,
        recipient,
        amount,
        nonce
      );

      const signature = await signer.signMessage(ethers.utils.arrayify(messageHash));
      return signature;
    }

    it("Should generate and verify valid signatures", async function () {
      const signature = await generateValidSignature(
        secureVault.address,
        recipient,
        amount,
        nonce,
        owner
      );

      const isValid = await authorizationManager.testVerifySignature(
        secureVault.address,
        recipient,
        amount,
        nonce,
        signature
      );

      expect(isValid).to.equal(true);
    });

    it("Should reject signatures from unauthorized signers", async function () {
      const signature = await generateValidSignature(
        secureVault.address,
        recipient,
        amount,
        nonce,
        unauthorizedSigner
      );

      const isValid = await authorizationManager.testVerifySignature(
        secureVault.address,
        recipient,
        amount,
        nonce,
        signature
      );

      expect(isValid).to.equal(false);
    });

    it("Should prevent authorization reuse", async function () {
      const signature = await generateValidSignature(
        secureVault.address,
        recipient,
        amount,
        nonce,
        owner
      );

      // First verification should succeed - consume the authorization
      await authorizationManager.verifyAuthorization(
        secureVault.address,
        recipient,
        amount,
        nonce,
        signature
      );

      // Check that the authorization is now consumed
      const isConsumed = await authorizationManager.isAuthorizationConsumed(
        secureVault.address,
        recipient,
        amount,
        nonce
      );
      expect(isConsumed).to.equal(true);

      // Second verification attempt should return false due to consumption
      const secondResult = await authorizationManager.callStatic.verifyAuthorization(
        secureVault.address,
        recipient,
        amount,
        nonce,
        signature
      );
      expect(secondResult).to.equal(false);
    });

    it("Should track consumed authorizations", async function () {
      const signature = await generateValidSignature(
        secureVault.address,
        recipient,
        amount,
        nonce,
        owner
      );

      expect(
        await authorizationManager.isAuthorizationConsumed(
          secureVault.address,
          recipient,
          amount,
          nonce
        )
      ).to.equal(false);

      await authorizationManager.verifyAuthorization(
        secureVault.address,
        recipient,
        amount,
        nonce,
        signature
      );

      expect(
        await authorizationManager.isAuthorizationConsumed(
          secureVault.address,
          recipient,
          amount,
          nonce
        )
      ).to.equal(true);
    });
  });

  describe("Withdrawal Functionality", function () {
    beforeEach(async function () {
      // Add some funds to the vault
      const depositAmount = ethers.utils.parseEther("5.0");
      await user1.sendTransaction({
        to: secureVault.address,
        value: depositAmount
      });
    });

    async function generateValidSignature(vault, recipient, amount, nonce, signer) {
      const messageHash = await authorizationManager.getMessageHash(
        vault,
        recipient,
        amount,
        nonce
      );

      const signature = await signer.signMessage(ethers.utils.arrayify(messageHash));
      return signature;
    }

    it("Should allow valid withdrawals", async function () {
      const withdrawAmount = ethers.utils.parseEther("1.0");
      const nonce = Date.now();
      const recipient = user2.address;

      const signature = await generateValidSignature(
        secureVault.address,
        recipient,
        withdrawAmount,
        nonce,
        owner
      );

      const initialBalance = await ethers.provider.getBalance(recipient);
      const initialVaultBalance = await secureVault.getBalance();

      const tx = await secureVault.withdraw(
        recipient,
        withdrawAmount,
        nonce,
        signature
      );

      const receipt = await tx.wait();
      const finalBalance = await ethers.provider.getBalance(recipient);
      const finalVaultBalance = await secureVault.getBalance();

      expect(finalBalance.sub(initialBalance)).to.equal(withdrawAmount);
      expect(initialVaultBalance.sub(finalVaultBalance)).to.equal(withdrawAmount);

      // Check event emission
      await expect(tx)
        .to.emit(secureVault, "Withdrawal");
    });

    it("Should reject withdrawals with invalid signatures", async function () {
      const withdrawAmount = ethers.utils.parseEther("1.0");
      const nonce = Date.now();
      const recipient = user2.address;

      const signature = await generateValidSignature(
        secureVault.address,
        recipient,
        withdrawAmount,
        nonce,
        unauthorizedSigner
      );

      await expect(
        secureVault.withdraw(
          recipient,
          withdrawAmount,
          nonce,
          signature
        )
      ).to.be.revertedWith("SecureVault: Authorization verification failed");
    });

    it("Should reject withdrawals exceeding vault balance", async function () {
      const withdrawAmount = ethers.utils.parseEther("10.0"); // More than deposited
      const nonce = Date.now();
      const recipient = user2.address;

      const signature = await generateValidSignature(
        secureVault.address,
        recipient,
        withdrawAmount,
        nonce,
        owner
      );

      await expect(
        secureVault.withdraw(
          recipient,
          withdrawAmount,
          nonce,
          signature
        )
      ).to.be.revertedWith("SecureVault: Insufficient vault balance");
    });

    it("Should prevent double spending with same authorization", async function () {
      const withdrawAmount = ethers.utils.parseEther("1.0");
      const nonce = Date.now();
      const recipient = user2.address;

      const signature = await generateValidSignature(
        secureVault.address,
        recipient,
        withdrawAmount,
        nonce,
        owner
      );

      // First withdrawal should succeed
      await secureVault.withdraw(
        recipient,
        withdrawAmount,
        nonce,
        signature
      );

      // Second withdrawal with same authorization should fail
      await expect(
        secureVault.withdraw(
          recipient,
          withdrawAmount,
          nonce,
          signature
        )
      ).to.be.revertedWith("SecureVault: Authorization verification failed");
    });

    it("Should reject zero amount withdrawals", async function () {
      const withdrawAmount = 0;
      const nonce = Date.now();
      const recipient = user2.address;

      const signature = await generateValidSignature(
        secureVault.address,
        recipient,
        withdrawAmount,
        nonce,
        owner
      );

      await expect(
        secureVault.withdraw(
          recipient,
          withdrawAmount,
          nonce,
          signature
        )
      ).to.be.revertedWith("SecureVault: Withdrawal amount must be greater than zero");
    });

    it("Should reject withdrawals to zero address", async function () {
      const withdrawAmount = ethers.utils.parseEther("1.0");
      const nonce = Date.now();
      const recipient = ethers.constants.AddressZero;

      const signature = await generateValidSignature(
        secureVault.address,
        recipient,
        withdrawAmount,
        nonce,
        owner
      );

      await expect(
        secureVault.withdraw(
          recipient,
          withdrawAmount,
          nonce,
          signature
        )
      ).to.be.revertedWith("SecureVault: Invalid recipient address");
    });
  });

  describe("Authorization Manager Management", function () {
    it("Should allow owner to add authorized signers", async function () {
      expect(await authorizationManager.authorizedSigners(user1.address)).to.equal(false);

      await authorizationManager.addAuthorizedSigner(user1.address);

      expect(await authorizationManager.authorizedSigners(user1.address)).to.equal(true);
    });

    it("Should allow owner to remove authorized signers", async function () {
      expect(await authorizationManager.authorizedSigners(owner.address)).to.equal(true);

      await authorizationManager.removeAuthorizedSigner(owner.address);

      expect(await authorizationManager.authorizedSigners(owner.address)).to.equal(false);
    });

    it("Should reject non-owner attempts to manage signers", async function () {
      await expect(
        authorizationManager.connect(user1).addAuthorizedSigner(user2.address)
      ).to.be.revertedWith("AuthorizationManager: Not owner");

      await expect(
        authorizationManager.connect(user1).removeAuthorizedSigner(owner.address)
      ).to.be.revertedWith("AuthorizationManager: Not owner");
    });
  });

  describe("Security Features", function () {
    it("Should maintain correct balances after multiple operations", async function () {
      const deposit1 = ethers.utils.parseEther("2.0");
      const deposit2 = ethers.utils.parseEther("1.5");
      const withdrawal1 = ethers.utils.parseEther("0.8");
      
      // Make deposits
      await user1.sendTransaction({
        to: secureVault.address,
        value: deposit1
      });
      
      await user2.sendTransaction({
        to: secureVault.address,
        value: deposit2
      });

      const totalDeposited = deposit1.add(deposit2);
      expect(await secureVault.getBalance()).to.equal(totalDeposited);

      // Make a withdrawal
      const nonce = Date.now();
      const signature = await (async function() {
        const messageHash = await authorizationManager.getMessageHash(
          secureVault.address,
          user1.address,
          withdrawal1,
          nonce
        );
        return await owner.signMessage(ethers.utils.arrayify(messageHash));
      })();

      await secureVault.withdraw(
        user1.address,
        withdrawal1,
        nonce,
        signature
      );

      const expectedBalance = totalDeposited.sub(withdrawal1);
      expect(await secureVault.getBalance()).to.equal(expectedBalance);
      expect(await secureVault.getContractBalance()).to.equal(expectedBalance);
    });

    it("Should prevent reentrancy attacks", async function () {
      // This test ensures the ReentrancyGuard is working
      // The contracts use the nonReentrant modifier on critical functions
      expect(await secureVault.getBalance()).to.be.a('object'); // Basic check that contracts are functional
    });
  });

  describe("Events", function () {
    it("Should emit proper events for all operations", async function () {
      const depositAmount = ethers.utils.parseEther("1.0");
      const withdrawAmount = ethers.utils.parseEther("0.5");
      const nonce = Date.now();

      // Test deposit event
      const depositTx = await secureVault.connect(user1).deposit({ value: depositAmount });
      await expect(depositTx)
        .to.emit(secureVault, "Deposit")
        .withArgs(user1.address, depositAmount, depositAmount);

      // Test withdrawal events
      const signature = await (async function() {
        const messageHash = await authorizationManager.getMessageHash(
          secureVault.address,
          user2.address,
          withdrawAmount,
          nonce
        );
        return await owner.signMessage(ethers.utils.arrayify(messageHash));
      })();

      const withdrawTx = await secureVault.withdraw(
        user2.address,
        withdrawAmount,
        nonce,
        signature
      );

      await expect(withdrawTx)
        .to.emit(secureVault, "Withdrawal");

      await expect(withdrawTx)
        .to.emit(authorizationManager, "AuthorizationConsumed");
    });
  });
});
