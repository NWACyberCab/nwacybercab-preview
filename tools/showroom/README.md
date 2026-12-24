# Cybercab showroom

The site serves `viewroom.html` and the checked-in `vendor/viewroom.js` bundle. No build step or external model service is needed on the host.

To change the viewer, edit `viewroom.js` at the repository root. The body and moving assemblies are in `tools/showroom/model.js`. The seats and dashboard are in `cabin.js`, the lettering and door trim are in `details.js`, and the wheels and tires are in `wheels.js`. The luggage tub and inner liftgate are in `cargo.js`. The cover and illustrative antenna assembly are in `starlink.js`. The light sources, reflection map and turntable are in `tools/showroom/studio.js`. These are artistic approximations. The reference material is listed in CREDITS.md.

From the repository root with Node.js installed, rebuild after changing the JavaScript.

```sh
npm install --no-save --no-package-lock three@0.180.0 esbuild@0.28.2
node tools/showroom/build.cjs
```

Commit the updated bundle with the source files. Keep the license file alongside the bundle.

## Preview checks

- Open the Cybercab link from the homepage on a desktop and a phone.
- Start a drag on the car, including on a gold marker. Rotate a full turn and verify that dragging leaves the panels closed.
- After a swipe, click or tap the gold plus on each door and the hatch. Verify each opens once and the gold minus closes it. Repeat with Tab and Enter.
- Click or tap each door and the rear hatch directly, then on the raised panels to close them.
- Use the buttons to open all three panels. Check the cabin, cargo bay, front and rear at different elevations.
- Enter Cabin with a door open. Drag around the interior, switch between Seats and Dashboard, then return to Exterior and confirm the selected door and camera angle are preserved.
- In Cabin, try each window switch below the screen. The glass should lower partway, with the rear quarter glass fixed. Tap the corresponding armrest lever to open the door, then the minus to close it. Return to Dashboard and press the same switch to raise the window. Reset should close both windows and all panels.
- With the hatch closed, rotate above the rear lettering and tap the gold Starlink cover. Confirm the exploded view has three distinct labels. Assemble the panel, tap the cover to separate it again and test orbit, zoom and Escape.
- Open a door and the trunk, use the Starlink button, then return to the car. Check that the panels, window positions and original viewpoint are preserved. Reset from the exploded view should close the vehicle and return to the default camera.
- Check pinch, wheel zoom, full screen, reset, keyboard arrows, reduced motion and the fallback image with WebGL disabled.
