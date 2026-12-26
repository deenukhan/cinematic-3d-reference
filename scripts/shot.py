"""Run a scene file.
  blender -b --python-exit-code 1 -P shot.py -- my_scene.py --mode sheet     16 frames in one picture, to check the shot
  ... --mode draft    small, quick MP4 of the whole move
  ... --mode final    1920x1080 reference MP4 (silent) + .blend
Options: --out FOLDER (default: next to the scene file), --frames N (sheet only),
         --part 8-16 (only these seconds: render a long shot in segments)"""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy
if bpy.app.version < (5, 0, 0): sys.exit("This kit needs Blender 5.0 or newer. Found " + bpy.app.version_string)
p = argparse.ArgumentParser(); p.add_argument('scene'); p.add_argument('--mode', default='sheet', choices=['sheet', 'draft', 'final'])
p.add_argument('--out'); p.add_argument('--frames', type=int, default=16)
p.add_argument('--part')
a = p.parse_args(sys.argv[sys.argv.index('--') + 1:]); path = os.path.abspath(a.scene)
import kit
kit.MODE.update(mode=a.mode, out=os.path.abspath(a.out) if a.out else os.path.dirname(path), frames=a.frames, part=tuple(float(x) for x in a.part.split('-')) if a.part else None)
exec(compile(open(path, encoding='utf-8').read(), path, 'exec'), {'__name__': '__main__', '__file__': path})
