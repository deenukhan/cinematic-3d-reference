# Cinematic 3D reference: a Claude skill

**Plan the camera in free 3D first. Then spend your Seedance 2.6 credits once.**

Tell Claude your shot, like *"A turquoise car is chased along a sea cliff. The camera flies through it and dives under a bridge."* Claude builds the scene in simple 3D, moves the camera through it, and gives you a video. Change it as often as you like: this part uses no Runway credits. When you like the movement, Claude gives you the file and the prompt for Seedance 2.6 on Runway.

<p>
<img src="media/giant-ape.webp" width="32%" alt="Top: a simple 3D ape lifts a boat out of a lake. Bottom: the same shot as a realistic video">
<img src="media/train-roof-bike.webp" width="32%" alt="Top: a simple 3D motorbike jumps between trains. Bottom: the same shot as a realistic video">
<img src="media/giraffe-bus.webp" width="32%" alt="Top: a simple 3D giraffe looks out of a bus roof. Bottom: the same shot as a realistic video">
</p>

*Top: the 3D plan. Bottom: what Seedance 2.6 made from it. These three plans were built in Blender with the same method. The skill uses Three.js by default, which is easier to install.*

<img src="media/cliff-chase.webp" width="66%" alt="A 3D turquoise car on a sea cliff, in colour on top and in soft grey below">

*Built by the skill with Three.js, from the one sentence above: the colour video to look at (top), and the grey video to upload (bottom).*

## What you need
- **Claude Code**, in the Claude desktop app (**Code** tab) or the terminal. The normal chat can't install software.
- **Node.js 18 or newer** and **Chrome or Edge**. Both are free. Claude checks and helps.
- A **Runway account** for the final video only.

## Start
**1. Install.** Open the Code tab and paste this:
```
Install the cinematic-3d-reference skill from https://github.com/deenukhan/cinematic-3d-reference. Set up Three.js the way the skill says. Tell me before you download anything.
```

**2. Plan your shot.** Start a new session and paste this with your own idea:
```
Use the cinematic-3d-reference skill. My idea: A turquoise car is chased along a sea cliff. The camera flies through it, dives under a bridge and lands in front of it. 8 seconds, one take.
```

**3. Change it in plain words**, as often as you like:
```
Keep the camera lower and closer to the car.
```

**4. Get your prompt.**
```
I like this movement. Give me the Seedance 2.6 prompt.
```

**5. Make the video in Runway.** Click **Tool**, choose **Video**, pick **Seedance 2.6**, then **References**. Upload the **grey** movement video and your look pictures, paste the prompt, set the duration to the length of your shot, and click **Generate**.

## Two videos, one job each
| File | What it is for |
|---|---|
| `..._reference.mp4` | in colour, for you to look at |
| `..._movement.mp4` | soft grey, **the one you upload to Seedance**. Without colours, Seedance copies the camera and not the toy look |

## Good to know
- One shot is 8 seconds, 16:9 and silent. Ask for longer: Claude plans it in parts that join up.
- On a recent Mac an 8-second shot renders in about 15 seconds. Claude needs some minutes to build and check the scene.
- Uploading a reference video costs extra credits per try. You save because you need fewer tries, not because one try is cheaper.
- Best with vehicles, creatures, objects and places. A 3D person who acts comes out stiff, so the skill keeps people seated, covered or small.
- AI video is not perfect, and two results from the same prompt are never the same.
- Tested on a Mac with Apple silicon. Windows uses the same commands but is not tested yet.
- Blender is in the skill too, as a second engine for very big scenes.

## If you're Claude: how to install this skill
0. If you can't run commands on their computer, tell them to open the Code tab in the Claude desktop app and paste the same line there.
1. Put it in their skills folder. The folder name must be exactly `cinematic-3d-reference`.
   - macOS/Linux: `git clone --depth 1 https://github.com/deenukhan/cinematic-3d-reference.git ~/.claude/skills/cinematic-3d-reference`
   - Windows (PowerShell): `git clone --depth 1 https://github.com/deenukhan/cinematic-3d-reference.git "$env:USERPROFILE\.claude\skills\cinematic-3d-reference"`
   - No git? Download https://github.com/deenukhan/cinematic-3d-reference/archive/refs/heads/main.zip, unzip it, and rename `cinematic-3d-reference-main` to `cinematic-3d-reference` in the same skills folder.
   - Already there? Update it with `git -C ~/.claude/skills/cinematic-3d-reference pull`
2. Check that `SKILL.md` is directly inside that folder.
3. Read `references/setup.md` and set up Three.js. Say what you will download (about 70 MB) and wait for their yes.
4. Run the car test from `references/setup.md` and look at the picture.
5. Say it's installed, and that a new session will list it. If they want a shot right now, read `SKILL.md` and follow it.

## What's inside
| | |
|---|---|
| `SKILL.md` | the steps Claude follows |
| `three/` | the Three.js engine: shapes, cars, people, animals, cities, rain, smooth camera, checks, rendering, examples |
| `scripts/`, `examples/` | the same for Blender |
| `references/` | setup, kit guides, and the Runway and Seedance 2.6 guide |

Made by [@neuraltech.ai](https://www.instagram.com/neuraltech.ai/)
