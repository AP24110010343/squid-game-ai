# Squid Game AI

## About the Project

**AI-Powered Red Light, Green Light** is a real-time computer vision game inspired by the classic challenge from *Squid Game*. The system uses **YOLO**, **OpenCV**, and **MediaPipe** to detect players, track body movements, and automatically enforce the game rules without requiring wearable sensors or manual intervention.

During the **Green Light** phase, players are free to move. When the game switches to **Red Light**, the system continuously analyzes player poses and movements. Any player detected moving beyond the configured threshold is immediately **eliminated**. The game continues until a winner is determined or ends in a draw if no eligible players remain.

### Features

* Real-time player detection using **YOLO**
* Human pose estimation with **MediaPipe**
* Motion analysis powered by **OpenCV**
* Automatic elimination of players who move during Red Light
* Real-time tracking of active and eliminated players
* Automatic detection of **wins**, **draws**, and game completion
* Live visual overlays displaying player status and game information
* Configurable movement thresholds for accurate gameplay
* Supports multiple players simultaneously
* Fully automated gameplay with no manual scoring required



## Development Statement

This is a self-developed project and is not a fork or direct copy of another repository. Any third-party libraries or open-source components used are properly credited in accordance with their respective licenses.

 
<img width="1046" height="590" alt="Screenshot 2026-06-24 at 1 12 28 AM" src="https://github.com/user-attachments/assets/b5d94844-ca86-4d27-a22e-5ea901676737" 

  <img width="1046" height="590" alt="Screenshot 2026-06-24 at 1 12 13 AM" src="https://github.com/user-attachments/assets/dc582fef-0c9f-4a8e-85a8-c53cd46c993a" />

<img width="1046" height="590" alt="Screenshot 2026-06-24 at 1 11 46 AM" src="https://github.com/user-attachments/assets/74ce7bc0-592d-4c73-b6bc-a44d21648d41" />

<img width="1072" height="680" alt="image" src="https://github.com/user-attachments/assets/a679dfbe-b3bd-4504-bd0b-1242ffd5bd7e" />


<img width="1046" height="590" alt="Screenshot 2026-06-24 at 12 53 42 AM" src="https://github.com/user-attachments/assets/d6136e22-0fb8-40eb-9b52-74f9f74e0ac4" />


## Features

- Real-time human detection
- Red Light / Green Light gameplay
- Multi-player tracking
- Anti-duplicate tracking system
- Motion detection during Red Light
- Sound effects
- Multiple difficulty modes
- Hand gesture menu navigation

## Tech Stack

- Python
- OpenCV
- YOLOv8
- MediaPipe
- NumPy

## Installation

```bash
pip install -r requirements.txt
python3 squid_game_pointer.py
```![Uploading Screenshot 2026-06-24 at 1.12.28 AM.png…]()
