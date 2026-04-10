import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';

const execAsync = promisify(exec);

export class STTService {
  private pythonPath: string;
  private scriptPath: string;

  constructor() {
    this.pythonPath = 'python'; // Assumes python is in PATH
    this.scriptPath = path.join(__dirname, 'stt.py');
  }

  public async transcribe(audioPath: string): Promise<string> {
    if (!fs.existsSync(audioPath)) {
      throw new Error(`Audio file not found: ${audioPath}`);
    }

    console.log(`Transcribing ${audioPath} via faster-whisper (Python)...`);

    try {
      // Call the Python bridge script
      const { stdout, stderr } = await execAsync(`${this.pythonPath} "${this.scriptPath}" "${audioPath}" base`);
      
      if (stderr && stderr.trim()) {
        console.warn('Whisper Python stderr:', stderr);
      }

      return stdout.trim();
    } catch (error: any) {
      console.error('Whisper transcription error:', error);
      throw new Error(`Failed to transcribe audio: ${error.message}`);
    }
  }
}
