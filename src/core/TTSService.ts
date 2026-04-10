import { exec } from 'child_process';
import path from 'path';
import fs from 'fs';
import { promisify } from 'util';

const execAsync = promisify(exec);

export class TTSService {
  /**
   * Generates a WAV file from text using Windows SAPI via PowerShell.
   */
  public async synthesize(text: string, outputPath: string): Promise<string> {
    // Escape single quotes for PowerShell
    const safelyEscapedText = text.replace(/'/g, "''");
    
    // PowerShell script to use System.Speech
    const psCommand = `
      Add-Type -AssemblyName System.Speech;
      $speak = New-Object System.Speech.Synthesis.SpeechSynthesizer;
      $speak.SetOutputToWaveFile('${outputPath}');
      $speak.Speak('${safelyEscapedText}');
      $speak.Dispose();
    `.replace(/\n/g, ' ');

    try {
      await execAsync(`powershell -Command "${psCommand}"`);
      
      if (!fs.existsSync(outputPath)) {
        throw new Error("PowerShell finished but output file was not created.");
      }
      
      return outputPath;
    } catch (error: any) {
      console.error('TTS synthesis error:', error);
      throw new Error(`Failed to synthesize speech: ${error.message}`);
    }
  }
}
