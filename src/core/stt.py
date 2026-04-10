import sys
import os
from faster_whisper import WhisperModel

def transcribe(audio_path, model_size="base"):
    # Run on CPU by default for portability
    model = WhisperModel(model_size, device="cpu", compute_type="int8")
    
    segments, info = model.transcribe(audio_path, beam_size=5)
    
    full_text = ""
    for segment in segments:
        full_text += segment.text + " "
    
    return full_text.strip()

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python stt.py <audio_path> [model_size]")
        sys.exit(1)
        
    audio_path = sys.argv[1]
    model_size = sys.argv[2] if len(sys.argv) > 2 else "base"
    
    try:
        result = transcribe(audio_path, model_size)
        print(result)
    except Exception as e:
        print(f"Error: {str(e)}", file=sys.stderr)
        sys.exit(1)
