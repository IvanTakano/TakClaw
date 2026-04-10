import { TTSService } from './src/core/TTSService';
import { AudioUtils } from './src/core/AudioUtils';
import path from 'path';
import fs from 'fs';

async function test() {
  const tts = new TTSService();
  const tempDir = AudioUtils.ensureTempDir();
  const wavPath = path.join(tempDir, 'test_output.wav');
  const oggPath = path.join(tempDir, 'test_output.ogg');

  console.log('Synthesizing...');
  try {
    await tts.synthesize('Olá, eu sou o TakClaw e estou testando minha voz local.', wavPath);
    console.log('Converting to OGG...');
    await AudioUtils.convertToOgg(wavPath, oggPath);
    console.log('Success! Files created in temp/audio/');
  } catch (err) {
    console.error('Test failed:', err);
  }
}

test();
