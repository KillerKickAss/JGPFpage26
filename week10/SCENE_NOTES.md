# Week 10 scene notes

## Element 5: Original mission scenes

The mission page uses Babylon GUI for the menu, launch button, audio toggle, mission status, and return controls. Audio starts off. The audio button starts as off and toggles a quiet synthesized ambient tone. Menu actions and sample pickups play short sound cues, while collecting a sample updates the GUI status. After all three samples are collected, the rover must reach the extraction ring before the mission-complete scene opens.

## Scene transitions

The page creates three Babylon scenes: the menu, rover mission, and mission-complete screen. GUI buttons switch between the menu and mission. Collecting all three samples activates the extraction objective. Reaching the green extraction ring triggers the completion screen, which has a button back to the menu.

## Visual markers

Cyan faceted crystals mark sample pickups. The extraction point has a green hexagonal pad and ring, and the trail uses flat green arrows to point toward it.

## Controls and collision flow

Use W/A/S/D or the arrow keys to drive and steer. The rover uses Babylon's mesh collision movement against the ground and rocks. Sample meshes are checked against the rover; each pickup updates the GUI and plays a cue when audio is enabled.

## Files

- `w10.html` loads Babylon.js, the Babylon GUI extension, and the local stylesheet and script.
- `js/main.js` creates the scenes, GUI, audio cues, rover controls, collision checks, and transitions.
- `css/style.css` sizes the canvas and heading for desktop and mobile screens.



