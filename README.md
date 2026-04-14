# AO Discord Loot Split Bot

A Discord bot for managing loot splits in Albion Online. Players can confirm their share by submitting screenshots, and the bot tracks confirmations in real time.

## Features

- Start a loot split session with a single slash command
- Automatically calculates each player's share
- Tracks confirmation status per player via screenshot submission
- Updates an embed live as players confirm
- Lets the session initiator close or cancel the split when all players have confirmed

## Commands

### `/split`
Starts a loot split session.

| Option | Description | Example |
|--------|-------------|---------|
| `players` | Mention all players in the split | `@Alice @Bob @Charlie` |
| `amount` | Total amount to split | `23.75m` |

Once started, each mentioned player confirms their share by posting a screenshot in the channel. The bot reacts with ✅ and updates the status embed. When everyone has confirmed, the initiator gets a prompt to close or cancel the split.

## Tech Stack

- [Discord.js](https://discord.js.org/) v14
- [dotenv](https://www.npmjs.com/package/dotenv)
- [uuid](https://www.npmjs.com/package/uuid)
- Hosted on [Discloud](https://discloudbot.com/)

## Setup

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file in the root folder:
   ```
   BOT_TOKEN=your_bot_token_here
   ```
4. Run the bot:
   ```bash
   node app.js
   ```

## Notes

- The `.env` file is excluded from version control via `.gitignore` — never share your bot token publicly.
- `node_modules/` is also excluded and must be installed locally via `npm install`.
