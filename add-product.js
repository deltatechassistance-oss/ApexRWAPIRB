const { SlashCommandBuilder } = require('discord.js');
const { addProduct } = require('../utils/productManager');
const config = require('../config.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('add-product')
        .setDescription('Ajoute un nouvel asset/script au catalogue de vente (Rôle Vendeur requis).')
        .addStringOption(option =>
            option.setName('category')
                .setDescription('La catégorie de l\'asset (Build, Pompier, etc.).')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('post_number')
                .setDescription('Le numéro unique du post (ex: 001, 015).')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('name')
                .setDescription('Le nom complet de l\'article (ex: Mégane RS Gendarmerie).')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('price')
                .setDescription('Le prix en Robux (doit être un nombre entier).')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('roblox_product_id')
                .setDescription('L\'ID du produit Roblox pour la déduction de Robux.')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('image_url')
                .setDescription('Le lien HTTPS direct vers l\'image du produit.')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('download_url')
                .setDescription('Le lien sécurisé de téléchargement de l\'asset.')
                .setRequired(true)),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });
        
        // 1. VÉRIFICATION DU RÔLE VENDEUR
        const vendorRoleId = config.vendorRoleId;
        if (!vendorRoleId || !interaction.member.roles.cache.has(vendorRoleId)) {
            return interaction.editReply('❌ **Accès Refusé.** Vous devez posséder le rôle <@&' + vendorRoleId + '> pour ajouter un produit.');
        }

        // 2. Récupération des données
        const category = interaction.options.getString('category').trim();
        const rawPostNumber = interaction.options.getString('post_number').trim();
        const postNumber = rawPostNumber.padStart(3, '0'); // Assure le format '001'
        const name = interaction.options.getString('name').trim();
        const price = interaction.options.getInteger('price');
        const robloxProductId = interaction.options.getString('roblox_product_id').trim();
        const imageUrl = interaction.options.getString('image_url').trim();
        const downloadUrl = interaction.options.getString('download_url').trim();
        const vendor = interaction.member.user.tag; // Utiliser le tag Discord du vendeur

        const productData = {
            name: name,
            price: price,
            roblox_product_id: robloxProductId,
            vendor: vendor,
            image_url: imageUrl,
            asset_download_url: downloadUrl
        };

        // 3. Ajout du produit
        try {
            addProduct(category, postNumber, productData);
            
            await interaction.editReply({
                content: `✅ Produit ajouté au catalogue !`,
                embeds: [{
                    color: 0x00ff00,
                    title: `${category} - Post #${postNumber}: ${name}`,
                    description: `Ajouté par ${vendor}. Prix: ${price} Robux.`,
                    thumbnail: { url: imageUrl }
                }]
            });
        } catch (error) {
            console.error(error);
            await interaction.editReply('❌ Une erreur est survenue lors de l\'enregistrement du produit. Vérifiez la console.');
        }
    },
};