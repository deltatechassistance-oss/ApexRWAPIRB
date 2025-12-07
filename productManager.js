const fs = require('fs');
const path = require('path');
const filePath = path.resolve(__dirname, '../products.json');

/**
 * Lit le fichier products.json
 * @returns {object} Les données lues (le catalogue).
 */
function loadProducts() {
    try {
        if (!fs.existsSync(filePath)) {
            fs.writeFileSync(filePath, '{}');
            return {};
        }
        const data = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error("Erreur lors du chargement de products.json:", error);
        return {};
    }
}

/**
 * Sauvegarde les données dans products.json
 * @param {object} data - Le catalogue à sauvegarder.
 */
function saveProducts(data) {
    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    } catch (error) {
        console.error("Erreur lors de la sauvegarde de products.json:", error);
    }
}

/**
 * Ajoute ou met à jour un produit dans le catalogue.
 * @param {string} category
 * @param {string} postNumber (ex: '001')
 * @param {object} productData Les données du produit (name, price, etc.)
 * @returns {boolean} Vrai si l'opération a réussi.
 */
function addProduct(category, postNumber, productData) {
    const catalogue = loadProducts();
    
    if (!catalogue[category]) {
        catalogue[category] = {};
    }
    
    catalogue[category][postNumber] = productData;
    saveProducts(catalogue);
    return true;
}

// Fonction pour récupérer un produit (utile pour d'autres commandes)
function getProduct(category, postNumber) {
    const catalogue = loadProducts();
    return catalogue[category]?.[postNumber] || null;
}

module.exports = { 
    loadProducts, 
    saveProducts, 
    addProduct, 
    getProduct 
};