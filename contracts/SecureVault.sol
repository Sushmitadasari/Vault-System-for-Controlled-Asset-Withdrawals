// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "./AuthorizationManager.sol";

/**
 * @title SecureVault
 * @dev Holds pooled funds and executes withdrawals with authorization validation
 */
contract SecureVault is ReentrancyGuard {
    // Events
    event Deposit(address indexed depositor, uint256 amount, uint256 newBalance);
    event Withdrawal(address indexed recipient, uint256 amount, uint256 remainingBalance, bytes32 indexed authorizationId);
    event AuthorizationManagerSet(address indexed authorizationManager);

    // State variables
    AuthorizationManager public authorizationManager;
    uint256 public totalBalance;
    address public owner;
    bool private initialized;

    // Modifiers
    modifier onlyOwner() {
        require(msg.sender == owner, "SecureVault: Not owner");
        _;
    }

    modifier onlyInitialized() {
        require(initialized, "SecureVault: Not initialized");
        _;
    }

    /**
     * @dev Constructor sets the deployer as owner
     */
    constructor() {
        owner = msg.sender;
    }

    /**
     * @dev Initialize the vault with an authorization manager (can only be called once)
     * @param _authorizationManager Address of the AuthorizationManager contract
     */
    function initialize(address _authorizationManager) external onlyOwner {
        require(!initialized, "SecureVault: Already initialized");
        require(_authorizationManager != address(0), "SecureVault: Invalid authorization manager address");

        authorizationManager = AuthorizationManager(_authorizationManager);
        initialized = true;

        emit AuthorizationManagerSet(_authorizationManager);
    }

    /**
     * @dev Receive function to accept deposits
     */
    receive() external payable {
        require(msg.value > 0, "SecureVault: Deposit amount must be greater than zero");
        
        totalBalance += msg.value;
        emit Deposit(msg.sender, msg.value, totalBalance);
    }

    /**
     * @dev Fallback function to accept deposits
     */
    fallback() external payable {
        require(msg.value > 0, "SecureVault: Deposit amount must be greater than zero");
        
        totalBalance += msg.value;
        emit Deposit(msg.sender, msg.value, totalBalance);
    }

    /**
     * @dev Explicit deposit function
     */
    function deposit() external payable {
        require(msg.value > 0, "SecureVault: Deposit amount must be greater than zero");
        
        totalBalance += msg.value;
        emit Deposit(msg.sender, msg.value, totalBalance);
    }

    /**
     * @dev Withdraw funds with proper authorization
     * @param recipient The address to receive the withdrawn funds
     * @param amount The amount to withdraw in wei
     * @param nonce A unique nonce for this authorization
     * @param signature The authorization signature
     */
    function withdraw(
        address payable recipient,
        uint256 amount,
        uint256 nonce,
        bytes calldata signature
    ) external onlyInitialized nonReentrant {
        // Validate inputs
        require(recipient != address(0), "SecureVault: Invalid recipient address");
        require(amount > 0, "SecureVault: Withdrawal amount must be greater than zero");
        require(amount <= totalBalance, "SecureVault: Insufficient vault balance");
        require(amount <= address(this).balance, "SecureVault: Insufficient contract balance");

        // Create authorization ID for event emission
        bytes32 authorizationId = keccak256(abi.encodePacked(
            address(this),
            recipient,
            amount,
            nonce,
            block.chainid
        ));

        // Request authorization validation from AuthorizationManager
        bool isAuthorized = authorizationManager.verifyAuthorization(
            address(this),
            recipient,
            amount,
            nonce,
            signature
        );

        require(isAuthorized, "SecureVault: Authorization verification failed");

        // Update internal accounting BEFORE transfer (checks-effects-interactions pattern)
        totalBalance -= amount;

        // Transfer funds
        (bool success, ) = recipient.call{value: amount}("");
        require(success, "SecureVault: Transfer failed");

        emit Withdrawal(recipient, amount, totalBalance, authorizationId);
    }

    /**
     * @dev Get the current vault balance
     * @return uint256 The current balance tracked by the contract
     */
    function getBalance() external view returns (uint256) {
        return totalBalance;
    }

    /**
     * @dev Get the actual contract balance (should match totalBalance)
     * @return uint256 The actual ETH balance of the contract
     */
    function getContractBalance() external view returns (uint256) {
        return address(this).balance;
    }

    /**
     * @dev Check if the vault has been initialized
     * @return bool True if initialized, false otherwise
     */
    function isInitialized() external view returns (bool) {
        return initialized;
    }

    /**
     * @dev Emergency function to recover funds (only owner, only if not initialized)
     * This is a safety mechanism in case of deployment issues
     */
    function emergencyRecovery() external onlyOwner {
        require(!initialized, "SecureVault: Cannot recover after initialization");
        require(address(this).balance > 0, "SecureVault: No funds to recover");

        uint256 balance = address(this).balance;
        totalBalance = 0;

        (bool success, ) = payable(owner).call{value: balance}("");
        require(success, "SecureVault: Recovery transfer failed");
    }

    /**
     * @dev Get authorization manager address
     * @return address The address of the authorization manager contract
     */
    function getAuthorizationManager() external view returns (address) {
        return address(authorizationManager);
    }
}
