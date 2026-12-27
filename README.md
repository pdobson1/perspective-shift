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

## Voices

| Who | How they speak |
|---|---|
| Bard | Ballad verse, alliterative: "Then gaped there a pit, grim and groundless" |
| Medieval people | Thee and thou, saints' days, plain trades |
| Watchman and present day | A grumbling statement to the police, and market traders. Names, days and small complaints, no punchlines |
| Sentinel and far future | Log entries and clipped service talk |

Anything the player needs as a clue stays in plain words, whoever says it.

## Rooms

1. **Cell:** jump, then use Eyes to find the key. Taking it switches you to isometric.
2. **Guards:** dodge them in isometric.
3. **Pit:** cross stones that only line up from the side.
4. **Barriers:** each one exists only in some of the stories. Unlocks the watchman, then the Sentinel.
5. **Broken bridge:** too wide to jump. Only the robot's Blink crosses it.
6. **The road:** the opening credits. You drive a hot hatch (watchman) or a hover car (Sentinel) for a stretch, then the computer takes the wheel, the title comes up, and it drives you on. Out of the tunnel you're in the hover car, in first person, and the wheel is yours again for the last stretch. Add names to `CREDITS` in `js/game.js`; there's room for about six. There is no side view here.
7. **Market:** an armorer, a grocer and a tavern. People chatter in all three periods, but only deal with you in the bard's. The armorer gives you a bow for a promise of ten gold. It's a handgun in the present and a phaser in the future. Hit five targets on the range, in Eyes, then go to the tavern.
8. **Ambush:** locked in Eyes at the bar, as knights, then riot police, then robots close in, and then all of them at once. Cut to black: "Earlier".
9. **Earlier:** the same market with no weapon, no gold and no credit. Things are worth different amounts in different centuries: fill a bag from the heap of free apples in the arcade (watchman), sell it for one gold (bard), buy pepper from the machine in the far corner (Sentinel), sell it for ten (bard), buy the bow. The arcade is locked in the watchman's story but is an open cloister in the bard's, so you walk in as one and switch to the other. The stranger at the tavern has work, once you have armour too.

Held back for the next chapter, but playable from the title screen:

- **Dragon yard:** the bard's bell, the watchman's lever, then a gate that only opens for a machine.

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
| Mouse button or F at the range | Shoot (hold to draw the bow) |
| Space during the credits | Skip |

Touch devices get an on-screen stick and buttons.

## Code

- `index.html`: the page and on-screen controls
- `css/style.css`: interface styling, with a palette for each witness
- `js/game.js`: everything else, in this order: level layout, rendering and materials, scenery for each world, words, switching, acting, input, blink, the road and its cars, the market and the range, the ambush, simulation, animation, picture

Bard and watchman are drawn at about 240 lines and scaled up with dithering, grain and vertex wobble. The Sentinel's world is drawn at full resolution.

## Tests

```
npm install
npx playwright install chromium
npm test
```

A scripted player completes every room, and checks that the shortcuts stay shut. To run some rooms only: `npm test -- yard gap`. Rooms are `cell`, `guards`, `pit`, `breath`, `gap`, `road`, `drive`, `title`, `wheel`, `handling`, `rain`, `market`, `ambush`, `early`, `seen` and `yard`.
