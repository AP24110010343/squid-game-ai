# Squid Game AI

**[Play Motion Arena in your browser](https://rawcdn.githack.com/AP24110010343/squid-game-ai/dc755e33155f8553f581fcb65ae5761fa1e98a81/web/index.html)** · [Download the multiplayer desktop game](https://github.com/AP24110010343/squid-game-ai/releases/tag/v1.0.0)

## Browser edition

Select **Enter arena** and allow camera access. Stand apart and check the detected count. Select **Continue with 2 players** if two people are playing, or wait for the count to update. The countdown locks in the players for that round. A webcam is required.

Choose a 30, 60, 90 or 120 second round. The finish line moves from 100 to 400 m in 100 m steps. Signals change faster toward the end of each round. March or swing your arms on green and freeze on red. The [web game](web/) compares each player's body landmarks across frames. A short grace period and two successive movement readings help filter small tracking errors. Missing players stop scoring, and the clock keeps running.

The browser edition is silent. It runs pose inference locally for up to six players. Low light, overlapping bodies and slow devices can affect detection or swap IDs. Camera frames are neither uploaded nor recorded by the game. Leave the arena to stop the camera.

## Desktop edition

**Red Light, Green Light with a webcam.** Move on green and freeze on red. OpenCV tracks movement across frames, while YOLOv8 or MediaPipe detects players. The live overlay shows who is still in the round.

![Gameplay preview](https://github.com/user-attachments/assets/dc582fef-0c9f-4a8e-85a8-c53cd46c993a)

## Play a round

Use Python 3.11 and a webcam. Download the [game ZIP](https://github.com/AP24110010343/squid-game-ai/archive/refs/heads/main.zip), extract the source ZIP, then open Terminal in the folder containing `squid_game.py`. **On macOS**, open `Setup.command` once, then `Launch.command` to play. The first setup downloads dependencies. If the ZIP lost executable permissions, use `zsh Setup.command` and `zsh Launch.command` in Terminal.

**Check the download** with `python3.11 check_assets.py`. This reads all seven WAV cues and checks for the model file without opening your camera or playing audio.

For manual setup on macOS or Linux, run

~~~sh
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python squid_game.py
~~~

Allow camera access. Stand in good light with each player fully visible. Start with Training to check tracking before playing a competitive round.

| Key | Action |
| --- | --- |
| 1 / 2 / 3 | Select Classic, Hardcore or Training before starting |
| Space | Start a round or play again |
| C | Toggle colorblind mode |
| F | Toggle frame skipping on slower hardware |
| Q | Quit |

## Sound and detection

Keep the **sounds/** folder and **yolov8n.pt** beside the game script. Run from the repository root so relative paths resolve. If audio is silent, check that the WAV files are present and that `python -c "import simpleaudio"` succeeds. On macOS, building simpleaudio may require the Xcode command line tools.

~~~sh
python squid_game.py --mode training --detector mp
python squid_game.py --no-sound --colorblind
~~~

## More screenshots

<details>
<summary>View four more game screens</summary>

![Game screen 1](https://github.com/user-attachments/assets/b5d94844-ca86-4d27-a22e-5ea901676737)

![Game screen 2](https://github.com/user-attachments/assets/74ce7bc0-592d-4c73-b6bc-a44d21648d41)

![Game screen 3](https://github.com/user-attachments/assets/a679dfbe-b3bd-4504-bd0b-1242ffd5bd7e)

![Game screen 4](https://github.com/user-attachments/assets/d6136e22-0fb8-40eb-9b52-74f9f74e0ac4)

</details>

## Feedback

If a player gets counted twice or eliminated while still, [open an issue](https://github.com/AP24110010343/squid-game-ai/issues) with the mode, detector, player count and lighting conditions. Please avoid sharing identifiable footage without permission.

## Development statement

This is a self-developed project and is not a fork or direct copy of another repository. Third-party libraries, model weights and media remain subject to their respective licenses. This independent fan project is unaffiliated with the show.
