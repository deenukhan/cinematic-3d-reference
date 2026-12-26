---
name: cinematic-3d-reference
description: Turns a video idea into a smooth 3D camera-reference MP4 with Three.js (16:9, silent, simple shapes), adds a soft grey copy that Seedance can follow, then writes the look-picture prompt and the Seedance 2.6 prompt to paste into Runway, so camera movement, angles and timing are settled before any video credits are spent. Use when the user asks for a cinematic shot, camera movement, reference video, blockout, previz, a "Three.js reference", wants to save Seedance 2.6 credits, or wants to plan a longer AI video in segments.
---

# Cinematic 3D reference

You write one short scene file. This skill's kit does the rest: shapes, people, cars, smooth camera, checks, render.

`SKILL` below is this folder. If something is not installed yet, read `references/setup.md`.

## Three.js or Blender
The skill has two engines with the same shapes, the same names and the same checks.

| | Three.js (default) | Blender |
|---|---|---|
| Needs | Node.js and Chrome or Edge, about 70 MB more | Blender, about 1 GB |
| Scene file | JavaScript, `my_scene.js` | Python, `my_scene.py` |
| Use it for | every normal shot | very big scenes with many moving objects, or when the user wants a `.blend` file to edit |

**Start with Three.js.** Switch to Blender when the user asks for it or the table says so. Tell the user in one line which one you use.

## Steps

**1. Plan the shot (no questions unless the idea is missing).**
Write 3 to 4 beats with seconds, and show them to the user in a few lines. Default: 8 seconds, 16:9, one unbroken take. Each beat gets ONE camera idea: follow, slide past, pull back, orbit, rise. At most one slow-motion moment. The best shots hide something and then reveal it.

Shots that turn into good videos: one believable subject with weight (vehicle, creature, object), one place, one big turn that reads in a single picture, and a camera that has a reason to move. People work best seated, covered, tiny or from behind: a 3D figure that acts comes out stiff and robotic in the final video.

**2. Write the scene file.**
Three.js: read `references/three-kit.md` and `references/kit-api.md`, then start from the closest file in `three/examples/`. Blender: read `references/kit-api.md`, then start from `examples/`. Copy the example into the user's folder and change it. Do not start from an empty file.

| Idea | Start from |
|---|---|
| Anything that moves along a path: car, bike, runner, animal, drone | `car_chase` |
| Big reveal, giant, tiny person, landscape | `giant_reveal` |
| Product, object, exploded view, orbit | `product_orbit` |
| City, street, rain, water, small thing in a big place, low-to-high | `city_rain` |
| Car chase where the camera goes through the car, over an edge and under a bridge | `cliff_chase` (Three.js only) |
| Camera flies through a truck, tunnel, window or building, or changes from one subject to another | `fly_through` (Three.js only) |

**3. Check it with a contact sheet (takes a few seconds).**
```
node SKILL/three/shot.mjs my_scene.js --mode sheet
```
With Blender:
```
BLENDER -b --python-exit-code 1 -P SKILL/scripts/shot.py -- my_scene.py --mode sheet
```
Read the `CHECK` lines and OPEN the PNG with your file viewer (the Read tool) and look at it. Fix and run again until all of these are true:
- `CHECK` says 0 problems, or you can explain the ones left as a planned moment (it prints the seconds of each one)
- you can name the main subject in every frame, except in a planned moment such as a fly-through, and it is not cut off by the edge by accident
- the subject's front and back look different
- frames next to each other look related (no jump)
- the last frame is a strong picture, and the camera has almost stopped there

Look closely at the hard moments (a fly-through, a landing) with neighbouring frames: `--mode sheet --frames 12 --part 2.25-2.75`.

Two or three rounds is normal. Don't render the final before the sheet looks right. `--mode draft` gives a small MP4 of the whole move in about 10 seconds, good for judging speed.

**4. Render the reference video.**
The same command with `--mode final`. Files go next to the scene file, or into `--out FOLDER` (it is created if it does not exist). This writes two silent videos (1920x1080, 24 fps):
- `<name>_reference.mp4`, in colour: the one to show the user and to judge.
- `<name>_movement.mp4`, the same shot in soft grey: **the one to upload to Seedance.** Colours and hard plastic edges in the upload show up in the final video, grey keeps only the camera, the framing and the timing.

Leave small loose things out of the grey video by giving them `small: true` (water drops, dust, sparks, confetti): Seedance turns them into beads. Rain is left out by itself. Blender writes only the colour video and `<name>.blend`; `references/setup.md` has one line that makes the grey copy. On a recent Mac an 8-second shot takes 5 to 20 seconds with Three.js and 25 to 70 seconds with Blender, longer for big scenes or older computers: run it in the background if your shell has a time limit. Show the user the MP4 and tell them the real render time.

**When the user wants a change** ("keep the camera lower and closer"), change only the keys of the beats they mean, check the sheet, and render again. Keep the older version.

**5. Hand over everything for Seedance 2.6 on Runway.**
When the user likes the reference, read `references/runway.md` and give them the location of the `_movement.mp4`, the look-picture prompts, the finished Seedance 2.6 prompt and the upload steps. The user uploads and generates in Runway. The skill itself spends no Runway credits. For a video with cuts, see "More than one shot" there.

## Longer videos
Write ONE scene file with the full length (24 seconds), check the whole sheet, then render it in parts with the same command:
```
... --mode final --part 0-8
... --mode final --part 8-16
... --mode final --part 16-24
```
Every part starts exactly where the last one ended, so the cuts match. Use the same look pictures with every part.

## Rules
- Always 16:9 and always silent, unless the user asks for something else.
- The blockout only carries movement, framing and timing. Don't spend time on textures or small details.
- Smooth beats fast. If the camera feels nervous, remove a key or raise `smooth_cam` (`smooth` in Three.js). Never add shake.
- No logos, no real brands, no real people.
- Movement first, credits second: hand over the Seedance 2.6 prompt only after the user likes the reference video.
- Say what really happened. If a check still fails or a render looks wrong, tell the user.

Made by @neuraltech.ai
