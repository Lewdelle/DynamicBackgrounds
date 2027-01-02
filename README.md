# DynamicBackgrounds

<img src=".github/screenshots/preview.webp" width="860" alt="Animated preview: a plain chat window gets a background image, profiles, search, atmospheres, transitions and achievements">

A BetterDiscord plugin that gives Discord a real background image - with a
slideshow, transitions between images, ambient effects and atmospheres that
keep running while you use the app, smoke and glowing embers placed into your
images, profiles and rules that pick the background for you, and achievements
that unlock new effects.

Images are stored locally in your browser's IndexedDB and never leave your
machine. The only network request the plugin makes on its own is a version check
against GitHub shortly after start - see [Updates](#updates).

If you like the plugin, you can support it:
[Support on Ko-fi](https://ko-fi.com/lewdelle). The same button is in the
plugin under **Help and feedback**.

---

## Screenshots

<img src=".github/screenshots/discord.png" width="860" alt="Discord with a background image">

The background manager with its category stacks, the chosen profile at the top,
and at the bottom the reason why this image is showing:

<img src=".github/screenshots/manager.png" width="860" alt="The background manager">

Search finds images by name and category:

<img src=".github/screenshots/search.png" width="860" alt="The background manager showing three search results for the word night">

> The animation is an illustration of the plugin. The window around the manager
> is a mock-up with made-up names and messages, shown together with
> [Lewdelle Theme](https://github.com/Lewdelle/Lewdelle-Theme). The glass columns,
> hearts and corners in Discord come from the theme, not from this plugin.

---

## Features

**Background management**

- Add images with the Add button in the toolbar, the tile at the end of the
  grid, or by pasting; drag and drop works after enabling **Drop area** in the
  plugin settings (off by default, because it moves the window in front of
  Discord's own drop zone)
- Add any image in Discord straight to your library by right-clicking it -
  switchable under **Context menu entry** in the plugin settings
- Organise images into categories
- Search by image name and category, and rename images
- Mark images as favourites
- Export your whole library as a ZIP, sorted into folders by category, and import such a ZIP again
- Automatic backup outside Discord's storage, with up to three states you can
  restore from the manager menu
- A full backup in one file, see [Full backup](#full-backup)
- Conversion to WebP when that makes an image smaller. Animated images are
  kept as they are

**Slideshow**

- Automatic image changes at a configurable interval
- Shuffle or sequential order. Shuffle shows every image once before one
  repeats, also across restarts
- Restrict the slideshow to favourites, to specific categories, or both
- Pause and resume without losing your place
- Skip to the next image manually

**Transitions** - play once when the image changes

| Effect | Description |
| --- | --- |
| Fade | Cross-fade between images |
| Slide (horizontal) | New image slides in from the side |
| Slide (from bottom) | New image rises from below |
| Zoom in | Starts enlarged and settles |
| Zoom out | Starts small and grows into place |
| Blur | Sharpens from out of focus |
| Spin | Rotates and scales into place |
| Curtain | Opens from the centre outwards |
| Wipe | Sweeps in from the left |
| Iris | Circular reveal, like a camera aperture |
| Heart | The new image opens as a growing heart from the middle |
| Smoke | The old image turns into smoke that rises and drifts apart |

Achievements unlock three more: Pixel dissolve, Shatter and Ink.

**Ambient effects** - run continuously, combinable with any transition

| Effect | Description |
| --- | --- |
| Ken Burns | Slow zoom and pan |
| Drift | Gentle floating movement |
| Breathe | Subtle pulsing of scale and brightness |
| Film grain | Animated grain overlay |
| Scanlines | Rolling CRT-style lines |
| Glitch | Occasional short jolt |

A speed slider (10-600%) controls all ambient effects at once. For Glitch it
changes how often a jolt happens, while the jolt itself stays the same length.
Achievements unlock two more: Sway and Dream.

**Atmosphere** - drawn above the image and below Discord, combinable with any
ambient effect

| Effect | Description |
| --- | --- |
| Smoke | Breaths of smoke roll in from the edges, swirl and drift apart |
| Glitter | Sparkles that come and go |
| Snow | Falling snow |
| Cherry blossoms | Drifting petals |

Strength and speed are adjustable. Atmospheres stand still while Discord is
hidden and follow your system's reduced motion setting. Achievements unlock
Fireflies, Hearts, Shooting stars and Rain on glass.

**Image adjustments**

Dimming, blur, grayscale, saturation, contrast, horizontal/vertical position
and parallax, which lets the image follow the mouse a little. Every slider has
a reset button that appears once you change it.

**Auto-dim bright images** darkens bright images a little more than your
dimming setting. It is off until you switch it on. Each image can also have its
own focus point and dimming: right-click it and choose **Focus and dimming…**.
The focus point stays visible in wide and narrow windows.

**Profiles**

A profile keeps the slideshow, image adjustments, transition, effects and ember
switches together. Switch profiles at the top of the manager, or create up to
20 of them.

**Rules**

The **Why this image** line in the manager says what picked the current
background, and its **Rules** button opens the rules. Both kinds of rules are
off until you add one:

- **Clock time** starts a profile, a category or one image at up to four times
  of day.
- **Servers** gives a server its own profile, category or image. You can also
  right-click a server icon.

The privacy switch decides first, then a server rule, then the clock, then the
slideshow. Rules wait while the manager is open.

### Full backup

**Full backup…** in the manager menu saves images, categories, settings,
profiles, rules, ember and smoke points and achievements in one ZIP file, for
example to move to another computer. It restores only into a plugin that has no
images yet, and checks the whole file first. Private images are in the file
unencrypted. The file is limited to 4 GB.

**Live preview**

Hover an image in the grid for a moment and it is shown as the actual
background. Move away and the previous one returns. Nothing is saved - the
slideshow pauses while you look and resumes exactly where it left off.

**Riffling category stacks**

Categories are shown as fanned stacks of their images. Hover one and it leans
toward the mouse, glows in the accent colour and riffles through: the top card
lifts, travels behind the stack and slots back in, and only then do the others
move up. The stagger is deliberate - start both at once and the second card is
already on top before the first has left, which reads as cards appearing rather
than being flipped through. Opening a category flies its cards out of the stack into place.
The way a stack riffles is a setting: Shuffle, Swing out, Slide, Spotlight, Hop,
Jelly, or Random for a different one per category.

**Ember and smoke in your images**

Right-click an image in the manager and choose **Place ember and smoke**. Click
the glowing tip of a cigarette, where its smoke rises to, the lips and how far
the breath goes, and the image comes alive: the ember glows and smokes, and the
figure exhales now and then, blown out in a stream or drifting from the lips,
to the side or toward you. The smoke hangs in the air and slowly spreads over
the image. An image can have up to eight smokers, each with its own size,
colour, speed and look, and several can exhale in sync. Base width turns the
ember into a wider source such as incense, a candle or a fire. The editor zooms
with the mouse wheel for precise placing. Nothing is drawn into the image
itself, and the points stay with the image even if you rename or move it.

**Photo mode**

Hold F8, or press the camera button in the manager header, to hide Discord and
see only the background. Dimming and blur pause meanwhile.

**Privacy switch**

Mark categories as private, then hide them all at once with the eye button in
the manager header or F9. While hidden, a private image is never shown, not as
background, not in the manager, not in the accent colours. By default they are
also hidden whenever Discord's Streamer Mode is on. Both keys can be changed or
turned off in the settings.

**Achievements and rewards**

108 cards for collecting, sorting, running the slideshow, trying effects,
placing smoke, keeping backups and coming back, each with levels from bronze
over silver and gold to rainbow, plus fifteen secret ones that show only a
riddle. Every level earns points toward your trophy level. The trophy button
in the manager opens a page with all cards, filters, a search and your rewards.

Rewards are new extras only, everything that existed before stays free: the
transitions, ambient effects and atmospheres above, tile frames, tile shines,
colour schemes for the manager, titles, pop-up styles, smoke colours, sparks at
the ember and smoke rings. Progress is stored locally with a checksum, pop-ups
never show an image or a category name, and the whole feature can be turned
off in the settings.

---

## Accent colours for themes

While a background is set, the plugin publishes two colours taken from that
image:

| Variable | What it is |
| --- | --- |
| `--db-accent-1` | The dominant colour of the current image |
| `--db-accent-2` | A second one, at least 60 degrees away in hue |

They are rewritten on every image change, including the hover preview, so
anything built on them follows the slideshow by itself. Use them in Custom CSS
or in a theme:

```css
:root { --my-glow: var(--db-accent-1, #5a8cff); }
```

Always give `var()` a fallback. With the plugin disabled the variables are
simply not there.

[Lewdelle Settings](https://github.com/Lewdelle/Lewdelle-Settings) has a switch
that points the [Lewdelle Theme](https://github.com/Lewdelle/Lewdelle-Theme) glow at them.

Hue comes from the image, brightness does not: saturation and lightness are
lifted into a range where a colour still reads as light on a dark surface. Most
wallpapers are too dim otherwise.

---

## Installation

1. Install [BetterDiscord](https://betterdiscord.app)
2. Download `DynamicBackgrounds.plugin.js`
3. Put it in your BetterDiscord plugins folder
   - Windows: `%appdata%\BetterDiscord\plugins`
   - macOS: `~/Library/Application Support/BetterDiscord/plugins`
   - Linux: `~/.config/BetterDiscord/plugins`
4. Enable the plugin in Discord under Settings → Plugins

### Updates

The plugin keeps itself up to date. A few seconds after start it
fetches its own file from GitHub and compares the version in the header. If a
newer release exists, a notice appears with an **Update** button -
one click replaces the file, BetterDiscord reloads it, and that is it.

If the check fails, nothing happens beyond a line in the console. No network,
no GitHub, no update prompt - the plugin carries on as normal.

Nothing is downloaded or written without pressing that button.

After an update, a patch notes window opens once. **Settings > Help and
feedback** opens it again.

### Themes

No theme is required. Discord paints its own surfaces opaque, which would cover
the image completely, so the plugin makes them transparent while it is enabled.
There is no setting for this: without it the plugin would not do the one thing
it exists for.

Themes still win. BetterDiscord loads themes after plugin styles, so anything a
theme sets for those surfaces overrides the plugin. The plugin only overrides
Discord's own defaults.

If a theme paints its own background over the image, enable **Override theme
variable** in the plugin settings. The plugin then detects the theme's
background variable and overrides it. That setting is about a theme's
background, not about transparency, and it is off by default.

Text sitting directly on a bright image can be hard to read. **Dimming** in the
settings darkens the image rather than the interface, and starts at `0.3`.

---

## Usage

Open the manager through the button in the Discord toolbar; the window unfolds
from that button.

The header shows the current image and its position. The large play button
pauses and resumes the slideshow, and the ring around it shows the time until
the next image. Next shows the next image now, Shuffle switches between random
and alphabetical order.

The header also holds the eye button for the privacy switch and the camera
button for photo mode.

The toolbar switches the slideshow between all images and favourites, and holds
the category field, the search, the add button, a menu with new category,
opening a category directly, ZIP export and import, the full backup, restoring
an automatic backup,
removing all favourite marks and the storage size, the trophy button with your trophy level,
and the gear that opens the settings view with a Back button.

Categories appear as fanned card stacks that riffle through their images on
hover and lean toward the mouse. Click one to see
the images inside. A dot in the accent colour behind a category name marks the
one the current background belongs to.

Right-clicking any image in Discord offers to add it to the library directly,
as long as **Context menu entry** is enabled in the plugin settings. The same
setting controls the entry in the server menu.

---

## Plugin settings

The gear next to the plugin under Settings → Plugins opens transitions, ambient
effect, slideshow, the stack hover effect, drop area, theme variable, context
menu entry, **Delete database** and **Help and feedback** with the Ko-fi button. It looks
like the settings inside the manager.

---

## Notes on storage

Images without an explicit category go to **Uncategorized**. That category
cannot be deleted - deleting any other category moves its images there instead
of removing them, so it always has to exist.

Images live in IndexedDB under the database name `DynamicBackgrounds`.
Category assignments and favourite marks are stored there too, not in the
exported ZIP - the folder structure in the export preserves your categories, and
"Import ZIP" in the toolbar menu restores them: each top-level folder becomes a
category, files outside any folder go to Uncategorized, and images that are
already there are skipped.

The automatic backup lives in `DynamicBackgrounds-backup` next to the
BetterDiscord plugins folder. It holds each image once plus up to three small
state files, and it can be deleted at any time.

Ember and smoke points, achievement progress, profiles and rules are kept in the
plugin's own data file in the BetterDiscord plugins folder. They are not part of
the ZIP export, only of the full backup.

Uninstalling the plugin does not delete your images. **Delete database** in the
plugin settings removes them if you want a clean slate; the automatic backup is
kept.

---

## Help and feedback

- **Something is broken:** [report a bug](https://github.com/Lewdelle/DynamicBackgrounds/issues/new?template=bug_report.yml) or write to
  [peaches@lewdelle.de](mailto:peaches@lewdelle.de).
- **Ideas, questions and everything else:**
  [suggest an idea](https://github.com/Lewdelle/DynamicBackgrounds/issues/new?template=feature_request.yml) or write to
  [ideas@lewdelle.de](mailto:ideas@lewdelle.de).

The GitHub forms need an account and are public. For anything private, use
e-mail. The same links are in the plugin under **Help and feedback**.

---

## Development

The plugin is a single file with no external dependencies. Edit the numbered
fragments in `src/`, then run `node build.js` to join them into
`DynamicBackgrounds.plugin.js`; BetterDiscord reloads that file when it changes.

ZIP export uses a small built-in writer rather than a library. Since images are
already compressed, entries are stored without deflate - this keeps the file
dependency-free, which BetterDiscord's guidelines require. The import reads the
ZIP's directory itself and unpacks deflated entries with the browser's built-in
`DecompressionStream`.

CSS class names start with `DynamicBackgrounds-`, the plugin's CSS variables
for the background image with `--dynbg-`.

See [CHANGELOG.md](CHANGELOG.md) for the version history.

---

## License

MIT, see [LICENSE](LICENSE).
