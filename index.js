const { Client, GatewayIntentBits, Collection } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('./config.json');

// --- NOUVEAU : MODULES WEB ---
const express = require('express');
const app = express();
const port = process.env.PORT || 3000; 

// MIDDLEWARE : Permet à Express de lire le JSON envoyé par Roblox
app.use(express.json()); 

// --- IMPORTS DES UTILITAIRES ---
// Importe les fonctions nécessaires pour la route Express (Journalisation et Data)
const { logTransaction } = require('./commands/buy'); 
const { getRobloxUsername } = require('./utils/dataManager');
// NOUVEAU : Import du gestionnaire de transactions
const { claimTransaction } = require('./utils/transactionManager');


// --- 1. INITIALISATION DU BOT ---

// Crée une nouvelle instance de client
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages] }); 

// Crée une collection pour stocker les commandes
client.commands = new Collection();


// --- 2. ROUTE API POUR ROBLOX (Confirmation Finale) ---

app.post('/roblox/purchase-complete', async (req, res) => {
    // 1. Logique de Sécurité (Clé secrète)
    const secretKey = req.headers['x-roblox-secret'];
    if (!config.robloxSecret || secretKey !== config.robloxSecret) {
        return res.status(403).send('Forbidden: Clé secrète invalide ou manquante.');
    }
    
    // 2. Traitement des Données (envoyées par le script Lua après l'achat réussi)
    const { 
        userId,       // Roblox User ID
        discordId,    // Discord User ID
        assetName,    // Nom de l'asset
        assetUrl,     // Lien de téléchargement
        price,        // Prix payé (idéalement envoyé par Lua)
        vendor,       // Vendeur (idéalement envoyé par Lua)
        postNumber    // Numéro de poste (idéalement envoyé par Lua)
    } = req.body; 
    
    if (!discordId || !assetUrl || !userId) {
        console.warn('Achat Roblox non traité: Données critiques manquantes.');
        return res.status(400).send('Données manquantes dans le corps de la requête.');
    }

    try {
        // 3. ENVOI DU MESSAGE PRIVÉ (LIVRAISON DE L'ARTICLE)
        const user = await client.users.fetch(discordId);
        
        const embed = {
            color: 0x00ff00,
            title: `✅ Ton achat de ${assetName} a été traité !`,
            description: `Merci d'avoir acheté cet asset sur notre map Roblox. Retrouve ton lien de téléchargement ci-dessous.`,
            fields: [
                {
                    name: "Lien de téléchargement sécurisé",
                    value: `[Clique ici pour accéder à ton ${assetName}](${assetUrl})`
                },
                {
                    name: "Roblox ID",
                    value: String(userId),
                    inline: true
                }
            ],
            timestamp: new Date().toISOString()
        };
        
        await user.send({ embeds: [embed] });
        
        // 4. JOURNALISATION DE LA TRANSACTION
        const logData = {
            discordId: discordId,
            robloxUsername: getRobloxUsername(discordId) || 'N/A', 
            robloxUserId: userId,
            itemName: assetName,
            postNumber: postNumber || 'N/A',
            vendor: vendor || 'Inconnu',
            price: price || 0
        };
        
        await logTransaction(client, logData);
        
        console.log(`Asset ${assetName} envoyé et transaction logguée pour Discord ID ${discordId}`);
        res.status(200).send('Achat traité et loggué avec succès.');
        
    } catch (error) {
        console.error("Erreur critique lors de l'achat ou du logging:", error);
        res.status(500).send('Erreur interne du bot.');
    }
});


// --- 3. NOUVEAU : ROUTE API POUR VÉRIFIER LE CODE DE RÉFÉRENCE (Initiation Roblox) ---

app.post('/roblox/verify-code', async (req, res) => {
    const secretKey = req.headers['x-roblox-secret'];
    const { referenceCode, robloxUserId } = req.body;
    
    // 1. Sécurité
    if (!config.robloxSecret || secretKey !== config.robloxSecret) {
        return res.status(403).send('Forbidden: Clé secrète invalide ou manquante.');
    }
    
    // 2. Récupération et Suppression de la Transaction (claimTransaction supprime le code pour éviter la réutilisation)
    const transaction = claimTransaction(referenceCode ? referenceCode.toUpperCase() : null);

    if (!transaction) {
        // Code non trouvé ou expiré
        return res.status(404).json({ success: false, message: 'Code de référence non valide ou expiré.' });
    }

    // 3. Retourne les informations de l'achat à Roblox
    // Roblox doit utiliser ces données pour lancer PromptProductPurchase pour robloxUserId
    res.status(200).json({
        success: true,
        message: 'Transaction vérifiée. Lancement de l\'achat.',
        product: {
            robloxProductId: transaction.robloxProductId,
            price: transaction.price,
            discordId: transaction.discordId,
            itemName: transaction.itemName,
            vendor: transaction.vendor
        }
    });
});
// --- FIN DES ROUTES API ---

// --- 4. CHARGEMENT DES COMMANDES (Depuis le dossier /commands) ---

const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    
    if ('data' in command && 'execute' in command) {
        client.commands.set(command.data.name, command);
    } else {
        console.warn(`[ATTENTION] La commande ${filePath} manque d'une propriété "data" ou "execute" requise.`);
    }
}

// --- 5. GESTION DES ÉVÉNEMENTS DISCORD ---

client.once('ready', () => {
    console.log(`🤖 Bot Discord connecté en tant que ${client.user.tag}!`);
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isCommand() && !interaction.isAutocomplete()) return;

    const command = client.commands.get(interaction.commandName);

    if (!command) return;

    try {
        if (interaction.isAutocomplete()) {
            if (command.autocomplete) { 
                await command.autocomplete(interaction);
            }
        } else if (interaction.isCommand()) {
            await command.execute(interaction);
        }
    } catch (error) {
        console.error(error);
        if (interaction.isCommand()) {
             // Utilisation de interaction.editReply si deferReply a été appelé avant
             if (interaction.deferred || interaction.replied) {
                 await interaction.editReply({ content: 'Une erreur s\'est produite lors de l\'exécution de cette commande!', ephemeral: true });
             } else {
                 await interaction.reply({ content: 'Une erreur s\'est produite lors de l\'exécution de cette commande!', ephemeral: true });
             }
        }
    }
});

// --- 6. LANCEMENT DU SERVEUR ET CONNEXION ---

// Lancement du serveur Express (écoute les requêtes Roblox)
app.listen(port, () => {
    console.log(`🌐 Serveur Express écoutant sur le port ${port}.`);
    console.log(`- Confirmation de paiement : /roblox/purchase-complete`);
    console.log(`- Vérification de code : /roblox/verify-code`);
});


// Connexion au bot Discord
client.login(config.token);