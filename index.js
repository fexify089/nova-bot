const {
  Client, GatewayIntentBits, SlashCommandBuilder,
  EmbedBuilder, PermissionFlagsBits, ActionRowBuilder,
  ButtonBuilder, ButtonStyle
} = require('discord.js');
const { REST } = require('@discordjs/rest');
const { Routes } = require('discord-api-types/v10');
const fs = require('fs');
const https = require('https');

// ╔══════════════════════════════════════════════════════════════╗
// ║                  ⚙️  NOVABOT CONFIG                          ║
// ╚══════════════════════════════════════════════════════════════╝
const TOKEN        = 'YOUR_TOKEN_HERE';       // 🔑 Bot token
const CLIENT_ID    = '1486573112056086608';       // 🔑 Application ID
const COIN_NAME    = 'NovaCoins';                 // 💰 Plural coin name
const COIN_SINGLE  = 'NovaCoin';                  // 💰 Singular coin name
const DAILY_AMOUNT = 100;                         // 💰 Daily reward
const DB_FILE      = './economy.json';            // 📁 Data file

// ── Groq AI Config ─────────────────────────────────────────────
const GROQ_API_KEY   = 'groq_api';  // 🔑 Get free at console.groq.com
const GROQ_MODEL     = 'llama-3.1-8b-instant';          // Free model (fast + smart)
const AI_NAME        = 'Nova';                    // What the AI calls itself
const AI_PERSONALITY = `You are Nova, the friendly and smart AI assistant for a Discord server called NovaBot. 
You are helpful, fun, and occasionally witty. Keep responses concise and Discord-friendly (under 1800 characters).
You know about the server's economy system called NovaCoins, the shop, daily rewards, coinflip, and leaderboard.
Never break character. Always be positive and welcoming.`;
const AI_COOLDOWN_MS  = 5000;                     // 5 second cooldown between AI requests per user
const AI_MAX_HISTORY  = 10;                       // How many messages to remember per user
// ──────────────────────────────────────────────────────────────

// ── Welcome System ─────────────────────────────────────────────
const WELCOME_ENABLED    = true;
const WELCOME_CHANNEL_ID = '1396020833125797949';
const WELCOME_ROLE_ID    = '';
const WELCOME_GIF        = 'https://your-welcome-image-or-gif-url-here.png'; // 🖼️ Your image/GIF URL
const WELCOME_COLOR      = 0x7C3AED;
const WELCOME_MESSAGES   = [
  `🌟 A new star has entered the galaxy!`,
  `🚀 Houston, we have a new member!`,
  `⚡ The Nova grows stronger!`,
  `🌌 Another soul joins the Nova universe!`,
  `💫 Welcome to the crew, the more the merrier!`,
];

// ── YouTube Notifier ───────────────────────────────────────────
const YT_ENABLED        = true;
const YT_CHANNEL_ID     = 'UC3rHbI_1uU6QXVLEOl8Lznw';
const YT_API_KEY        = 'AIzaSyDZFplU_qNr9yoN-u5Zi2qHjdfd2RfKS00';
const DISCORD_NOTIFY_CH = '1396126448963813539';
const NOTIFY_ROLE_ID    = '1395986637451952209';
const CHECK_INTERVAL_MS = 5 * 60 * 1000;
// ╚══════════════════════════════════════════════════════════════╝

// ╔══════════════════════════════════════════════════════════════╗
// ║                    🛒  SHOP ITEMS                            ║
// ╚══════════════════════════════════════════════════════════════╝
const SHOP_ITEMS = [
  { id: 'vip_role',    name: 'VIP Role',          description: 'Get the exclusive VIP role. Flex on everyone.',          price: 5000, type: 'role',     roleId: 'YOUR_VIP_ROLE_ID_HERE',   emoji: '👑', category: 'Roles'   },
  { id: 'color_red',   name: 'Red Name Color',     description: 'Stand out with a fiery red username color.',            price: 1500, type: 'role',     roleId: 'YOUR_RED_ROLE_ID_HERE',   emoji: '🔴', category: 'Colors'  },
  { id: 'color_blue',  name: 'Blue Name Color',    description: 'Cool blue username color role.',                        price: 1500, type: 'role',     roleId: 'YOUR_BLUE_ROLE_ID_HERE',  emoji: '🔵', category: 'Colors'  },
  { id: 'color_green', name: 'Green Name Color',   description: 'Fresh green username color role.',                      price: 1500, type: 'role',     roleId: 'YOUR_GREEN_ROLE_ID_HERE', emoji: '🟢', category: 'Colors'  },
  { id: 'daily_boost', name: 'Daily Boost',        description: 'Instantly adds 500 bonus NovaCoins to your wallet.',   price: 2000, type: 'coins',    bonus: 500,                        emoji: '⚡', category: 'Boosts'  },
  { id: 'mega_boost',  name: 'Mega Boost',         description: 'Instantly adds 2000 bonus NovaCoins to your wallet.',  price: 6000, type: 'coins',    bonus: 2000,                       emoji: '💎', category: 'Boosts'  },
  { id: 'lucky_chest', name: 'Lucky Chest',        description: 'Mystery chest — win between 100 and 3000 NovaCoins!', price: 800,  type: 'gamble',   minWin: 100, maxWin: 3000,         emoji: '🎁', category: 'Gamble'  },
  { id: 'shield',      name: 'CF Shield',          description: 'Blocks your next coinflip loss. One-time use.',        price: 1200, type: 'item',                                        emoji: '🛡️', category: 'Items'   },
  { id: 'rob_block',   name: 'Rob Block',          description: 'Prevents the next robbery attempt on you.',            price: 900,  type: 'item',                                        emoji: '🔒', category: 'Items'   },
  { id: 'nickname',    name: 'Custom Nickname',    description: 'Set your server nickname to anything you want.',       price: 3000, type: 'nickname',                                    emoji: '✏️', category: 'Perks'   },
];

// ╔══════════════════════════════════════════════════════════════╗
// ║                   📦  DATABASE                               ║
// ╚══════════════════════════════════════════════════════════════╝
function loadDB() {
  if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify({}));
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}
function saveDB(data) { fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2)); }
function getUser(userId) {
  const db = loadDB();
  if (!db[userId]) db[userId] = { balance: 0, lastDaily: null, inventory: [], cfShield: false, robBlock: false };
  if (!db[userId].inventory) db[userId].inventory = [];
  saveDB(db); return db[userId];
}
function saveUser(userId, data) { const db = loadDB(); db[userId] = data; saveDB(db); }
function getBalance(userId) { return getUser(userId).balance; }
function setBalance(userId, amt) { const u = getUser(userId); u.balance = Math.max(0, amt); saveUser(userId, u); }
function getLastDaily(userId) { return getUser(userId).lastDaily; }
function setLastDaily(userId) { const u = getUser(userId); u.lastDaily = Date.now(); saveUser(userId, u); }
function addToInventory(userId, itemId) { const u = getUser(userId); u.inventory.push(itemId); saveUser(userId, u); }
function hasItem(userId, itemId) { return getUser(userId).inventory.includes(itemId); }
function removeFromInventory(userId, itemId) {
  const u = getUser(userId);
  const idx = u.inventory.indexOf(itemId);
  if (idx > -1) u.inventory.splice(idx, 1);
  saveUser(userId, u);
}

// ╔══════════════════════════════════════════════════════════════╗
// ║                  🤖  GROQ AI SYSTEM                          ║
// ╚══════════════════════════════════════════════════════════════╝
// Stores conversation history per user { userId: [{role, content}] }
const conversationHistory = new Map();
// Cooldown tracker { userId: timestamp }
const aiCooldowns = new Map();

function getHistory(userId) {
  if (!conversationHistory.has(userId)) {
    conversationHistory.set(userId, []);
  }
  return conversationHistory.get(userId);
}

function addToHistory(userId, role, content) {
  const history = getHistory(userId);
  history.push({ role, content });
  // Keep only last N messages to avoid token limits
  if (history.length > AI_MAX_HISTORY) history.splice(0, history.length - AI_MAX_HISTORY);
}

function clearHistory(userId) {
  conversationHistory.set(userId, []);
}

async function askGroq(userId, userMessage) {
  addToHistory(userId, 'user', userMessage);
  const history = getHistory(userId);

  const messages = [
    { role: 'system', content: AI_PERSONALITY },
    ...history
  ];

  const body = JSON.stringify({
    model: GROQ_MODEL,
    messages,
    max_tokens: 500,
    temperature: 0.8,
  });

  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.groq.com',
      path: '/openai/v1/chat/completions',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Length': Buffer.byteLength(body),
      },
    };

    const req = https.request(options, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.error) return reject(new Error(parsed.error.message));
          const reply = parsed.choices?.[0]?.message?.content || 'I had trouble thinking of a response!';
          addToHistory(userId, 'assistant', reply);
          resolve(reply);
        } catch (e) { reject(e); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

// ╔══════════════════════════════════════════════════════════════╗
// ║                📺  YOUTUBE NOTIFIER                          ║
// ╚══════════════════════════════════════════════════════════════╝
let lastVideoId = null;
let lastLiveId  = null;

function ytFetch(url) {
  return new Promise((resolve, reject) => {
    https.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch { reject(new Error('Parse error')); } });
    }).on('error', reject);
  });
}

async function checkYouTube(client) {
  if (!YT_ENABLED || YT_API_KEY === 'AIzaSyDZFplU_qNr9yoN-u5Zi2qHjdfd2RfKS00') return;
  try {
    const channel = await client.channels.fetch(DISCORD_NOTIFY_CH).catch(() => null);
    if (!channel) return;
    const url = `https://www.googleapis.com/youtube/v3/search?key=${YT_API_KEY}&channelId=${YT_CHANNEL_ID}&part=snippet,id&order=date&maxResults=1&type=video`;
    const data = await ytFetch(url);
    if (!data.items?.length) return;
    const item = data.items[0], videoId = item.id.videoId, snippet = item.snippet;
    const isLive = snippet.liveBroadcastContent === 'live';
    const ping   = NOTIFY_ROLE_ID && !NOTIFY_ROLE_ID.startsWith('YOUR_') ? `<@&${NOTIFY_ROLE_ID}>` : '@everyone';
    const thumb  = snippet.thumbnails?.maxres?.url || snippet.thumbnails?.high?.url;

    if (!isLive && videoId !== lastVideoId) {
      lastVideoId = videoId;
      const embed = new EmbedBuilder().setColor(0xFF0000).setTitle(`🎬 New Video — ${snippet.title}`)
        .setDescription(`A brand new video just dropped!\n\n[▶️ Watch it here](https://youtube.com/watch?v=${videoId})`)
        .setImage(thumb).addFields({ name: '📺 Channel', value: snippet.channelTitle, inline: true }, { name: '📅 Posted', value: new Date(snippet.publishedAt).toDateString(), inline: true })
        .setFooter({ text: 'NovaBot • YouTube Notifier' }).setTimestamp();
      const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('▶ Watch Now').setStyle(ButtonStyle.Link).setURL(`https://youtube.com/watch?v=${videoId}`));
      await channel.send({ content: `${ping} 🎬 **New video just uploaded!**`, embeds: [embed], components: [row] });
    }
    if (isLive && videoId !== lastLiveId) {
      lastLiveId = videoId;
      const embed = new EmbedBuilder().setColor(0xFF4500).setTitle(`🔴 LIVE NOW — ${snippet.title}`)
        .setDescription(`The stream is live!\n\n[📡 Watch here](https://youtube.com/watch?v=${videoId})`)
        .setImage(thumb).addFields({ name: '📺 Channel', value: snippet.channelTitle, inline: true }, { name: '🔴 Status', value: 'LIVE RIGHT NOW', inline: true })
        .setFooter({ text: 'NovaBot • YouTube Notifier' }).setTimestamp();
      const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('📡 Watch Live').setStyle(ButtonStyle.Link).setURL(`https://youtube.com/watch?v=${videoId}`));
      await channel.send({ content: `${ping} 🔴 **WE ARE LIVE!**`, embeds: [embed], components: [row] });
    }
  } catch (err) { console.error('❌ YouTube error:', err.message); }
}

// ╔══════════════════════════════════════════════════════════════╗
// ║                  📋  SLASH COMMANDS                          ║
// ╚══════════════════════════════════════════════════════════════╝
const commands = [
  new SlashCommandBuilder().setName('announce').setDescription('📢 Send an announcement')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption(o => o.setName('message').setDescription('Announcement text').setRequired(true))
    .addChannelOption(o => o.setName('channel').setDescription('Target channel').setRequired(false)),

  new SlashCommandBuilder().setName('rules').setDescription('📜 Post server rules')
    .addChannelOption(o => o.setName('channel').setDescription('Target channel').setRequired(false)),

  new SlashCommandBuilder().setName('daily').setDescription(`💰 Claim your daily ${DAILY_AMOUNT} ${COIN_NAME}`),

  new SlashCommandBuilder().setName('balance').setDescription('💳 Check NovaCoin balance')
    .addUserOption(o => o.setName('user').setDescription('User to check').setRequired(false)),

  new SlashCommandBuilder().setName('give').setDescription(`🎁 Give ${COIN_NAME} to someone`)
    .addUserOption(o => o.setName('user').setDescription('Recipient').setRequired(true))
    .addIntegerOption(o => o.setName('amount').setDescription('Amount').setMinValue(1).setRequired(true)),

  new SlashCommandBuilder().setName('leaderboard').setDescription('🏆 View the richest Nova players'),

  new SlashCommandBuilder().setName('cf').setDescription('🪙 Coinflip — bet against NovaBot')
    .addStringOption(o => o.setName('choice').setDescription('Heads or tails').setRequired(true)
      .addChoices({ name: '🪙 Heads', value: 'heads' }, { name: '🌕 Tails', value: 'tails' }))
    .addIntegerOption(o => o.setName('bet').setDescription('Bet amount').setMinValue(1).setRequired(true)),

  new SlashCommandBuilder().setName('shop').setDescription('🛒 Browse the Nova shop'),

  new SlashCommandBuilder().setName('buy').setDescription('💳 Buy an item from the shop')
    .addStringOption(o => o.setName('item').setDescription('Item to buy').setRequired(true)
      .addChoices(...SHOP_ITEMS.map(i => ({ name: `${i.emoji} ${i.name} — ${i.price} coins`, value: i.id })))),

  new SlashCommandBuilder().setName('inventory').setDescription('🎒 View your inventory'),

  new SlashCommandBuilder().setName('use').setDescription('🔧 Use an item from your inventory')
    .addStringOption(o => o.setName('item').setDescription('Item to use').setRequired(true)
      .addChoices({ name: '🛡️ CF Shield', value: 'shield' }, { name: '🔒 Rob Block', value: 'rob_block' })),

  new SlashCommandBuilder().setName('rob').setDescription('🥷 Attempt to rob another user')
    .addUserOption(o => o.setName('user').setDescription('Who to rob').setRequired(true)),

  new SlashCommandBuilder().setName('setnickname').setDescription('✏️ Use your Custom Nickname purchase')
    .addStringOption(o => o.setName('name').setDescription('Your new nickname').setRequired(true)),

  new SlashCommandBuilder().setName('setwelcome').setDescription('🎉 Update the welcome image/message (Admin)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('image').setDescription('Direct URL to image or GIF').setRequired(false))
    .addStringOption(o => o.setName('message').setDescription('Custom welcome message').setRequired(false)),

  new SlashCommandBuilder().setName('testwelcome').setDescription('🧪 Preview the welcome message (Admin)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  // ── AI Commands ───────────────────────────────────────────────
  new SlashCommandBuilder().setName('ask').setDescription('🤖 Chat with Nova AI')
    .addStringOption(o => o.setName('message').setDescription('What do you want to ask Nova?').setRequired(true)),

  new SlashCommandBuilder().setName('resetai').setDescription('🔄 Reset your AI conversation history'),

  new SlashCommandBuilder().setName('aistatus').setDescription('📊 Check Nova AI status and your chat stats'),

].map(c => c.toJSON());

// ╔══════════════════════════════════════════════════════════════╗
// ║                 🚀  REGISTER COMMANDS                        ║
// ╚══════════════════════════════════════════════════════════════╝
const rest = new REST({ version: '10' }).setToken(TOKEN);
(async () => {
  try {
    console.log('🔄 Registering slash commands...');
    await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
    console.log('✅ Slash commands registered!');
  } catch (e) { console.error('❌ Command register failed:', e); }
})();

// ╔══════════════════════════════════════════════════════════════╗
// ║                     🤖  CLIENT                               ║
// ╚══════════════════════════════════════════════════════════════╝
const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildMembers]
});

let welcomeConfig = { image: WELCOME_GIF, message: null };

client.once('ready', () => {
  console.log(`✅ NovaBot online as ${client.user.tag}`);
  console.log(`🪙 Currency: ${COIN_NAME} | Daily: ${DAILY_AMOUNT}`);
  console.log(`🤖 AI: Groq (${GROQ_MODEL}) — ${GROQ_API_KEY !== 'YOUR_GROQ_API_KEY_HERE' ? 'ACTIVE ✅' : 'NOT CONFIGURED ❌'}`);
  client.user.setActivity('Nova AI is ready 🤖', { type: 3 });
  if (YT_ENABLED) { checkYouTube(client); setInterval(() => checkYouTube(client), CHECK_INTERVAL_MS); }
});

// ╔══════════════════════════════════════════════════════════════╗
// ║               🎉  WELCOME NEW MEMBERS                        ║
// ╚══════════════════════════════════════════════════════════════╝
client.on('guildMemberAdd', async member => {
  if (!WELCOME_ENABLED || WELCOME_CHANNEL_ID === 'YOUR_WELCOME_CHANNEL_ID_HERE') return;
  try {
    const channel = await client.channels.fetch(WELCOME_CHANNEL_ID).catch(() => null);
    if (!channel) return;
    const { guild, user } = member;
    const randomMsg   = WELCOME_MESSAGES[Math.floor(Math.random() * WELCOME_MESSAGES.length)];
    const welcomeText = welcomeConfig.message || randomMsg;
    const embed = new EmbedBuilder().setColor(WELCOME_COLOR)
      .setTitle(`✨ Welcome to ${guild.name}!`)
      .setDescription(`Hey ${user}, we're so glad you're here!\n\n${welcomeText}\n\n📋 Read the rules and get settled in.\n💰 Use \`/daily\` to grab your first **${DAILY_AMOUNT} ${COIN_NAME}**!\n🤖 Try \`/ask\` to chat with **Nova AI**!`)
      .setThumbnail(user.displayAvatarURL({ dynamic: true, size: 256 }))
      .setImage(welcomeConfig.image)
      .addFields(
        { name: '👤 Member', value: user.tag, inline: true },
        { name: '🔢 Member #', value: `#${guild.memberCount}`, inline: true },
        { name: '📅 Joined', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
      )
      .setFooter({ text: 'NovaBot • Welcome System', iconURL: client.user.displayAvatarURL() }).setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setLabel('📜 Read Rules').setStyle(ButtonStyle.Secondary).setCustomId('rules_btn'),
      new ButtonBuilder().setLabel('💰 Claim Daily').setStyle(ButtonStyle.Success).setCustomId('daily_btn'),
      new ButtonBuilder().setLabel('🤖 Chat with AI').setStyle(ButtonStyle.Primary).setCustomId('ai_btn')
    );
    await channel.send({ content: `🎉 Everyone welcome ${user} to the server!`, embeds: [embed], components: [row] });

    if (WELCOME_ROLE_ID && !WELCOME_ROLE_ID.startsWith('YOUR_')) {
      try { await member.roles.add(WELCOME_ROLE_ID); } catch {}
    }
    const u = getUser(user.id);
    if (u.balance === 0 && !u.lastDaily) setBalance(user.id, 50);
    console.log(`👋 Welcomed ${user.tag} — member #${guild.memberCount}`);
  } catch (err) { console.error('❌ Welcome error:', err.message); }
});

// ╔══════════════════════════════════════════════════════════════╗
// ║               ⚡  INTERACTION HANDLER                        ║
// ╚══════════════════════════════════════════════════════════════╝
client.on('interactionCreate', async interaction => {

  // ── Button handler ─────────────────────────────────────────────
  if (interaction.isButton()) {
    if (interaction.customId === 'rules_btn')
      return interaction.reply({ content: '📜 Check the rules channel!', ephemeral: true });
    if (interaction.customId === 'daily_btn')
      return interaction.reply({ content: '💰 Use `/daily` to claim your NovaCoins!', ephemeral: true });
    if (interaction.customId === 'ai_btn')
      return interaction.reply({ content: '🤖 Use `/ask <message>` to chat with Nova AI!', ephemeral: true });
  }

  if (!interaction.isChatInputCommand()) return;
  const { commandName, user, guild } = interaction;

  // ── /announce ──────────────────────────────────────────────────
  if (commandName === 'announce') {
    const msg = interaction.options.getString('message');
    const ch  = interaction.options.getChannel('channel') || interaction.channel;
    const embed = new EmbedBuilder().setColor(0xFF4500).setTitle('📢 Announcement').setDescription(msg)
      .setFooter({ text: `Announced by ${user.tag} • NovaBot`, iconURL: user.displayAvatarURL() }).setTimestamp();
    try { await ch.send({ embeds: [embed] }); await interaction.reply({ content: `✅ Announced in ${ch}!`, ephemeral: true }); }
    catch { await interaction.reply({ content: '❌ Missing permissions in that channel.', ephemeral: true }); }
  }

  // ── /rules ─────────────────────────────────────────────────────
  else if (commandName === 'rules') {
    const ch = interaction.options.getChannel('channel') || interaction.channel;
    const embed = new EmbedBuilder().setColor(0x5865F2).setTitle(`📜 ${guild.name} — Server Rules`)
      .setDescription(['**Rule 1** — Be respectful to all members.','**Rule 2** — No spam, flooding, or excessive caps.','**Rule 3** — No NSFW content outside designated channels.','**Rule 4** — No harassment, hate speech, or discrimination.','**Rule 5** — No advertising without permission.','**Rule 6** — Follow Discord\'s [Terms of Service](https://discord.com/terms).','**Rule 7** — Listen to staff at all times.','','*Breaking rules may result in a mute, kick, or ban.*'].join('\n'))
      .setThumbnail(guild.iconURL()).setFooter({ text: `${guild.name} Staff Team • NovaBot` }).setTimestamp();
    try { await ch.send({ embeds: [embed] }); await interaction.reply({ content: `✅ Rules posted in ${ch}!`, ephemeral: true }); }
    catch { await interaction.reply({ content: '❌ Missing permissions.', ephemeral: true }); }
  }

  // ── /daily ─────────────────────────────────────────────────────
  else if (commandName === 'daily') {
    const last = getLastDaily(user.id), cooldown = 24 * 60 * 60 * 1000;
    if (last && Date.now() - last < cooldown) {
      const rem = cooldown - (Date.now() - last), h = Math.floor(rem / 3600000), m = Math.floor((rem % 3600000) / 60000);
      return interaction.reply({ embeds: [new EmbedBuilder().setColor(0xFF0000).setTitle('⏳ Already Claimed!').setDescription(`Come back in **${h}h ${m}m**.`)], ephemeral: true });
    }
    const newBal = getBalance(user.id) + DAILY_AMOUNT;
    setBalance(user.id, newBal); setLastDaily(user.id);
    await interaction.reply({ embeds: [new EmbedBuilder().setColor(0x00FF7F).setTitle('💰 Daily NovaCoin Claimed!')
      .setDescription(`You received **${DAILY_AMOUNT} ${COIN_NAME}**! 🎉`)
      .addFields({ name: '💳 New Balance', value: `${newBal} ${COIN_NAME}`, inline: true })
      .setThumbnail(user.displayAvatarURL())
      .setFooter({ text: `${user.tag} • NovaBot`, iconURL: user.displayAvatarURL() }).setTimestamp()] });
  }

  // ── /balance ───────────────────────────────────────────────────
  else if (commandName === 'balance') {
    const target = interaction.options.getUser('user') || user;
    const u = getUser(target.id);
    await interaction.reply({ embeds: [new EmbedBuilder().setColor(0x5865F2).setTitle('💳 Nova Wallet')
      .setThumbnail(target.displayAvatarURL())
      .setDescription(`**${target.username}**'s wallet`)
      .addFields({ name: '💰 Balance', value: `${u.balance} ${COIN_NAME}`, inline: true }, { name: '🎒 Items', value: `${u.inventory.length} item(s)`, inline: true }, { name: '🛡️ CF Shield', value: u.cfShield ? '✅ Active' : '❌ Inactive', inline: true })
      .setFooter({ text: 'NovaBot • Economy' }).setTimestamp()] });
  }

  // ── /give ──────────────────────────────────────────────────────
  else if (commandName === 'give') {
    const target = interaction.options.getUser('user'), amount = interaction.options.getInteger('amount');
    if (target.id === user.id) return interaction.reply({ content: '❌ Cannot give to yourself!', ephemeral: true });
    if (target.bot) return interaction.reply({ content: '❌ Cannot give to a bot!', ephemeral: true });
    const bal = getBalance(user.id);
    if (bal < amount) return interaction.reply({ content: `❌ Not enough ${COIN_NAME}! You have **${bal}**.`, ephemeral: true });
    setBalance(user.id, bal - amount); setBalance(target.id, getBalance(target.id) + amount);
    await interaction.reply({ embeds: [new EmbedBuilder().setColor(0x00BFFF).setTitle('🎁 NovaCoins Sent!')
      .setDescription(`**${user.username}** sent **${amount} ${COIN_NAME}** to **${target.username}**!`)
      .addFields({ name: user.username, value: `${getBalance(user.id)} ${COIN_NAME}`, inline: true }, { name: target.username, value: `${getBalance(target.id)} ${COIN_NAME}`, inline: true }).setTimestamp()] });
  }

  // ── /leaderboard ───────────────────────────────────────────────
  else if (commandName === 'leaderboard') {
    await interaction.deferReply();
    const db = loadDB();
    const sorted = Object.entries(db).sort(([, a], [, b]) => b.balance - a.balance).slice(0, 10);
    if (!sorted.length) return interaction.editReply('❌ No data yet. Use `/daily` to start!');
    const medals = ['🥇', '🥈', '🥉'];
    const lines = await Promise.all(sorted.map(async ([id, data], i) => {
      let name = 'Unknown'; try { const m = await guild.members.fetch(id); name = m.displayName; } catch {}
      return `${medals[i] || `**${i + 1}.**`} **${name}** — ${data.balance} ${COIN_NAME}`;
    }));
    await interaction.editReply({ embeds: [new EmbedBuilder().setColor(0xFFD700).setTitle(`🏆 ${guild.name} — NovaCoin Rich List`).setDescription(lines.join('\n')).setThumbnail(guild.iconURL()).setFooter({ text: 'NovaBot • Leaderboard' }).setTimestamp()] });
  }

  // ── /cf ────────────────────────────────────────────────────────
  else if (commandName === 'cf') {
    const choice = interaction.options.getString('choice'), bet = interaction.options.getInteger('bet');
    const u = getUser(user.id);
    if (u.balance < bet) return interaction.reply({ content: `❌ Not enough ${COIN_NAME}! You have **${u.balance}**.`, ephemeral: true });
    const result = Math.random() < 0.5 ? 'heads' : 'tails', won = choice === result;
    if (!won && u.cfShield) { u.cfShield = false; saveUser(user.id, u); return interaction.reply({ embeds: [new EmbedBuilder().setColor(0xFFA500).setTitle('🛡️ CF Shield Activated!').setDescription(`Landed on **${result}** but your CF Shield blocked the loss! Shield consumed.`).setTimestamp()] }); }
    const newBal = won ? u.balance + bet : u.balance - bet; setBalance(user.id, newBal);
    await interaction.reply({ embeds: [new EmbedBuilder().setTitle(won ? '🎉 You Won!' : '😢 You Lost!').setColor(won ? 0x00FF7F : 0xFF4500)
      .setDescription([`You picked **${choice}** — landed on **${result}**`, '', won ? `✅ Won **${bet} ${COIN_NAME}**!` : `❌ Lost **${bet} ${COIN_NAME}**!`].join('\n'))
      .addFields({ name: '💳 Balance', value: `${newBal} ${COIN_NAME}`, inline: true })
      .setFooter({ text: `${user.tag} • NovaBot`, iconURL: user.displayAvatarURL() }).setTimestamp()] });
  }

  // ── /shop ──────────────────────────────────────────────────────
  else if (commandName === 'shop') {
    const bal = getBalance(user.id), categories = [...new Set(SHOP_ITEMS.map(i => i.category))];
    const embed = new EmbedBuilder().setColor(0x7C3AED).setTitle('🛒 Nova Shop').setDescription(`Your balance: **${bal} ${COIN_NAME}**\nUse \`/buy\` to purchase!\n\u200b`).setFooter({ text: 'NovaBot • Shop', iconURL: client.user.displayAvatarURL() }).setTimestamp();
    for (const cat of categories) {
      const items = SHOP_ITEMS.filter(i => i.category === cat);
      embed.addFields({ name: `── ${cat} ──`, value: items.map(i => `${bal >= i.price ? '✅' : '❌'} ${i.emoji} **${i.name}** — \`${i.price} ${COIN_NAME}\`\n┗ *${i.description}*`).join('\n\n') });
    }
    await interaction.reply({ embeds: [embed] });
  }

  // ── /buy ───────────────────────────────────────────────────────
  else if (commandName === 'buy') {
    const itemId = interaction.options.getString('item'), item = SHOP_ITEMS.find(i => i.id === itemId);
    if (!item) return interaction.reply({ content: '❌ Item not found.', ephemeral: true });
    const bal = getBalance(user.id);
    if (bal < item.price) return interaction.reply({ content: `❌ Need **${item.price} ${COIN_NAME}**, you have **${bal}**.`, ephemeral: true });
    setBalance(user.id, bal - item.price);
    let resultMsg = '';
    if (item.type === 'role') {
      try { const member = await guild.members.fetch(user.id); const ok = item.roleId && !item.roleId.startsWith('YOUR_'); if (ok) { await member.roles.add(item.roleId); resultMsg = `The **${item.name}** role has been added!`; } else resultMsg = `Role purchased! Ask admin to configure the role ID.`; }
      catch { resultMsg = `Role purchased! (NovaBot needs Manage Roles permission.)`; }
    } else if (item.type === 'coins') {
      const newBal = getBalance(user.id) + item.bonus; setBalance(user.id, newBal); resultMsg = `**+${item.bonus} ${COIN_NAME}** added! New balance: **${newBal}**`;
    } else if (item.type === 'gamble') {
      const won = Math.floor(Math.random() * (item.maxWin - item.minWin + 1)) + item.minWin; const newBal = getBalance(user.id) + won; setBalance(user.id, newBal); resultMsg = `🎲 You opened the chest and found **${won} ${COIN_NAME}**! New balance: **${newBal}**`;
    } else if (item.type === 'item') {
      addToInventory(user.id, item.id);
      if (item.id === 'shield') { const u = getUser(user.id); u.cfShield = true; saveUser(user.id, u); resultMsg = `**CF Shield** active! Next coinflip loss blocked.`; }
      else if (item.id === 'rob_block') { const u = getUser(user.id); u.robBlock = true; saveUser(user.id, u); resultMsg = `**Rob Block** active! Next robbery blocked.`; }
    } else if (item.type === 'nickname') { addToInventory(user.id, 'nickname'); resultMsg = `Use \`/setnickname\` to set your nickname!`; }
    await interaction.reply({ embeds: [new EmbedBuilder().setColor(0x00FF7F).setTitle(`${item.emoji} Purchase Successful!`)
      .setDescription(`You bought **${item.name}** for **${item.price} ${COIN_NAME}**!\n\n${resultMsg}`)
      .addFields({ name: '💰 Remaining Balance', value: `${getBalance(user.id)} ${COIN_NAME}`, inline: true })
      .setFooter({ text: `${user.tag} • NovaBot`, iconURL: user.displayAvatarURL() }).setTimestamp()] });
  }

  // ── /inventory ─────────────────────────────────────────────────
  else if (commandName === 'inventory') {
    const u = getUser(user.id);
    const embed = new EmbedBuilder().setColor(0x7C3AED).setTitle(`🎒 ${user.username}'s Nova Inventory`).setThumbnail(user.displayAvatarURL()).setFooter({ text: 'Use /use <item> to activate' }).setTimestamp();
    if (!u.inventory.length) embed.setDescription('No items yet. Visit `/shop`!');
    else {
      const counts = {}; u.inventory.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
      embed.setDescription(Object.entries(counts).map(([id, qty]) => { const item = SHOP_ITEMS.find(i => i.id === id); return item ? `${item.emoji} **${item.name}** ×${qty}` : `📦 Unknown ×${qty}`; }).join('\n'));
    }
    if (u.cfShield) embed.addFields({ name: '🛡️ CF Shield', value: 'ACTIVE', inline: true });
    if (u.robBlock)  embed.addFields({ name: '🔒 Rob Block', value: 'ACTIVE', inline: true });
    await interaction.reply({ embeds: [embed] });
  }

  // ── /use ───────────────────────────────────────────────────────
  else if (commandName === 'use') {
    const itemId = interaction.options.getString('item'), u = getUser(user.id);
    if (itemId === 'shield') {
      if (u.cfShield) return interaction.reply({ content: '🛡️ Already active!', ephemeral: true });
      if (!hasItem(user.id, 'shield')) return interaction.reply({ content: '❌ No CF Shield. Buy from `/shop`!', ephemeral: true });
      u.cfShield = true; saveUser(user.id, u);
      await interaction.reply({ embeds: [new EmbedBuilder().setColor(0xFFA500).setTitle('🛡️ CF Shield Activated!').setDescription('Your next losing coinflip is blocked.').setTimestamp()] });
    } else if (itemId === 'rob_block') {
      if (u.robBlock) return interaction.reply({ content: '🔒 Already active!', ephemeral: true });
      if (!hasItem(user.id, 'rob_block')) return interaction.reply({ content: '❌ No Rob Block. Buy from `/shop`!', ephemeral: true });
      u.robBlock = true; saveUser(user.id, u);
      await interaction.reply({ embeds: [new EmbedBuilder().setColor(0xFFA500).setTitle('🔒 Rob Block Activated!').setDescription('Next robbery on you will automatically fail.').setTimestamp()] });
    }
  }

  // ── /rob ───────────────────────────────────────────────────────
  else if (commandName === 'rob') {
    const target = interaction.options.getUser('user');
    if (target.id === user.id) return interaction.reply({ content: '❌ Can\'t rob yourself!', ephemeral: true });
    if (target.bot) return interaction.reply({ content: '❌ Can\'t rob a bot!', ephemeral: true });
    const robberBal = getBalance(user.id), victimU = getUser(target.id);
    if (victimU.balance < 50) return interaction.reply({ embeds: [new EmbedBuilder().setColor(0xFF0000).setTitle('🥷 Rob Failed!').setDescription(`**${target.username}** is too broke (${victimU.balance} ${COIN_NAME}).`).setTimestamp()] });
    if (victimU.robBlock) {
      victimU.robBlock = false; saveUser(target.id, victimU);
      const fine = Math.floor(robberBal * 0.10); setBalance(user.id, robberBal - fine);
      return interaction.reply({ embeds: [new EmbedBuilder().setColor(0xFF0000).setTitle('🔒 Rob Blocked!').setDescription(`**${target.username}** had a Rob Block! You were caught and fined **${fine} ${COIN_NAME}**.`).setTimestamp()] });
    }
    if (Math.random() < 0.40) {
      const stolen = Math.floor(victimU.balance * (Math.random() * 0.3 + 0.1));
      setBalance(user.id, robberBal + stolen); setBalance(target.id, victimU.balance - stolen);
      await interaction.reply({ embeds: [new EmbedBuilder().setColor(0x00FF7F).setTitle('🥷 Rob Successful!').setDescription(`You stole **${stolen} ${COIN_NAME}** from **${target.username}**!`).addFields({ name: 'Your Balance', value: `${getBalance(user.id)} ${COIN_NAME}`, inline: true }, { name: `${target.username}`, value: `${getBalance(target.id)} ${COIN_NAME}`, inline: true }).setTimestamp()] });
    } else {
      const fine = Math.floor(robberBal * 0.15); setBalance(user.id, robberBal - fine);
      await interaction.reply({ embeds: [new EmbedBuilder().setColor(0xFF0000).setTitle('🚔 Caught!').setDescription(`You tried to rob **${target.username}** but got caught! Fined **${fine} ${COIN_NAME}**.`).addFields({ name: 'Your Balance', value: `${getBalance(user.id)} ${COIN_NAME}`, inline: true }).setTimestamp()] });
    }
  }

  // ── /setnickname ───────────────────────────────────────────────
  else if (commandName === 'setnickname') {
    const newNick = interaction.options.getString('name');
    if (!hasItem(user.id, 'nickname')) return interaction.reply({ content: '❌ Buy a Custom Nickname from `/shop` first.', ephemeral: true });
    try {
      const member = await guild.members.fetch(user.id);
      await member.setNickname(newNick); removeFromInventory(user.id, 'nickname');
      await interaction.reply({ embeds: [new EmbedBuilder().setColor(0x00FF7F).setTitle('✏️ Nickname Set!').setDescription(`Your nickname is now **${newNick}**!`).setTimestamp()] });
    } catch { await interaction.reply({ content: '❌ NovaBot needs Manage Nicknames permission.', ephemeral: true }); }
  }

  // ── /setwelcome ────────────────────────────────────────────────
  else if (commandName === 'setwelcome') {
    const image = interaction.options.getString('image'), msg = interaction.options.getString('message');
    if (image) welcomeConfig.image = image;
    if (msg) welcomeConfig.message = msg;
    const embed = new EmbedBuilder().setColor(0x00FF7F).setTitle('🎉 Welcome Config Updated!')
      .addFields({ name: '🖼️ Image/GIF', value: welcomeConfig.image || 'Default', inline: false }, { name: '💬 Message', value: welcomeConfig.message || 'Random (default)', inline: false })
      .setFooter({ text: 'NovaBot • Welcome System' }).setTimestamp();
    if (welcomeConfig.image) embed.setImage(welcomeConfig.image);
    await interaction.reply({ embeds: [embed], ephemeral: true });
  }

  // ── /testwelcome ───────────────────────────────────────────────
  else if (commandName === 'testwelcome') {
    const welcomeText = welcomeConfig.message || WELCOME_MESSAGES[Math.floor(Math.random() * WELCOME_MESSAGES.length)];
    const embed = new EmbedBuilder().setColor(WELCOME_COLOR).setTitle(`✨ Welcome to ${guild.name}!`)
      .setDescription(`Hey ${user}, we're so glad you're here!\n\n${welcomeText}\n\n📋 Read the rules.\n💰 Use \`/daily\` for **${DAILY_AMOUNT} ${COIN_NAME}**!\n🤖 Try \`/ask\` to chat with Nova AI!`)
      .setThumbnail(user.displayAvatarURL({ dynamic: true, size: 256 })).setImage(welcomeConfig.image)
      .addFields({ name: '👤 Member', value: user.tag, inline: true }, { name: '🔢 Member #', value: `#${guild.memberCount}`, inline: true }, { name: '📅 Joined', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true })
      .setFooter({ text: 'NovaBot • Welcome Preview', iconURL: client.user.displayAvatarURL() }).setTimestamp();
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setLabel('📜 Read Rules').setStyle(ButtonStyle.Secondary).setCustomId('rules_btn'),
      new ButtonBuilder().setLabel('💰 Claim Daily').setStyle(ButtonStyle.Success).setCustomId('daily_btn'),
      new ButtonBuilder().setLabel('🤖 Chat with AI').setStyle(ButtonStyle.Primary).setCustomId('ai_btn')
    );
    await interaction.reply({ content: '🧪 **Welcome message preview:**', embeds: [embed], components: [row], ephemeral: true });
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // ║                  🤖  AI COMMANDS                             ║
  // ╚══════════════════════════════════════════════════════════════╝

  // ── /ask ───────────────────────────────────────────────────────
  else if (commandName === 'ask') {
    // Check if API key is configured
    if (GROQ_API_KEY === 'YOUR_GROQ_API_KEY_HERE') {
      return interaction.reply({ embeds: [new EmbedBuilder().setColor(0xFF0000).setTitle('❌ AI Not Configured')
        .setDescription('The Groq API key has not been set up yet.\n\nGet a free key at **console.groq.com** and add it to the bot config.')
        .setFooter({ text: 'NovaBot • AI System' })], ephemeral: true });
    }

    // Check cooldown
    const lastUsed = aiCooldowns.get(user.id);
    if (lastUsed && Date.now() - lastUsed < AI_COOLDOWN_MS) {
      const remaining = ((AI_COOLDOWN_MS - (Date.now() - lastUsed)) / 1000).toFixed(1);
      return interaction.reply({ content: `⏳ Please wait **${remaining}s** before asking again.`, ephemeral: true });
    }
    aiCooldowns.set(user.id, Date.now());

    const message = interaction.options.getString('message');

    // Defer because AI can take a moment
    await interaction.deferReply();

    try {
      const reply = await askGroq(user.id, message);

      const embed = new EmbedBuilder()
        .setColor(0x6366F1)
        .setAuthor({ name: `${AI_NAME} AI`, iconURL: client.user.displayAvatarURL() })
        .addFields(
          { name: `💬 ${user.username} asked:`, value: message.length > 1024 ? message.substring(0, 1021) + '...' : message },
          { name: `🤖 ${AI_NAME} replied:`, value: reply.length > 1024 ? reply.substring(0, 1021) + '...' : reply }
        )
        .setFooter({ text: `NovaBot • Powered by Groq (${GROQ_MODEL}) • /resetai to clear history`, iconURL: user.displayAvatarURL() })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('❌ Groq AI error:', err.message);
      await interaction.editReply({ embeds: [new EmbedBuilder().setColor(0xFF0000).setTitle('❌ AI Error')
        .setDescription(`Nova AI had trouble responding. Try again in a moment!\n\`${err.message}\``)
        .setFooter({ text: 'NovaBot • AI System' })] });
    }
  }

  // ── /resetai ───────────────────────────────────────────────────
  else if (commandName === 'resetai') {
    clearHistory(user.id);
    await interaction.reply({ embeds: [new EmbedBuilder().setColor(0x00FF7F)
      .setTitle('🔄 Conversation Reset!')
      .setDescription(`Your AI conversation history has been cleared.\n\nNova AI will start fresh next time you use \`/ask\`!`)
      .setFooter({ text: 'NovaBot • AI System' }).setTimestamp()], ephemeral: true });
  }

  // ── /aistatus ──────────────────────────────────────────────────
  else if (commandName === 'aistatus') {
    const history = getHistory(user.id);
    const configured = GROQ_API_KEY !== 'YOUR_GROQ_API_KEY_HERE';
    await interaction.reply({ embeds: [new EmbedBuilder()
      .setColor(configured ? 0x00FF7F : 0xFF0000)
      .setTitle('📊 Nova AI Status')
      .addFields(
        { name: '🤖 Status', value: configured ? '✅ Online & Ready' : '❌ Not Configured', inline: true },
        { name: '🧠 Model', value: GROQ_MODEL, inline: true },
        { name: '⚡ Provider', value: 'Groq (Free)', inline: true },
        { name: '💬 Your Messages', value: `${history.length} / ${AI_MAX_HISTORY} stored`, inline: true },
        { name: '⏱️ Cooldown', value: `${AI_COOLDOWN_MS / 1000}s between requests`, inline: true },
        { name: '🔄 Reset History', value: 'Use `/resetai`', inline: true }
      )
      .setFooter({ text: 'NovaBot • AI System • Powered by Groq' }).setTimestamp()], ephemeral: true });
  }
});

client.login(process.env.TOKEN)