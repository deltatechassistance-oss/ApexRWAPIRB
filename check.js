const { SlashCommandBuilder } = require('discord.js');
const { getRobloxProfileDescription } = require('../utils/robloxAPI');
const { linkUser, loadLinks } = require('../utils/dataManager');
const config = require('../config.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('check')
        .setDescription('Vérifie si le code de vérification est dans ta description Roblox.'),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });

        const discordId = interaction.user.id;
        // On charge 'links' ici pour pouvoir ensuite supprimer la clé temporaire
        const links = loadLinks();
        const tempKey = `temp_${discordId}`;
        const tempData = links[tempKey];

        if (!tempData) {
            return interaction.editReply('❌ Tu n\'as pas commencé de vérification. Utilise d\'abord `/verify [ton_nom_roblox]`.');
        }

        // On déstructure les données temporaires
        const { code, robloxId, robloxUsername } = tempData;

        // 1. Récupère la description du profil Roblox
        const description = await getRobloxProfileDescription(robloxId);

        if (!description) {
            return interaction.editReply(`❌ Impossible de lire la description du profil Roblox ID **${robloxId}**.`);
        }

        // 2. Vérifie la présence du code
        if (description.includes(code)) {
            // --- LOGIQUE D'ATTRIBUTION DE RÔLE ---
            try {
                if (!interaction.guild) {
                    return interaction.editReply('⚠️ Cette commande ne peut être utilisée que sur un serveur Discord.');
                }
                
                const roleId = config.verifiedRoleId;
                if (!roleId) {
                    // On peut continuer sans rôle si l'ID n'est pas configuré, mais on avertit
                    console.warn('config.verifiedRoleId est manquant. Le rôle ne peut pas être attribué.');
                } else {
                    const member = interaction.member;
                    const verifiedRole = interaction.guild.roles.cache.get(roleId);

                    if (verifiedRole) {
                        await member.roles.add(verifiedRole);
                        console.log(`Rôle ${verifiedRole.name} attribué à ${member.user.tag}`);
                    } else {
                        console.error(`Rôle ID ${roleId} non trouvé sur le serveur. Vérifiez l'ID.`);
                    }
                }
            } catch (error) {
                console.error("Erreur lors de l'attribution du rôle (permissions ou autre) :", error);
            }
            // -------------------------------------

            // 3. Finalisation SÉCURISÉE DE LA LIAISON : Écriture du lien permanent
            
            // a. Supprime d'abord la clé temporaire de la mémoire et sauvegarde cette suppression
            delete links[tempKey];
            require('../utils/dataManager').saveLinks(links); 

            // b. Ajoute la clé permanente. linkUser recharge le fichier, ajoute le lien, et sauvegarde.
            linkUser(discordId, robloxUsername); 

            await interaction.editReply(`
✅ **Félicitations !**
Ton compte Discord est maintenant lié à **${robloxUsername}**.
Le rôle ${config.verifiedRoleId ? `<@&${config.verifiedRoleId}>` : 'de vérification'} t'a été attribué !
            `);
            
        } else {
            // FAIL
            await interaction.editReply(`
❌ **Code non trouvé.**
Assure-toi que le code \`${code}\` est bien PRÉSENT dans la description de ton profil Roblox (ID: ${robloxId}).
Réessaye quand c'est fait.
            `);
        }
    },
};