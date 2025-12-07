const axios = require('axios');
const config = require('../config.json'); // Maintenu pour le style, mais 'robloxApiUrl' n'est plus utilisé ici.

/**
 * Récupère la description d'un utilisateur Roblox par son ID.
 * @param {number} robloxId - L'ID numérique Roblox.
 * @returns {Promise<string|null>} La description du profil ou null.
 */
async function getRobloxProfileDescription(robloxId) {
    try {
        // Endpoint pour obtenir les informations de profil (y compris la description)
        const profileUrl = `https://users.roblox.com/v1/users/${robloxId}`;
        const response = await axios.get(profileUrl);

        if (response.data && response.data.description) {
            return response.data.description;
        }
        return null;

    } catch (error) {
        console.error(`Erreur lors de la récupération du profil Roblox ID ${robloxId}:`, error.message);
        return null;
    }
}

/**
 * Récupère l'ID numérique Roblox à partir d'un nom d'utilisateur (Méthode POST moderne).
 * @param {string} username - Le nom d'utilisateur Roblox.
 * @returns {Promise<number|null>} L'ID numérique ou null.
 */
async function getRobloxId(username) {
    try {
        // Nouvel endpoint de recherche par nom d'utilisateur (requête POST)
        const url = 'https://users.roblox.com/v1/usernames/users';
        
        // Les données sont envoyées dans le corps de la requête (Body)
        const response = await axios.post(url, {
            usernames: [username],
            excludeBannedUsers: true
        });
        
        // Vérification de la réponse : la structure de l'API moderne renvoie les résultats dans 'data'
        if (response.data && response.data.data && response.data.data.length > 0) {
            // Renvoie l'ID de l'utilisateur trouvé
            return response.data.data[0].id; 
        }
        return null; // Utilisateur non trouvé

    } catch (error) {
        // Capture les erreurs d'API (400, 404, etc.)
        console.error(`Nom d'utilisateur Roblox "${username}" non trouvé ou erreur API.`, error.message);
        return null;
    }
}

module.exports = { getRobloxId, getRobloxProfileDescription };