const { Client, GatewayIntentBits, EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const mysql = require('mysql2/promise');

// MySQL Datenbank Konfiguration
// ⬇️ HIER ANPASSEN - Deine Datenbank-Zugangsdaten
const dbConfig = {
    host: 'process.env.DB_HOST',
    user: 'process.env.DB_USER',              // ← Für XAMPP: 'root'
    password: 'process.env.DB_PASSWORD',              // ← Für XAMPP: '' (leer)
    database: 'rocess.env.DB_NAME'
};

// Discord Bot Setup
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages
    ]
});

let db;

// Datenbank Verbindung herstellen
async function connectDatabase() {
    try {
        db = await mysql.createPool(dbConfig);
        console.log('✅ Datenbank verbunden');
        
        // Tabelle erstellen falls nicht vorhanden
        await db.query(`
            CREATE TABLE IF NOT EXISTS cheater_reports (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id VARCHAR(255) NOT NULL,
                user_tag VARCHAR(255) NOT NULL,
                violation VARCHAR(500) NOT NULL,
                cheat_found VARCHAR(500) NOT NULL,
                detection_method VARCHAR(100) NOT NULL,
                reported_by VARCHAR(255) NOT NULL,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_user_id (user_id),
                INDEX idx_timestamp (timestamp)
            )
        `);
    } catch (error) {
        console.error('❌ Datenbank Fehler:', error);
    }
}

// Slash Command registrieren
const exposeCommand = new SlashCommandBuilder()
    .setName('expose')
    .setDescription('Melde einen Cheater')
    .addStringOption(option =>
        option.setName('userid')
            .setDescription('Die User ID des Cheaters')
            .setRequired(true))
    .addStringOption(option =>
        option.setName('violation')
            .setDescription('Art der Verletzung (z.B. Cheating)')
            .setRequired(true))
    .addStringOption(option =>
        option.setName('cheat')
            .setDescription('Gefundener Cheat (z.B. Vionex, Cherax)')
            .setRequired(true))
    .addStringOption(option =>
        option.setName('method')
            .setDescription('Erkennungsmethode (z.B. System, Manual)')
            .setRequired(true));

// Command: Liste aller Reports
const listCommand = new SlashCommandBuilder()
    .setName('exposelist')
    .setDescription('Zeige die letzten 10 Cheater-Reports');

client.on('ready', async () => {
    console.log(`✅ Bot eingeloggt als ${client.user.tag}`);
    
    // Datenbank verbinden
    await connectDatabase();
    
    // Commands registrieren
    try {
        console.log('🔄 Registriere Commands...');
        
        // Für alle Server (empfohlen)
        await client.application.commands.create(exposeCommand);
        await client.application.commands.create(listCommand);
        
        console.log('✅ Commands erfolgreich registriert!');
    } catch (error) {
        console.error('❌ Fehler beim Registrieren der Commands:', error);
    }
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isCommand()) return;
    
    if (interaction.commandName === 'expose') {
        const userId = interaction.options.getString('userid');
        const violation = interaction.options.getString('violation');
        const cheat = interaction.options.getString('cheat');
        const method = interaction.options.getString('method');
        
        try {
            // In Datenbank speichern
            const [result] = await db.query(
                'INSERT INTO cheater_reports (user_id, user_tag, violation, cheat_found, detection_method, reported_by) VALUES (?, ?, ?, ?, ?, ?)',
                [userId, userId, violation, cheat, method, interaction.user.tag]
            );
            
            // Embed erstellen
            const embed = new EmbedBuilder()
                .setColor('#ff0000')
                .setTitle('🚨 New Cheater Exposed')
                .addFields(
                    { name: 'User:', value: `<@${userId}> \`${userId}\``, inline: false },
                    { name: 'Violation:', value: violation, inline: true },
                    { name: 'Found:', value: cheat, inline: true },
                    { name: 'Caught on:', value: method, inline: true }
                )
                .setFooter({ 
                    text: `©2025 Published by delayy • ${new Date().toLocaleString('de-DE', { 
                        day: '2-digit', 
                        month: '2-digit', 
                        year: 'numeric', 
                        hour: '2-digit', 
                        minute: '2-digit' 
                    }).replace(',', ' -')}`
                })
                .setThumbnail('https://imgur.com/a/rgY4qu0'); // Ersetze mit deinem Icon
            
            // In Channel posten
            const channel = interaction.channel;
            await channel.send({ embeds: [embed] });
            
            await interaction.reply({ 
                content: '✅ Cheater erfolgreich gemeldet!', 
                ephemeral: true 
            });
            
        } catch (error) {
            console.error('Fehler beim Speichern:', error);
            await interaction.reply({ 
                content: '❌ Fehler beim Speichern des Reports!', 
                ephemeral: true 
            });
        }
    }
    
    // Liste aller Reports anzeigen
    if (interaction.commandName === 'exposelist') {
        try {
            const [rows] = await db.query(
                'SELECT * FROM cheater_reports ORDER BY timestamp DESC LIMIT 10'
            );
            
            if (rows.length === 0) {
                return interaction.reply({ 
                    content: 'Keine Cheater-Reports gefunden.', 
                    ephemeral: true 
                });
            }
            
            const embed = new EmbedBuilder()
                .setColor('#ff0000')
                .setTitle('📋 Letzte 10 Cheater Reports')
                .setDescription(rows.map((row, index) => 
                    `**${index + 1}.** <@${row.user_id}> - ${row.violation} (${row.cheat_found})`
                ).join('\n'))
                .setFooter({ text: `Total Reports: ${rows.length}` });
            
            await interaction.reply({ embeds: [embed], ephemeral: true });
            
        } catch (error) {
            console.error('Fehler beim Abrufen:', error);
            await interaction.reply({ 
                content: '❌ Fehler beim Abrufen der Reports!', 
                ephemeral: true 
            });
        }
    }
});

// Bot starten
// ⬇️ HIER ANPASSEN - Dein Discord Bot Token
client.login('process.env.BOT_TOKEN');