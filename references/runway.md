# From 3D reference to final video with Seedance 2.6 on Runway

The user does this part in Runway, in the browser. Your job is to hand over three things, ready to use:
1. the grey movement video, `<name>_movement.mp4` (say where the file is). Not the coloured one.
2. one or two look-picture prompts, or skip them if the user already has pictures
3. the finished Seedance 2.6 prompt, with every blank filled in

Never ask for the user's Runway password or an API key.

## Tell the user these steps
1. Make the look pictures first, with any image model in Runway. Fix them until the subject is right: a picture is much cheaper than a video.
2. Open Runway, click **Tool**, choose **Video**, and pick **Seedance 2.6** in the model menu.
3. Choose **References** in the mode menu.
4. Upload the grey movement video and the look pictures.
5. Paste the Seedance 2.6 prompt. The names in it must match the labels on the uploads (Image 1, Video 1). If a name stays plain text, type `@` and pick the file from the list.
6. Set the duration to **Manual** and to the length of the movement video, pick 16:9, choose the resolution, then click **Generate**.

Button names can change. If one is missing, look for the closest one.

## Where the credits are saved
- Planning and changing the shot in 3D uses no Runway credits. Settle the camera, angles and timing here.
- The seconds of a reference video are charged on top of the video itself, so one try with a reference costs more than one try without. The saving comes from needing fewer tries. Keep the reference exactly as long as the shot.
- Not sure about the look? Test in Seedance 2.6 Flash at 720p, then switch the model menu to Seedance 2.6 for the final. The references and the prompt stay in place when the model changes.
- Go to 1080p or 4K only for the final.
- Only one moment is wrong? Cut out that part in a video editor first, then redo only that part. The minimum is 4 seconds. Edit mode always redoes the whole clip you give it.
- Prices change. Never quote one from memory: point the user to Runway's pricing page.

## Look pictures
Make them from words, as real photographs. **Never paint over a frame of the 3D video:** the plastic look stays in it. Two pictures work best:
- **Image 1, the subject:** a sheet with several small views. One big photo of the subject can end up as the first frame of the video.
- **Image 2, the place:** one wide sheet or photo of the location, in the light you want.

> Photorealistic film reference sheet, 16:9, neutral light-grey studio background, soft even light. [NUMBER] panels of the SAME [subject]: front, side, back, and one close-up of [face / material]. [2 to 4 sentences: exact age, build, clothes, colours, materials, size, wear and tear, using the same colours as the 3D shapes.] Real photographed materials, natural imperfections, shot on 35 mm. Not a 3D render, not an illustration. No text, no labels, no logos.

Other actors (the chasing cars, a second creature) get their own panel on the same sheet, one or two views each, and the prompt says which is which.

> Real location photographs for a film, 16:9, [NUMBER] panels of the SAME place: [the wide view, the ground close up, the key landmark]. [Exact light: low warm sun from the right, storm light, blue hour.] Real [materials], haze and dust in the air, 35 mm film. No people, no vehicles, no text.

## Seedance 2.6 prompt
Fill it by looking at the contact sheet. The seconds must match the movement video.

> Real live-action footage of [one sentence: what happens, start to end]. One continuous take, no cuts.
>
> @Video 1 gives only the camera path, the framing, the timing and where the big things are. Its grey shapes are placeholders. The real [subjects] are those in @Image 1. The [place] is the one in @Image 2.
>
> 0 to 2 seconds: [what we see + what the camera does + what it weighs, touches or moves]
> 2 to 4 seconds: ...
> 4 to 6 seconds: ...
> 6 to 8 seconds: ...
>
> Everything is real and heavy: [suspension, tyres that press into the road, water that runs off, cloth in the wind]. [Subject] keeps the same shape, size and number of parts. [Ground, buildings] are solid and stay still.
>
> 35 mm film, [18 to 35] mm lens, 24 frames per second, natural motion blur. [Low sun or storm light, real darkness, haze.] [Name the 3 to 5 main colours and materials.] The picture fills the whole 16:9 frame.
>
> Sound: [3 to 5 real sounds, in order]. No music, no voices, no text, no logos.

Rules that make the difference:
- 3 to 5 events in 8 seconds. More than that turns into a mess.
- In every beat say what the thing weighs, touches or pushes. "The tyres press into the road" beats "cinematic".
- Low or stormy light looks like film. Flat midday light looks like a game.
- Write what the user should hear. Seedance makes the sound too.

If the user wants another style (animation, paper, anime), replace the first line and the film paragraph. A real-camera look is not a rule, only the default.

## Check the result
Look at frames right next to each other, not at single stills: stiff movement hides in a good still. Tell the user plainly what is weak.

| Problem | Fix |
|---|---|
| Looks like plastic or 3D | look pictures made from words, more real materials and weight in each beat, and check that the grey video was uploaded and not the coloured one |
| People move like robots | seat them, cover them, make them tiny, or take them out of the 3D scene and describe them only in words |
| Small balls or beads in the air | `small: true` on drops, dust and sparks, then render again |
| A line or horizon turns into a grey band | make that edge sharper and darker in the 3D scene |
| Camera does its own thing | fewer words about the camera, clearer seconds, check that the video was added under References and is named in the prompt |
| Wrong person or colour | make the 3D colours and the look-picture colours the same |
| The first frame is just the look picture | use a sheet with several small views instead of one full photo |
| Timing is different | set the duration to the length of the movement video |

## More than one shot
The 3D camera makes one unbroken take per file. For a video with cuts, write one scene file per shot (2 seconds or longer each), with the same subjects and colours, and render each one. Upload them together: up to 10 reference videos, 30 seconds in total. In the prompt give each shot its own guide: "Shot 1, 0 to 3 seconds: follow @Video 1. Cut. Shot 2, 3 to 7 seconds: follow @Video 2." Leave out "one continuous take, no cuts".

## Longer videos
1. Plan the story as parts of about 8 s, one main action per part. Show the list first.
2. One scene file, rendered with `--part` (see SKILL.md).
3. The same look pictures for all parts.
4. Make part 1 in Runway. Do the next one only when it matches. If a part is wrong, only that part is made again.
5. Copy the film paragraph word for word into every part.
6. Join the parts in order in any video editor.
