import { GeminiProvider } from './src/providers/GeminiProvider';
import { DeepSeekProvider } from './src/providers/DeepSeekProvider';
import dotenv from 'dotenv';
import { Bot } from 'grammy';

dotenv.config();

function delay(ms: number) {
    return new Promise( resolve => setTimeout(resolve, ms) );
}

async function testGemini(modelName: string) {
    console.log(`\n--- Testing Gemini Model: ${modelName} ---`);
    process.env.GEMINI_MODEL = modelName;
    process.env.GEMINI_FALLBACK_MODELS = ""; // Clear fallbacks

    try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) throw new Error("GEMINI_API_KEY not found in .env");

        const provider = new GeminiProvider(apiKey);
        const response = await provider.infer([
            { role: 'user', content: 'Olá! Responda apenas "OK".' }
        ]);

        console.log(`Response: ${response.content}`);
        console.log(`✅ ${modelName} connection successful!`);
    } catch (error: any) {
        console.error(`❌ ${modelName} failed:`);
        console.error(error.message || error);
    }
}

async function testDeepSeek() {
    console.log(`\n--- Testing DeepSeek Model ---`);
    try {
        const apiKey = process.env.DEEPSEEK_API_KEY;
        if (!apiKey) throw new Error("DEEPSEEK_API_KEY not found in .env");

        const provider = new DeepSeekProvider(apiKey);
        const response = await provider.infer([
            { role: 'user', content: 'Olá! Responda apenas "OK".' },
            { role: 'assistant', content: 'OK.' },
            { role: 'user', content: 'Qual a capital do Brasil?' }
        ]);

        console.log(`Response: ${response.content}`);
        console.log(`✅ DeepSeek connection successful!`);
    } catch (error: any) {
        console.error(`❌ DeepSeek failed:`);
        console.error(error.message || error);
    }
}

async function testTelegram() {
    console.log(`\n--- Testing Telegram Bot ---`);
    try {
        const token = process.env.TELEGRAM_BOT_TOKEN;
        if (!token) throw new Error("TELEGRAM_BOT_TOKEN not found in .env");

        const bot = new Bot(token);
        const me = await bot.api.getMe();
        
        console.log(`Bot connected as: @${me.username} (${me.first_name})`);
        console.log(`✅ Telegram connection successful!`);
    } catch (error: any) {
        console.error(`❌ Telegram failed:`);
        console.error(error.message || error);
    }
}

async function runTests() {
    console.log("Iniciando testes de conexão de todos os endpoints...\n");

    // Test Telegram API
    await testTelegram();
    await delay(1000);

    // Test DeepSeek API
    await testDeepSeek();
    await delay(2000); // delay to avoid rate limiting

    // Test Gemini Sequence based on .env
    const primaryModel = process.env.GEMINI_MODEL || 'models/gemini-3.1-flash-lite-preview';
    const fallbackStr = process.env.GEMINI_FALLBACK_MODELS || '';
    const fallbacks = fallbackStr ? fallbackStr.split(',').map(m => m.trim()) : [];
    
    const models = process.env.GEMINI_API_KEY ? [primaryModel, ...fallbacks] : [];

    for (const model of models) {
        await testGemini(model);
        await delay(5000); // 5 sec delay between calls to mitigate 429 quota errors (15 RPM)
    }

    console.log("\n✅ Todos os testes de verificação concluídos!");
}

runTests();
