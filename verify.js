const { SlashCommandBuilder } = require('discord.js');
const { getRobloxId } = require('../utils/robloxAPI');
const { saveLinks, loadLinks, getRobloxUsername, getDiscordIdByRobloxUsername } = require('../utils/dataManager');
const crypto = require('crypto');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('verify')
        .setDescription('Commence la liaison de ton compte Roblox à ton compte Discord.')
        .addStringOption(option =>
            option.setName('roblox_username')
                .setDescription('Ton nom d\'utilisateur Roblox.')
                .setRequired(true)),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });

        const robloxUsername = interaction.options.getString('roblox_username');
        const discordId = interaction.user.id;
        
        // 1. VÉRIFICATION DU COMPTE ROBLOX (LA NOUVELLE PRIORITÉ !)
        // On vérifie si le Pseudo Roblox ciblé est déjà pris par quelqu'un.
        const existingDiscordId = getDiscordIdByRobloxUsername(robloxUsername);
        
        if (existingDiscordId) {
            // Si le compte Roblox est déjà lié...
            
            if (existingDiscordId === discordId) {
                // ... ET qu'il est lié à l'utilisateur qui exécute la commande.
                return interaction.editReply(`
                    ℹ️ **Compte déjà associé !** Tu es déjà lié(e) au compte Roblox **${robloxUsername}**.
                    Inutile de refaire la vérification.
                `);
            } else {
                // ... ET qu'il est lié à un autre utilisateur Discord.
                return interaction.editReply(`
                    ❌ **Ce compte Roblox est déjà utilisé !**
                    Le compte Roblox **${robloxUsername}** est déjà associé à l'utilisateur Discord : <@${existingDiscordId}>.
                    Si ce n'est pas toi, contacte un administrateur.
                `);
            }
        }

        // Si on arrive ici, le Pseudo Roblox est libre (ou c'est une nouvelle tentative pour la même personne, 
        // mais le lien a été supprimé). On continue le processus.

        // 2. VÉRIFICATION DE L'EXISTENCE DU PSEUDO ROBLOX (Via API)
        const robloxId = await getRobloxId(robloxUsername);
        if (!robloxId) {
            return interaction.editReply(`❌ Le nom d'utilisateur **${robloxUsername}** n'existe pas sur Roblox.`);
        }

        // 3. Génère et stocke le code de vérification (Le reste de la logique)
        const verificationCode = crypto.randomBytes(6).toString('hex').toUpperCase();

        const links = loadLinks();
        // Création de la clé temporaire pour la vérification en cours
        links[`temp_${discordId}`] = { 
            code: verificationCode, 
            robloxId: robloxId, 
            robloxUsername: robloxUsername 
        };
        saveLinks(links);

        const instructions = `
✅ **Vérification Initiée pour ${robloxUsername} !** Voici les étapes :

1.  Rends-toi sur ton profil Roblox : [Lien vers ton profil](${"https://www.roblox.com/users/" + robloxId + "/profile"})
2.  **Modifie la description de ton profil** et ajoute ce code : \`\`\`${verificationCode}\`\`\`
3.  Une fois le code ajouté, tape la commande : \`/check\`
        `;

        await interaction.editReply(instructions);
    },
};