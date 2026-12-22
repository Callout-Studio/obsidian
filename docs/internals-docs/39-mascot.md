# The mascot

The mascot is the plugin's paintbrush icon with a face that comes and goes. You see it
in empty lists, in searches that found nothing, in notices, and next to questions
about deleting something.

Two promises hold everywhere:

- **At rest it is exactly the icon.** Every animation starts from the icon and ends
  on it.
- **It is only decoration.** Screen readers skip it, and the words next to it always
  say what is going on. Where it cannot be drawn, the screen works without it.

## Showing it

Use a helper from `mascotPlaces.ts`. Do not create a `BrushMascot` yourself.

| You have | Use |
| --- | --- |
| A notice | `showNotice(kind, text)` |
| Work that takes a while | `workNotice(text)` |
| A question about something risky | `new ConfirmModal(…).withMascot(subtitle)` |
| A search that found nothing | `SearchMascot` |
| An empty state that is drawn again and again | `KeptMascot` |
| An empty list in the settings | `emptyListState()` |
| Anywhere else | `addMascot(parent, size)` |

There are four sizes: `notice`, `small`, `medium` and `large`.

> [!IMPORTANT]
> In a place that can stay open for hours, do not let it move all the time. Every
> frame costs battery. Play something once, or use `KeptMascot.setMood()`, which rests
> on a face without drawing any more frames.

## Notices

Each kind of notice always has the same animation. After a while, users know what sort
of news it is before they read it.

| Kind | Use it when | Animation |
| --- | --- | --- |
| `success` | Something worked | `happy` |
| `celebrate` | A bigger job is done | `celebrate` |
| `restored` | Something is back | `relief` |
| `upToDate` | There was nothing to do | `nod` |
| `notFound` | What you asked for is not there | `look` |
| `blocked` | It cannot be done like this | `no` |
| `problem` | It failed, and nothing was done | `sad` |
| `warning` | It was done only in part | `surprised` |
| `paused` | Saving is paused | `hold` |
| `info` | Something to know | `hello` |

Choose the kind by what the notice *tells the user*.

## Playing it

```ts
mascot.play("nod");                   // once, then back to the icon
const worry = mascot.hold("scared");  // keeps going…
worry.release();                      // …until you let go
mascot.hover(button, "excited");      // while the pointer is on the button
```

- **Holds stack.** A question holds `scared`. While the pointer is on **Delete** it
  also holds `cry`. When the pointer leaves, it goes back to `scared`, and not to the
  icon.
- **`play()` over a hold** goes back to the hold when it ends.
- **It stops by itself** when its element leaves the page.

The user can play with it too. It looks at the pointer, squeezes when pressed, and gets
angry after four quick presses. That is `mascotPlay.ts`. A mascot in a notice does not
do this, because the notice is gone too soon.

## How it is drawn

The stripe on the brush is the mouth, and the eyes hide inside it. Every expression
pulls the eyes out of the stripe and bends the stripe into a mouth.

One frame is a `Pose`: a set of numbers for the eyes, the mouth and the body. Moving
from one face to another means moving each number a little closer. So any face can turn
into any other one, with no special cases.

An animation is a list of steps in `mascotAnimations.ts`: "go to this pose in this many
milliseconds".

| Part | When it plays |
| --- | --- |
| `intro` | First |
| `body` | Once |
| `loop` | Again and again, while it is held |
| `outro` | After letting go |

The engine adds the way back to the icon, so an animation cannot forget it.

Frames are drawn by setting SVG attributes and not with CSS animations, because CSS
cannot change the shape of a path in Safari, and Obsidian on iPhone and iPad runs on
Safari's engine.

If the user asked their system for less motion, the face still changes, but the brush
does not jump and no paint flies.

## Adding an animation

1. Add an entry to `ANIMATIONS`. Use shapes from `EYES` and `MOUTHS`.
2. A pose carries over from the face before it. If your animation can be held, set
   `fill: 0` in its `intro`, or it may start with the open mouth of the last one.
3. Run the tests. They play every animation and check that it ends on the exact icon.

## Where the code is

All in `src/ui/mascot/`:

| File | What it does |
| --- | --- |
| `mascotPlaces.ts` | One helper for each kind of place |
| `mascotNotices.ts` | Every notice of the plugin |
| `brushMascot.ts` | The engine: play, hold, hover, frames |
| `mascotAnimations.ts` | The animations, as data |
| `mascotFace.ts` | The shapes, and the math of a pose |
| `mascotPlay.ts`, `mascotDent.ts` | Playing with the pointer; the squeeze |
