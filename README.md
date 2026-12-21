# ILY

A bouquet made of words. The screen is black, with “I love you” in the center and seven translations around it. The words float until you click, tap, or press Enter or Space. Then thousands of words fly in from the edges of the screen and spiral around nine growing stems. Each one lands, under a puff of mist, as a word printed on a flower: three tulips, three lilies and three hydrangeas, in a new mix of colors every time. The flowers are built one after another, and the camera visits each. Then the bouquet spins faster while another crowd of words circles it and builds a wrap of ruby paper lined with wine and pink stripes from the bottom to the top. A cream ribbon that says “I will always love you” ties itself in a bow. The bouquet is finished after about a minute and keeps turning for as long as you watch. Then two butterflies and a bee, small 3D models drawn in ASCII characters, fly in one at a time. They rest on the flowers and turn with them, move on to others, and leave a fading path of small characters in the air. They take off if the cursor comes very close. Then a floating heart made of characters says “Kiss me”, and a red butterfly lands on it. It waits until someone presses it. Then the bouquet comes undone, first the bow, then the paper, then the flowers, and its words swirl around the screen. Each one turns into an ASCII character and lands in a landscape that grows from the bottom up: petals become flowers in a meadow, stems become grass, blue and violet words become the ocean, and the ribbon becomes the moon and the stars. The butterflies and the bee move into the meadow. Drag sideways to turn it yourself. Petals near the cursor or a finger lean away and light up, then spring back. If your system asks for reduced motion, the finished bouquet appears right after the first tap and stays still, with the butterflies and the bee at rest. Reload to replay.

Every part of each flower is lettering. There are no solid petals, only “I love you” in 238 languages and varieties. Only the ribbon says something else.

To see one flower alone, choose it and its color in the address: `?flower=tulip&version=flame`, `sunset`, `peony` or `ivory`. For a lily, add `?flower=lily&version=stargazer`, `white`, `orange`, `ember`, `blush` or `midnight`. For a hydrangea, add `?flower=hydrangea&version=picotee`, `violet` or `ocean`.

The landscape can also be seen by itself: grass and flowers with fireflies, the ocean, and a moonlit sky with shooting stars, typed on one grid: every cell holds one upright character on black, and characters and their colors make all the shapes, shadows and light. It has its own address, `?scene=night`. In the standalone file, open `ILY.html` and add `?scene=night` to the end of its address.

## Run

Serve this directory with `python3 -m http.server 3000` and open [localhost](http://localhost:3000/). To create a standalone file with all fonts and credits included, run `python3 bundle.py` and open `ILY.html`. It works offline. The flower needs a browser with WebGL2.

## Files

- `app.js` handles the opening words, input and the frame loop.
- `scene.js` sets the timing, camera, spin and reaction to the pointer.
- `swarm.js` plans the flight and landing place of every word.
- `tulip.js`, `lily.js` and `hydrangea.js` describe each flower's shapes and colors.
- `bouquet.js` arranges nine of them and picks their colors.
- `wrap.js` describes the paper around them, and the ribbon and its message.
- `renderer.js` draws the shapes with WebGL2, covered in words.
- `letters.js` draws every phrase onto one sheet for the renderer.
- `ascii.js` turns any 3D shape into characters: a character for each amount of light, and lines along the outlines.
- `creatures.js` holds the 3D models of the butterflies and the bee.
- `insects.js` decides where they sit and how they fly.
- `insect-brush.js` draws them and their trails.
- `garden.js` decides which character stands in every cell of the night landscape, from moment to moment. Its flowers are the bouquet's own shapes, turned into characters.
- `garden-brush.js` shows that grid.
- `kiss.js` holds the “Kiss me” heart and its red butterfly.
- `change.js` decides which word of the bouquet becomes which character of the landscape, and when. `change-brush.js` draws the words on their way.
- `meadow.js` moves the butterflies and the bee after the kiss.
- `math.js` contains shared helpers.
- `phrases.js` contains the 238 phrases. See [credits](CREDITS.md) for sources and translation limitations.
- `rose.js` and `stem.js` are the earlier rose. The page no longer loads them.

## Test

Run `npm install --no-save --package-lock=false playwright`, then `npx playwright install chromium`. To use an installed browser instead, set `CHROMIUM_PATH`. The tests start their own server.

- `node --test "tests/*.test.cjs"` runs everything.
- `node tests/smoke.cjs` is one quick run.
- `node tests/measure.cjs` measures frame times in a visible window.
