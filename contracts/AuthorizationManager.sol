// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title AuthorizationManager
 * @dev Responsible for validating withdrawal permissions and tracking authorization usage
 */
contract AuthorizationManager is ReentrancyGuard {
    using ECDSA for bytes32;

    // Events
    event AuthorizationConsumed(bytes32 indexed authorizationId, address indexed vault, address indexed recipient, uint256 amount);
    event AuthorizedSignerAdded(address indexed signer);
    event AuthorizedSignerRemoved(address indexed signer);
    
    // State variables
    mapping(bytes32 => bool) private consumedAuthorizations;
    mapping(address => bool) public authorizedSigners;
    address public owner;
    bool private initialized;

    // Modifiers
    modifier onlyOwner() {
        require(msg.sender == owner, "AuthorizationManager: Not owner");
        _;
    }

    modifier onlyInitialized() {
        require(initialized, "AuthorizationManager: Not initialized");
        _;
    }

    /**
     * @dev Constructor sets the deployer as owner
     */
    constructor() {
        owner = msg.sender;
    }

    /**
     * @dev Initialize the contract with authorized signers (can only be called once)
     * @param _authorizedSigners Array of addresses authorized to sign withdrawals
     */
    function initialize(address[] calldata _authorizedSigners) external onlyOwner {
        require(!initialized, "AuthorizationManager: Already initialized");
        require(_authorizedSigners.length > 0, "AuthorizationManager: No signers provided");

        for (uint256 i = 0; i < _authorizedSigners.length; i++) {
            require(_authorizedSigners[i] != address(0), "AuthorizationManager: Invalid signer address");
            authorizedSigners[_authorizedSigners[i]] = true;
            emit AuthorizedSignerAdded(_authorizedSigners[i]);
        }

        initialized = true;
    }

    /**
     * @dev Verifies and consumes a withdrawal authorization
     * @param vault The vault contract address
     * @param recipient The withdrawal recipient address
     * @param amount The withdrawal amount in wei
     * @param nonce A unique nonce for this authorization
     * @param signature The ECDSA signature of the authorization data
     * @return bool True if authorization is valid and consumed, false otherwise
     */
    function verifyAuthorization(
        address vault,
        address recipient,
        uint256 amount,
        uint256 nonce,
        bytes calldata signature
    ) external onlyInitialized nonReentrant returns (bool) {
        // Create authorization ID from parameters
        bytes32 authorizationId = _createAuthorizationId(vault, recipient, amount, nonce);
        
        // Check if authorization has already been consumed
        if (consumedAuthorizations[authorizationId]) {
            return false;
        }

        // Verify the signature
        if (!_verifySignature(vault, recipient, amount, nonce, signature)) {
            return false;
        }

        // Mark authorization as consumed
        consumedAuthorizations[authorizationId] = true;
        
        emit AuthorizationConsumed(authorizationId, vault, recipient, amount);
        
        return true;
    }

    /**
     * @dev Checks if an authorization has been consumed
     * @param vault The vault contract address
     * @param recipient The withdrawal recipient address
     * @param amount The withdrawal amount in wei
     * @param nonce A unique nonce for this authorization
     * @return bool True if authorization has been consumed, false otherwise
     */
    function isAuthorizationConsumed(
        address vault,
        address recipient,
        uint256 amount,
        uint256 nonce
    ) external view returns (bool) {
        bytes32 authorizationId = _createAuthorizationId(vault, recipient, amount, nonce);
        return consumedAuthorizations[authorizationId];
    }

    /**
     * @dev Add an authorized signer (only owner)
     * @param signer The address to add as an authorized signer
     */
    function addAuthorizedSigner(address signer) external onlyOwner onlyInitialized {
        require(signer != address(0), "AuthorizationManager: Invalid signer address");
        require(!authorizedSigners[signer], "AuthorizationManager: Signer already authorized");
        
        authorizedSigners[signer] = true;
        emit AuthorizedSignerAdded(signer);
    }

    /**
     * @dev Remove an authorized signer (only owner)
     * @param signer The address to remove from authorized signers
     */
    function removeAuthorizedSigner(address signer) external onlyOwner onlyInitialized {
        require(authorizedSigners[signer], "AuthorizationManager: Signer not authorized");
        
        authorizedSigners[signer] = false;
        emit AuthorizedSignerRemoved(signer);
    }

    /**
     * @dev Creates a deterministic authorization ID from parameters
     * @param vault The vault contract address
     * @param recipient The withdrawal recipient address
     * @param amount The withdrawal amount in wei
     * @param nonce A unique nonce for this authorization
     * @return bytes32 The authorization ID
     */
    function _createAuthorizationId(
        address vault,
        address recipient,
        uint256 amount,
        uint256 nonce
    ) private view returns (bytes32) {
        return keccak256(abi.encodePacked(
            vault,
            recipient,
            amount,
            nonce,
            block.chainid // Bind to specific network
        ));
    }

    /**
     * @dev Verifies the ECDSA signature for withdrawal authorization
     * @param vault The vault contract address
     * @param recipient The withdrawal recipient address
     * @param amount The withdrawal amount in wei
     * @param nonce A unique nonce for this authorization
     * @param signature The ECDSA signature
     * @return bool True if signature is valid, false otherwise
     */
    function _verifySignature(
        address vault,
        address recipient,
        uint256 amount,
        uint256 nonce,
        bytes calldata signature
    ) private view returns (bool) {
        // Create the base message hash (without Ethereum Signed Message prefix)
        bytes32 baseHash = keccak256(abi.encodePacked(
            vault,
            recipient,
            amount,
            nonce,
            block.chainid
        ));

        // Create the Ethereum signed message hash manually
        bytes32 ethSignedMessageHash = keccak256(abi.encodePacked(
            "\x19Ethereum Signed Message:\n32",
            baseHash
        ));

        // Recover the signer address from signature
        address recoveredSigner = ethSignedMessageHash.recover(signature);
        
        // Check if recovered signer is authorized
        return authorizedSigners[recoveredSigner];
    }

    /**
     * @dev Get the message hash for a given authorization (for off-chain signing)
     * @param vault The vault contract address
     * @param recipient The withdrawal recipient address
     * @param amount The withdrawal amount in wei
     * @param nonce A unique nonce for this authorization
     * @return bytes32 The message hash to be signed (without Ethereum Signed Message prefix)
     */
    function getMessageHash(
        address vault,
        address recipient,
        uint256 amount,
        uint256 nonce
    ) external view returns (bytes32) {
        return keccak256(abi.encodePacked(
            vault,
            recipient,
            amount,
            nonce,
            block.chainid
        ));
    }

    /**
     * @dev Test function to verify signature without consuming authorization (view only)
     * @param vault The vault contract address
     * @param recipient The withdrawal recipient address
     * @param amount The withdrawal amount in wei
     * @param nonce A unique nonce for this authorization
     * @param signature The ECDSA signature
     * @return bool True if signature is valid, false otherwise
     */
    function testVerifySignature(
        address vault,
        address recipient,
        uint256 amount,
        uint256 nonce,
        bytes calldata signature
    ) external view returns (bool) {
        return _verifySignature(vault, recipient, amount, nonce, signature);
    }
}
