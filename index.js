require('dotenv').config();
const { Client, GatewayIntentBits, REST, Routes, PermissionFlagsBits } = require('discord.js');
const express = require('express');

// --- WEB SERVER (Render 7/24 İçin) ---
const app = express();
app.get('/', (req, res) => res.send('Bot 7/24 Aktif! - Render Nöbette.'));
app.listen(3000, () => console.log('Web sunucusu 3000 portunda hazır.'));

// --- BOT AYARLARI ---
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMembers
    ]
});

// Bilgileri Render Environment Variables üzerinden çeker
const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;
const YETKILI_ROL_ID = process.env.YETKILI_ROL_ID; 
const HEDEF_KISI_ID = process.env.HEDEF_KISI_ID; 

// Komut Tanımları
const commands = [
    {
        name: 'firlat',
        description: 'Özel kişiyi sesten atar.',
        options: [{ name: 'kullanici', type: 6, description: 'Hedef kişi', required: true }]
    },
    {
        name: 'sustur',
        description: 'Özel kişiyi seste susturur veya açar.',
        options: [
            { name: 'kullanici', type: 6, description: 'Hedef kişi', required: true },
            { name: 'durum', type: 5, description: 'Susturulsun mu? (True/False)', required: true }
        ]
    },
    {
        name: 'ses-kilitle',
        description: 'Özel kişinin kanallara girişini yasaklar veya açar.',
        options: [{ name: 'durum', type: 5, description: 'Yasak aktif mi? (True/False)', required: true }]
    }
];

// --- BOT HAZIR OLDUĞUNDA ---
client.once('ready', async () => {
    console.log(`${client.user.tag} olarak giriş yapıldı!`);
    
    const rest = new REST({ version: '10' }).setToken(TOKEN);
    try {
        await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
        console.log('Slash komutları başarıyla yüklendi.');
    } catch (error) {
        console.error('Komut yükleme hatası:', error);
    }
});

// --- ETKİLEŞİMLER (Interaction) ---
client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    // Yetki Kontrolü
    if (!interaction.member.roles.cache.has(YETKILI_ROL_ID)) {
        return interaction.reply({ content: "Bu komutu kullanmaya yetkin yok!", ephemeral: true });
    }

    const hedefUye = interaction.options.getMember('kullanici') || interaction.guild.members.cache.get(HEDEF_KISI_ID);

    // Hedef Kişi Kontrolü
    if (hedefUye.id !== HEDEF_KISI_ID) {
        return interaction.reply({ content: "Sadece belirlenen özel kişiye işlem yapabilirsin!", ephemeral: true });
    }

    // 1. FIRLAT
    if (interaction.commandName === 'firlat') {
        if (!hedefUye.voice.channel) return interaction.reply({ content: "Hedef şu an seste değil.", ephemeral: true });
        try {
            await hedefUye.voice.disconnect();
            await interaction.reply({ content: `🚀 <@${HEDEF_KISI_ID}> başarıyla fırlatıldı!` });
        } catch (e) { await interaction.reply({ content: "Hata: Botun 'Üyeleri Taşı' yetkisi eksik!", ephemeral: true }); }
    }

    // 2. SUSTUR
    if (interaction.commandName === 'sustur') {
        const sustur = interaction.options.getBoolean('durum');
        if (!hedefUye.voice.channel) return interaction.reply({ content: "Kişi seste değilken işlem yapılamaz.", ephemeral: true });
        try {
            await hedefUye.voice.setMute(sustur);
            await interaction.reply({ content: `🤐 <@${HEDEF_KISI_ID}> ${sustur ? 'susturuldu.' : 'susturması açıldı.'}` });
        } catch (e) { await interaction.reply({ content: "Hata: Botun 'Üyeleri Sustur' yetkisi eksik!", ephemeral: true }); }
    }

    // 3. SES KİLİTLE
    if (interaction.commandName === 'ses-kilitle') {
        const kilitle = interaction.options.getBoolean('durum');
        await interaction.deferReply({ ephemeral: true });

        try {
            const sesKanallari = interaction.guild.channels.cache.filter(c => c.type === 2); // 2 = Voice Channel
            
            for (const [id, kanal] of sesKanallari) {
                if (kilitle) {
                    await kanal.permissionOverwrites.edit(HEDEF_KISI_ID, { Connect: false });
                } else {
                    await kanal.permissionOverwrites.delete(HEDEF_KISI_ID);
                }
            }

            if (kilitle && hedefUye.voice.channel) await hedefUye.voice.disconnect();

            await interaction.editReply({ 
                content: kilitle ? "🚫 Ses kanalları hedefe tamamen kilitlendi!" : "✅ Ses kanalları tekrar erişime açıldı." 
            });
        } catch (e) {
            console.error(e);
            await interaction.editReply({ content: "Hata: Botun 'Kanalları Yönet' yetkisi eksik veya hiyerarşi botun altında kalıyor!" });
        }
    }
});

client.login(TOKEN);