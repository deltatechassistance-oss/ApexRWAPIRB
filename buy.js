const { SlashCommandBuilder, EmbedBuilder, ChannelType, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require('discord.js');
const config = require('../config.json');
const { getRobloxUsername } = require('../utils/dataManager');
const { getProduct, loadProducts } = require('../utils/productManager'); 
// NOUVEAU : Import du gestionnaire de transactions pour le code de référence
const { createPendingTransaction } = require('../utils/transactionManager');


// --- Fonctions utilitaires (logTransaction, notifyRobloxToPrompt, checkRobloxFunds) ---
// Note: notifyRobloxToPrompt et checkRobloxFunds ne sont plus utilisés dans EXECUTE, mais sont conservés pour la complétude du fichier.

async function logTransaction(client, data) {
    const channel = await client.channels.fetch(config.logChannelId);

    if (channel && channel.type === ChannelType.GuildText) {
        const embed = new EmbedBuilder()
            .setColor(0x0099ff)
            .setTitle(`💸 Transaction Réussie #${Date.now().toString().slice(-6)}`)
            .addFields(
                { name: 'Article Acheté', value: `${data.itemName} (Post ${data.postNumber})`, inline: false },
                { name: 'Prix (Robux)', value: String(data.price), inline: true },
                { name: 'Vendeur', value: data.vendor, inline: true },
                { name: 'Acheteur Discord', value: `<@${data.discordId}>`, inline: true },
                { name: 'Acheteur Roblox', value: `${data.robloxUsername} (ID: ${data.robloxUserId})`, inline: true }
            )
            .setTimestamp();
        
        channel.send({ embeds: [embed] });
    } else {
        console.error("Le canal de log des transactions n'est pas configuré ou introuvable.");
    }
}

async function notifyRobloxToPrompt(robloxUserId, robloxProductId, discordUserId) {
    // Cette fonction ne sera plus utilisée directement, mais via l'API /roblox/verify-code
    console.log(`[ROBLOX NOTIF] Demande d'achat pour ID: ${robloxUserId}, Produit: ${robloxProductId}`);
    return true; 
}

async function checkRobloxFunds(robloxUserId, price) {
    // Cette fonction n'est plus utilisée dans ce flux
    if (price > 500) { 
        return { success: false, reason: "Robux Insuffisant" };
    }
    return { success: true }; 
}


module.exports = {
    data: new SlashCommandBuilder()
        .setName('buy')
        .setDescription('Achète un asset/script depuis le catalogue.')
        .addStringOption(option =>
            option.setName('category')
                .setDescription('La catégorie de l\'asset (Build, Pompier, etc.).')
                .setRequired(true)
                .setAutocomplete(true))
        .addStringOption(option =>
            option.setName('post_number')
                .setDescription('Le numéro du post (ex: 001).')
                .setRequired(true)),

    async autocomplete(interaction) {
        const focusedValue = interaction.options.getFocused().toLowerCase();
        const categories = loadProducts();
        
        const categoryMap = {
            'Décoration': '🌳 Décoration',
            'Pompier': '🚒 Pompier',
            'Build': '🏗️ Build',
            'Script': '💾 Script',
        };

        const choices = Object.keys(categories).map(key => {
            return {
                name: categoryMap[key] || `📦 ${key}`, 
                value: key 
            };
        });

        const filtered = choices.filter(choice => choice.name.toLowerCase().startsWith(focusedValue));
        
        await interaction.respond(
            filtered.slice(0, 25)
        );
    },

    async execute(interaction) {
        const category = interaction.options.getString('category');
        const postNumberRaw = interaction.options.getString('post_number');
        const itemKey = postNumberRaw.padStart(3, '0');
        const discordId = interaction.user.id;
        
        const robloxUsername = getRobloxUsername(discordId);
        
        await interaction.deferReply({ ephemeral: true });

        if (!robloxUsername) {
            return interaction.editReply('❌ Tu dois lier ton compte Discord à ton compte Roblox via `/verify` avant d\'effectuer un achat.');
        }

        const item = getProduct(category, itemKey);

        if (!item) {
            return interaction.editReply(`❌ Article non trouvé dans la catégorie **${category}** avec le numéro de post **${postNumberRaw}**.`);
        }

        // 1. DÉFINITION DES BOUTONS
        const confirmButton = new ButtonBuilder()
            .setCustomId('buy_confirm')
            .setLabel('Confirmer l\'Achat')
            .setStyle(ButtonStyle.Success)
            .setEmoji('✅');

        const cancelButton = new ButtonBuilder()
            .setCustomId('buy_cancel')
            .setLabel('Annuler')
            .setStyle(ButtonStyle.Danger)
            .setEmoji('❌');
        
        const row = new ActionRowBuilder().addComponents(confirmButton, cancelButton);


        // 2. AFFICHAGE DE LA CONFIRMATION AVEC LES BOUTONS
        const confirmEmbed = new EmbedBuilder()
            .setColor(0xffa500)
            .setTitle(`Confirmation d'Achat : ${item.name}`)
            .setDescription(`Veuillez vérifier les détails. Cliquez sur **Confirmer l'Achat** pour initier la transaction sur Roblox.`)
            .setImage(item.image_url)
            .addFields(
                { name: 'Catégorie', value: category, inline: true },
                { name: 'Post #', value: itemKey, inline: true },
                { name: 'Prix', value: `${item.price} Robux`, inline: true },
                { name: 'Vendeur', value: item.vendor, inline: true },
                { name: 'Compte Lié', value: robloxUsername, inline: true }
            )
            .setFooter({ text: `Le paiement se fera dans notre jeu Roblox via un Code.` });

        const message = await interaction.editReply({ 
            embeds: [confirmEmbed], 
            components: [row]
        });


        // 3. GESTION DES INTERACTIONS (BOUTONS)
        const collector = interaction.channel.createMessageComponentCollector({
            filter: i => i.user.id === interaction.user.id && (i.customId === 'buy_confirm' || i.customId === 'buy_cancel'),
            time: 60000,
            max: 1
        });

        collector.on('collect', async i => {
            await i.deferUpdate(); 
            await interaction.editReply({ components: [] });

            if (i.customId === 'buy_confirm') {
                
                // --- NOUVELLE LOGIQUE : CRÉATION DU CODE DE RÉFÉRENCE ---
                
                // 1. Crée la transaction en attente et obtient le code
                const uniqueCode = createPendingTransaction(
                    discordId, 
                    item.roblox_product_id, 
                    item.price, 
                    item.name, 
                    item.vendor
                );

                // 2. Affiche les instructions à l'utilisateur
                const successEmbed = new EmbedBuilder()
                    .setColor(0x00ff00)
                    .setTitle(`✅ Transaction Initiée pour ${item.name}`)
                    .setDescription(`L'achat est prêt ! **Vous avez 1 heure pour le finaliser** dans notre jeu Roblox.`)
                    .addFields(
                        { 
                            name: "Code de Référence Unique", 
                            value: `\`${uniqueCode}\``, 
                            inline: false 
                        },
                        { 
                            name: "Instructions", 
                            value: "1. Connectez-vous à notre jeu Roblox sur n'importe quelle plateforme.\n2. Ouvrez le chat.\n3. Entrez la commande : `/buycode [Votre Code]` (ex: `/buycode AZERT-1234`)."
                        },
                        {
                            name: "Prix",
                            value: `${item.price} Robux`,
                            inline: true
                        }
                    )
                    .setFooter({ text: `Ce code expire dans 60 minutes. Vous serez alors invité à payer les Robux.` });

                await interaction.editReply({ 
                    embeds: [successEmbed],
                    content: ' '
                });

            } else if (i.customId === 'buy_cancel') {
                // Si l'utilisateur annule
                await interaction.editReply('❌ Achat annulé. Vous pouvez relancer la commande.');
            }
        });

        collector.on('end', async collected => {
            // Si le temps expire sans collection
            if (collected.size === 0) {
                await interaction.editReply({ components: [] }).catch(() => {});
                await interaction.followUp({ content: '⏳ Temps de confirmation écoulé. Achat annulé.', ephemeral: true });
            }
        });

    },
    logTransaction
};