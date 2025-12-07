const fs = require('fs');
const filePath = './links.json';

/**
 * Lit le fichier links.json
 * @returns {object} Les données lues.
 */
function loadLinks() {
    try {
        const data = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        // Crée le fichier s'il n'existe pas ou s'il y a une erreur de parsing
        if (error.code === 'ENOENT') {
            fs.writeFileSync(filePath, '{}');
            return {};
        }
        console.error("Erreur lors du chargement des liens:", error);
        return {};
    }
}

/**
 * Sauvegarde les données dans links.json
 * @param {object} data - L'objet de données à sauvegarder.
 */
function saveLinks(data) {
    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    } catch (error) {
        console.error("Erreur lors de la sauvegarde des liens:", error);
    }
}

/**
 * Lie un utilisateur Discord à un nom d'utilisateur Roblox.
 * Cette fonction lit l'état actuel, ajoute la nouvelle liaison, puis sauvegarde.
 * @param {string} discordId
 * @param {string} robloxUsername
 */
function linkUser(discordId, robloxUsername) {
    const links = loadLinks();
    links[discordId] = robloxUsername;
    saveLinks(links);
}

/**
 * Vérifie si l'utilisateur est lié.
 * @param {string} discordId
 * @returns {string|null} Le nom d'utilisateur Roblox ou null.
 */
function getRobloxUsername(discordId) {
    const links = loadLinks();
    return links[discordId] || null;
}

/**
 * Récupère l'ID Discord lié à un nom d'utilisateur Roblox.
 * @param {string} robloxUsername
 * @returns {string|null} L'ID Discord (s'il est lié) ou null.
 */
function getDiscordIdByRobloxUsername(robloxUsername) {
    const links = loadLinks();
    
    for (const discordId in links) {
        // Ignorer les clés temporaires
        if (discordId.startsWith('temp_')) continue;

        // On compare la valeur (robloxUsername stocké)
        if (links[discordId] && typeof links[discordId] === 'string' && links[discordId].toLowerCase() === robloxUsername.toLowerCase()) {
            return discordId;
        }
    }
    return null;
}


module.exports = { 
    loadLinks, 
    saveLinks, 
    linkUser, 
    getRobloxUsername,
    getDiscordIdByRobloxUsername
};