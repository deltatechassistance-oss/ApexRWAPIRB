const fs = require('fs');
const path = require('path');
// Le fichier où nous stockons les transactions en attente
const filePath = path.resolve(__dirname, '../pendingTransactions.json');

/**
 * Génère un code alphanumérique unique et mémorable.
 * Format : XXXX-YYYY (8 caractères + tiret)
 */
function generateUniqueCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 4; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    code += '-';
    for (let i = 0; i < 4; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

/**
 * Charge les transactions en attente depuis le fichier JSON.
 */
function loadPendingTransactions() {
    try {
        if (!fs.existsSync(filePath)) {
            fs.writeFileSync(filePath, '{}');
            return {};
        }
        const data = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error("Erreur lors du chargement de pendingTransactions.json:", error);
        return {};
    }
}

/**
 * Sauvegarde les transactions en attente dans le fichier JSON.
 */
function savePendingTransactions(data) {
    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    } catch (error) {
        console.error("Erreur lors de la sauvegarde de pendingTransactions.json:", error);
    }
}

/**
 * Crée et stocke une nouvelle transaction en attente.
 * @returns {string} Le code unique généré.
 */
function createPendingTransaction(discordId, robloxProductId, price, itemName, vendor) {
    const pendingTransactions = loadPendingTransactions();
    let code;
    
    // Assure l'unicité du code (rare mais possible)
    do {
        code = generateUniqueCode();
    } while (pendingTransactions[code]);

    pendingTransactions[code] = {
        discordId: discordId,
        robloxProductId: robloxProductId,
        price: price,
        itemName: itemName,
        vendor: vendor,
        timestamp: Date.now()
    };

    savePendingTransactions(pendingTransactions);
    return code;
}

/**
 * Récupère une transaction par son code et la supprime (pour éviter la réutilisation).
 */
function claimTransaction(code) {
    const pendingTransactions = loadPendingTransactions();
    const transaction = pendingTransactions[code];

    if (transaction) {
        delete pendingTransactions[code];
        savePendingTransactions(pendingTransactions);
        return transaction;
    }
    return null;
}

module.exports = {
    createPendingTransaction,
    claimTransaction
};