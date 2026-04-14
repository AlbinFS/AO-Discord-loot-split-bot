require('dotenv').config();
const {
    Client, GatewayIntentBits, Partials, EmbedBuilder, REST, Routes,
    ActionRowBuilder, ButtonBuilder, ButtonStyle
} = require('discord.js');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

require('dotenv').config();
console.log('Bot Token:', process.env.BOT_TOKEN);


const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMessageReactions,
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

const commands = [
    {
        name: 'split',
        description: 'Starts a loot split process',
        options: [
            {
                name: 'players',
                type: 3, // STRING
                description: 'Mention the players',
                required: true,
            },
            {
                name: 'amount',
                type: 3, // STRING
                description: 'Total split amount (e.g., 23.75m)',
                required: true,
            },
        ],
    },
];

const rest = new REST({ version: '10' }).setToken(process.env.BOT_TOKEN);

(async () => {
    try {
        console.log('Started refreshing application (/) commands.');
        await rest.put(
            Routes.applicationGuildCommands('1333783376645324840', '1270783373329043498'),
            { body: commands }
        );
        console.log('Successfully reloaded application (/) commands.');
    } catch (error) {
        console.error(error);
    }
})();

let leaderboard = {};
let activeSplits = {};

client.once('ready', () => {
    console.log('Bot is online!');
    loadLeaderboard();
});

client.on('interactionCreate', async (interaction) => {
    if (!interaction.isCommand()) return;

    if (interaction.commandName === 'split') {
        const sessionId = uuidv4();
        const players = interaction.options.getString('players');
        const splitAmount = interaction.options.getString('amount');
        const playerMentions = players.match(/<@!?(\d+)>/g) || [];
        const shareAmount = parseFloat(splitAmount) / playerMentions.length;

        activeSplits[sessionId] = {
            splitAmount,
            shareAmount,
            playerMentions,
            confirmations: {},
            messageId: null,
            initiatorId: interaction.user.id,
        };

        for (const mention of playerMentions) {
            const playerId = mention.replace(/[<@!>]/g, '');
            activeSplits[sessionId].confirmations[playerId] = false;
        }

        const fields = await Promise.all(playerMentions.map(async mention => {
            const playerId = mention.replace(/[<@!>]/g, '');
            const user = await client.users.fetch(playerId).catch(() => null);
            return {
                name: user ? user.username : `Unknown (${playerId})`,
                value: `Share: ${shareAmount.toFixed(2)}m | Status: ❌`
            };
        }));

        const embed = new EmbedBuilder()
            .setTitle('💰 Loot Distribution in Progress 💰')
            .setColor(0xFFD700)
            .setDescription(`Total split amount: 💰 ${splitAmount} 💰\nEach player's share: 💰 ${shareAmount.toFixed(2)}m 💰\n📣 Started by ${interaction.user.username}`)
            .addFields(fields)
            .setFooter({ text: '📸 Submit loot screenshots to confirm participation!' });

        const reply = await interaction.reply({ embeds: [embed], fetchReply: true });
        activeSplits[sessionId].messageId = reply.id;

        await interaction.followUp(`Hello ${players}, you are part of this loot split. Please submit your screenshots to confirm!`);
    }
});

client.on('messageCreate', async (message) => {
    if ((message.attachments.size > 0 || message.content.match(/https:\/\/(gyazo\.com|other\.source)/i)) && !message.content.startsWith('/')) {
        const playerId = message.author.id;

        for (const sessionId in activeSplits) {
            const split = activeSplits[sessionId];

            if (split.playerMentions.includes(`<@${playerId}>`)) {
                split.confirmations[playerId] = true;

                try {
                    const embedMessage = await message.channel.messages.fetch(split.messageId).catch(err => {
                        console.error(`Failed to fetch message: ${err}`);
                        return null;
                    });

                    if (!embedMessage || !embedMessage.embeds || !embedMessage.embeds.length) {
                        console.error("Message not found or has no embeds.");
                        continue;
                    }

                    const embed = EmbedBuilder.from(embedMessage.embeds[0]);

                    embed.data.fields = await Promise.all(split.playerMentions.map(async mention => {
                        const id = mention.replace(/[<@!>]/g, '');
                        const user = await client.users.fetch(id).catch(() => null);
                        const status = split.confirmations[id] ? '✅' : '❌';
                        return {
                            name: user ? user.username : `Unknown (${id})`,
                            value: `Share: ${split.shareAmount.toFixed(2)}m | Status: ${status}`
                        };
                    }));

                    await embedMessage.edit({ embeds: [embed] });
                    await message.react('✅');

                    const allConfirmed = Object.values(split.confirmations).every(status => status);

                    if (allConfirmed) {
                        const row = new ActionRowBuilder()
                            .addComponents(
                                new ButtonBuilder()
                                    .setCustomId('close_split')
                                    .setLabel('Close Split')
                                    .setStyle(ButtonStyle.Primary),
                                new ButtonBuilder()
                                    .setCustomId('cancel_split')
                                    .setLabel('Cancel Split')
                                    .setStyle(ButtonStyle.Secondary),
                            );

                        await message.channel.send({
                            content: `<@${split.initiatorId}> All players have confirmed their shares. Do you want to close the split?`,
                            components: [row]
                        });
                    }
                } catch (error) {
                    console.error(`Failed to fetch or update message: ${error}`);
                }
            }
        }
    }
});

client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton()) return;

    const split = Object.values(activeSplits).find(s => s.initiatorId === interaction.user.id);

    if (!split) {
        return await interaction.reply({ content: 'No active split found.', ephemeral: true });
    }

    if (interaction.customId === 'close_split') {
        try {
            const embedMessage = await interaction.channel.messages.fetch(split.messageId).catch(err => {
                console.error(`Failed to fetch message: ${err}`);
                return null;
            });
            if (!embedMessage) {
                console.error("❌ Message not found. Skipping update.");
                return;
            }
            await embedMessage.edit({ content: '✅ This split is now closed.', embeds: [], components: [] });
            delete activeSplits[split.sessionId];
            await interaction.update({ content: 'The split has been closed.', components: [] });
        } catch (error) {
            console.error(`Failed to close split: ${error}`);
        }
    } else if (interaction.customId === 'cancel_split') {
        try {
            const embedMessage = await interaction.channel.messages.fetch(split.messageId).catch(err => {
                console.error(`Failed to fetch message: ${err}`);
                return null;
            });
            if (!embedMessage) {
                console.error("❌ Message not found. Skipping update.");
                return;
            }
            await embedMessage.delete();
            delete activeSplits[split.sessionId];
            await interaction.update({ content: 'The split has been cancelled.', components: [] });
        } catch (error) {
            console.error(`Failed to cancel split: ${error}`);
        }
    }
});

function loadLeaderboard() {
    if (fs.existsSync('leaderboard.json')) {
        leaderboard = JSON.parse(fs.readFileSync('leaderboard.json'));
    }
}

client.login(process.env.BOT_TOKEN);
