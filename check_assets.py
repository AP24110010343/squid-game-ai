"""Verify the game resources without opening a camera or playing audio."""
from pathlib import Path
import wave

ROOT = Path(__file__).resolve().parent
CUES = ("rules", "background", "green", "red", "gunshot", "eliminated", "game_over")


def check_assets():
    errors = []
    for cue in CUES:
        path = ROOT / "sounds" / f"{cue}.wav"
        try:
            with wave.open(str(path), "rb") as stream:
                frames = stream.getnframes()
                size = frames * stream.getsampwidth() * stream.getnchannels()
                if not frames or len(stream.readframes(frames)) != size:
                    errors.append(f"{path.name} is empty or truncated")
                else:
                    print(f"{path.name}: {frames / stream.getframerate():.2f}s")
        except (OSError, EOFError, wave.Error) as exc:
            errors.append(f"{path.name}: {exc}")
    model = ROOT / "yolov8n.pt"
    if not model.is_file() or model.stat().st_size < 1024:
        errors.append("Missing or incomplete yolov8n.pt")
    if errors:
        raise SystemExit("\n".join(errors))
    print("Seven WAV files readable and YOLO weight file present.")


if __name__ == "__main__":
    check_assets()
