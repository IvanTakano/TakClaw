import { Bot, InputFile } from 'grammy';
import { AgentController } from '../core/AgentController';
import { STTService } from '../core/STTService';
import { TTSService } from '../core/TTSService';
import { AudioUtils } from '../core/AudioUtils';
import dotenv from 'dotenv';
import axios from 'axios';
import fs from 'fs';
import path from 'path';

dotenv.config();

export class TelegramBot {
  private bot: Bot;
  private controller: AgentController;
  private allowedUserIds: string[];
  private stt: STTService;
  private tts: TTSService;

  constructor() {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) throw new Error('TELEGRAM_BOT_TOKEN is missing');

    this.bot = new Bot(token);
    this.controller = new AgentController();
    this.allowedUserIds = (process.env.TELEGRAM_ALLOWED_USER_IDS || '').split(',').map(id => id.trim());
    this.stt = new STTService();
    this.tts = new TTSService();

    this.setupHandlers();
  }

  private setupHandlers() {
    // Middleware for Auth (Whitelist)
    this.bot.use(async (ctx, next) => {
      const userId = ctx.from?.id.toString();
      if (userId && this.allowedUserIds.includes(userId)) {
        return next();
      }
      console.warn(`Unauthorized access attempt from user ID: ${userId}`);
    });

    this.bot.on('message:text', async (ctx) => {
      const userId = ctx.from.id.toString();
      const chatId = ctx.chat.id.toString();
      const text = ctx.message.text;

      // Show typing indicator
      await ctx.replyWithChatAction('typing');

      let statusMsg = await ctx.reply('🔍 *Thinking...*', { parse_mode: 'Markdown' });
      let reasoningChain = '';

      const onUpdate = async (update: any) => {
        let prefix = '';
        switch (update.type) {
          case 'thought': prefix = '💭'; break;
          case 'action': prefix = '🛠️'; break;
          case 'observation': prefix = '📝'; break;
          case 'error': prefix = '❌'; break;
        }
        reasoningChain += `${prefix} ${update.content}\n`;
        try {
          await ctx.api.editMessageText(chatId, statusMsg.message_id, `🔍 *Reasoning:*\n${reasoningChain}`, { parse_mode: 'Markdown' });
        } catch (e) {
          // Ignore rate limit or "message not modified" errors
        }
      };

      try {
        const response = await this.controller.processMessage(userId, chatId, text, onUpdate);
        
        // Final response
        if (response.length > 4096) {
          const chunks = response.match(/[\s\S]{1,4096}/g) || [];
          for (const chunk of chunks) {
            await ctx.reply(chunk);
          }
        } else {
          await ctx.reply(response);
        }
      } catch (error: any) {
        console.error('Error processing message:', error);
        await ctx.reply(`Sorry, an error occurred: ${error.message}`);
      }
    });

    this.bot.on('message:voice', async (ctx) => {
      const userId = ctx.from.id.toString();
      const chatId = ctx.chat.id.toString();
      const voice = ctx.message.voice;

      await ctx.replyWithChatAction('typing');

      let statusMsg = await ctx.reply('🎤 *Processing voice...*', { parse_mode: 'Markdown' });
      let reasoningChain = '';

      const onUpdate = async (update: any) => {
        let prefix = '';
        switch (update.type) {
          case 'thought': prefix = '💭'; break;
          case 'action': prefix = '🛠️'; break;
          case 'observation': prefix = '📝'; break;
          case 'error': prefix = '❌'; break;
        }
        reasoningChain += `${prefix} ${update.content}\n`;
        try {
          await ctx.api.editMessageText(chatId, statusMsg.message_id, `🎤 *Processing voice:*\n${reasoningChain}`, { parse_mode: 'Markdown' });
        } catch (e) {
          // Ignore
        }
      };

      const tempDir = AudioUtils.ensureTempDir();
      const oggPath = path.join(tempDir, `${voice.file_id}.ogg`);
      const wavPath = path.join(tempDir, `${voice.file_id}.wav`);

      try {
        // 1. Download voice file
        const file = await ctx.getFile();
        const fileUrl = `https://api.telegram.org/file/bot${process.env.TELEGRAM_BOT_TOKEN}/${file.file_path}`;
        const response = await axios({ url: fileUrl, responseType: 'stream' });
        await new Promise((resolve, reject) => {
          const writer = fs.createWriteStream(oggPath);
          response.data.pipe(writer);
          writer.on('finish', resolve);
          writer.on('error', reject);
        });

        // 2. Convert and Transcribe
        await AudioUtils.convertToWhisperWav(oggPath, wavPath);
        const text = await this.stt.transcribe(wavPath);
        
        if (!text) {
          await ctx.reply("I couldn't hear what you said. Could you try again?");
          return;
        }

        console.log(`User (voice): ${text}`);

        // 3. Process message
        const replyText = await this.controller.processMessage(userId, chatId, text, onUpdate);

        // 4. Synthesize response
        const replyWavPath = path.join(tempDir, `reply_${voice.file_id}.wav`);
        const replyOggPath = path.join(tempDir, `reply_${voice.file_id}.ogg`);
        
        await this.tts.synthesize(replyText, replyWavPath);
        await AudioUtils.convertToOgg(replyWavPath, replyOggPath);

        // 5. Send voice reply
        await ctx.replyWithVoice(new InputFile(replyOggPath));

        // Cleanup
        [oggPath, wavPath, replyWavPath, replyOggPath].forEach(f => {
          if (fs.existsSync(f)) fs.unlinkSync(f);
        });

      } catch (error: any) {
        console.error('Error processing voice message:', error);
        await ctx.reply(`Sorry, an error occurred with voice processing: ${error.message}`);
      }
    });

    this.bot.command('start', (ctx) => ctx.reply('TakClaw ready. Send me a message!'));
  }

  public start() {
    console.log('TakClaw Bot started...');
    this.bot.start();
  }
}
