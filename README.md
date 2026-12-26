# That's not how I remember it

A prototype action adventure, in the spirit of *Rashomon*. Three witnesses describe the same escape, and you have to change **how you look** and **whose story you're in** to get out.

Open `index.html` in a browser to play. There is no build step. It needs a connection the first time, to load three.js and the fonts.

## The idea

**Views change what space means**

| View | Rule |
|---|---|
| Side | Depth doesn't exist, so things far apart can be right next to each other |
| Isometric | You have room to move, so you can dodge what a single plane can't avoid |
| Eyes (first person) | You see faces the other views hide. You can only touch what you can see |

**Witnesses change what's there**

| Witness | World | You are | The dragon is |
|---|---|---|---|
| Bard | Bleak medieval, in the style of *King's Field* | A cloaked stranger | A dragon |
| Watchman | Present-day decay on CCTV, in the style of *Manhunt* | A trespasser | A crane |
| Sentinel | Rainy neon future | A chrome robot that can Blink | A robotic gantry |

It's one world underneath: put the dragon to sleep and the crane's motor cuts out.

## Rooms

1. **Cell:** jump, then use Eyes to find the key. Taking it switches you to isometric.
2. **Guards:** dodge them in isometric.
3. **Pit:** cross stones that only line up from the side.
4. **Barriers:** each one exists only in some of the stories. Unlocks the watchman, then the Sentinel.
5. **Broken bridge:** too wide to jump. Only the robot's Blink crosses it.
6. **The road:** drive a hot hatch (watchman) or a hover car (Sentinel). The hatch grips but needs a road under it. The hover car floats over gaps, but slides, and the checkpoints are shut in its time. A tunnel hides the road from above, so drive that part in Eyes. There is no side view here. A few seconds in, the computer takes the wheel while the title comes up.
7. **Dragon yard:** the bard's bell, the watchman's lever, then a gate that only opens for a machine.

## Controls

| Key | Action |
|---|---|
| WASD or arrows | Move |
| Space | Jump |
| E | Act |
| 1, 2, 3 | Side, Isometric, Eyes |
| Q | Next witness |
| F | Blink (robot only) |
| W, S, A, D when driving | Accelerate, brake, steer |

Touch devices get an on-screen stick and buttons.

## Code

- `index.html`: the page and on-screen controls
- `css/style.css`: interface styling, with a palette for each witness
- `js/game.js`: everything else, in this order: level layout, rendering and materials, scenery for each world, words, switching, acting, input, blink, the road and its cars, simulation, animation, picture

Bard and watchman are drawn at about 240 lines and scaled up with dithering, grain and vertex wobble. The Sentinel's world is drawn at full resolution.

## Tests

```
npm install
npx playwright install chromium
npm test
```

A scripted player completes every room, and checks that the shortcuts stay shut. To run some rooms only: `npm test -- yard gap`. Rooms are `cell`, `guards`, `pit`, `breath`, `gap`, `road`, `drive`, `title`, `seen` and `yard`.
