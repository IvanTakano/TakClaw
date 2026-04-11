import { GeminiProvider } from './src/providers/GeminiProvider';
import dotenv from 'dotenv';

dotenv.config();

async function testModel(modelName: string) {
    console.log(`\n--- Testing Model: ${modelName} ---`);
    process.env.GEMINI_MODEL = modelName;
    process.env.GEMINI_FALLBACK_MODELS = ""; // Clear fallbacks for direct test

    try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) throw new Error("GEMINI_API_KEY not found in .env");

        const provider = new GeminiProvider(apiKey);
        const response = await provider.infer([
            { role: 'user', content: 'Olá! Responda com "OK" seguido do seu nome de modelo se você estiver funcionando.' }
        ], 'You are a helpful assistant.');

        console.log(`Response: ${response.content}`);
        console.log(`✅ ${modelName} is working!`);
    } catch (error: any) {
        console.error(`❌ ${modelName} failed:`);
        console.error(error.message || error);
    }
}

async function runTests() {
    const models = [
        'models/gemini-3.1-flash-lite-preview',
        'models/gemma-4-31b-it'
    ];

    for (const model of models) {
        await testModel(model);
    }
}

runTests();
