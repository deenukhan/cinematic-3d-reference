# Setup

Set up Three.js first. Add Blender after it when the user asks for it, or when a scene needs it.

## 1. Three.js (first)
Tested on a Mac with Apple silicon, Node.js 24 and Chrome. Windows uses the same commands, but has not been tested by the author.

1. **Node.js 18 or newer:** `node --version`. If it is missing, tell the user it is a free tool, then:
   - Mac with Homebrew: `brew install node`
   - Windows: `winget install -e --id OpenJS.NodeJS.LTS`
   - Otherwise ask the user to install the LTS version from https://nodejs.org and tell you when it is done
2. **Chrome or Edge** must be installed (Windows always has Edge). It runs hidden, with an empty profile: it never sees the user's tabs or logins.
3. **The kit's three packages, once** (`three`, `puppeteer-core`, `mediabunny`, about 70 MB):
```
npm install --prefix SKILL/three
```
4. **Test:**
```
node SKILL/three/shot.mjs SKILL/three/examples/car_chase.js --mode sheet --out <a folder of the user>
```
Open the PNG. If you see an orange car in 16 frames, everything works.

The folder is about 70 MB bigger after this. Nothing else on the computer changes.

## 2. Blender (second)
Tested on Blender 5.3 on a Mac with Apple silicon. The kit needs **Blender 5.0 or newer**. Windows uses the same commands, but has not been tested by the author.

### Find Blender
Try these in order and keep the first that prints a version of 5.0 or newer:
- `blender --version`
- Mac: `/Applications/Blender.app/Contents/MacOS/Blender --version`
- Windows: look in `C:\Program Files\Blender Foundation\` and run `blender.exe --version` from the newest folder

### If it is missing or too old
Tell the user it is a free app of about 1 GB, then:
- Mac with Homebrew: `brew install --cask blender`
- Windows: `winget install -e --id BlenderFoundation.Blender`
- Otherwise ask the user to install it from https://www.blender.org/download/ and tell you when it is done

Use only these sources.

### Test Blender
```
BLENDER -b --python-exit-code 1 -P SKILL/scripts/shot.py -- SKILL/examples/car_chase.py --mode sheet --out <a folder of the user>
```
Open the PNG. If you see an orange car in 16 frames, everything works.

### Grey movement video from Blender
The Blender engine writes only the colour video. With ffmpeg (`brew install ffmpeg`, `winget install Gyan.FFmpeg`) make the grey one:
```
ffmpeg -i my_shot_reference.mp4 -an -vf "gblur=sigma=2.2,format=gray,format=yuv420p" -crf 16 my_shot_movement.mp4
```

## 3. Runway (only for the final video)
A Runway account in the browser. Nothing to install or connect: the user uploads the files and pastes the prompt.
