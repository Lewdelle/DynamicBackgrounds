# Changelog

All notable changes to this project are documented here.

Version numbers are X.Y.Z, and the largest change since the last release
decides:

- **X** - complete rework, or you have to set something up again.
- **Y** - something new or changed.
- **Z** - only fixes, including typos, internal cleanup and adjustments to a
  new version of Discord or BetterDiscord.

Each release raises one number, and the numbers after it go back to 0.

---

## 5.5.1

### Fixes

- Image badges and details stay hidden while you rename an image.
- Primary backup and profile buttons follow your background colour.
- The disabled Create button stays readable.
- The manager says when no background is playing.
- Backup messages use clear icons and explain the file size limit.
- The profile menu shows which profiles have scheduled start times.
- Profile fields show a clear focus ring and the time ribbon works in high contrast.
- Rule warnings use the same amber as backup warnings.
- The rule picker names what you can search and clears the query without closing.

---

## 5.5.0

### Features

- Search your images by name and category.
- Give every image its own name. Right-click it and choose **Rename…**.
- Set the focus point and dimming of each image under **Focus and dimming…**,
  so the important part stays visible in any window shape.
- **Auto-dim bright images** darkens only bright images a little more. It is off
  until you switch it on.
- **Full backup** saves images, categories, settings, profiles, rules, ember and
  smoke points and achievements in one file. It can be restored into a plugin
  that has no images yet. Private images are in the file unencrypted.
- Profiles keep several looks and slideshows ready to switch in the manager.
- Clock time rules start a profile, category or image at up to four times of day.
- Server rules give a server its own profile, category or image. Assign them in
  the manager or by right-clicking the server icon.
- The **Why this image** line in the manager tells you what picked the current
  background.
- A **Support on Ko-fi** button under **Help and feedback**.

### Changes

- Shuffle shows every image once before one repeats, also across restarts.
- Images are converted to WebP only when that makes them smaller.
- Accent colours follow the larger areas of your image, and dark ones are
  lightened so they stay visible.
- The manager header shows the new Lewdelle logo.
- A downloaded update is checked before it replaces the plugin.

### Fixes

- Animated WebP, PNG and AVIF images keep their animation when you add them.
- ZIP import compares the image content, so it no longer skips different images
  of the same size.
- The image menu reopens properly after you move an image to another category.

---

## 5.4.1

### Fixed

- Help and feedback showed outdated email addresses. Bug reports now go to
  peaches@lewdelle.de, ideas and feedback to ideas@lewdelle.de.

## 5.4.0

### Changed

- Patch notes are grouped into features, changes and fixes, each with its own
  icon and colour.
- The patch notes window has a dark look with a cyan to magenta border.

### Fixed

- The patch notes window is readable in light mode with Lewdelle Theme.

---

## 5.3.0

- New: Patch notes window, opens once after an update, also under Settings >
  Help and feedback

---

## 5.2.0

### Changed

- New look for the manager: bite cut corners, a cyan to magenta border on
  everything selected or running, and the Lewdelle logo in the header. The
  buttons still take their colour from the current image.
- The name of the open category is shown in the bar.

---

## 5.1.0

### Added

- **Help and feedback** at the end of the settings, in the manager and in
  BetterDiscord. Two rows, one for bugs and one for ideas, each open a GitHub
  form or an e-mail with the plugin version filled in, or copy the address.
- The author name in the plugin list links to the GitHub profile.

---

## 5.0.0

A major rewrite: large parts of the plugin have been written from scratch, and
the whole code has been cleaned up and restructured. Your images, categories,
favorites and settings are kept.

### Changed

- **Settings page in BetterDiscord** uses the same rows as the settings inside
  the manager.
- **New icons** for the toolbar button and the context menu entry.
- **CSS variables renamed.** The prefix `--BgManager-` is now `--dynbg-`:
  `--dynbg-ambient-factor`, `--dynbg-blur`, `--dynbg-contrast`,
  `--dynbg-dimming`, `--dynbg-filter`, `--dynbg-grayscale`,
  `--dynbg-parallax`, `--dynbg-position-x`, `--dynbg-position-y`,
  `--dynbg-saturation`, `--dynbg-transition-duration`. If you use one of the
  old names in your own CSS, change it there. Class names are unchanged.
- Images added several at once are processed one after another, in order, with
  one summary message.
- Saved images get a readable file name, and a failed save is reported.

### Improved

- The toolbar button works with the keyboard and screen readers.
- More SVG and AVIF files are recognized.
- The stacking animations of the categories run more smoothly.
- Changing one image only redraws the affected tiles.
- The file dialog lists the formats in alphabetical order. It now also offers
  `.jif`, `.pjpeg` and `.pjp` files.
- The delete button on a tile uses the same red as the delete entry in the
  manager menu.
- SVG and ICO images are labelled "SVG" and "ICO" on their tile.
- The fade at the top and bottom of the image grid is slightly longer.
- With "Shuffle", every other image is equally likely, and the same image is
  never picked twice in a row.

### Fixed

- Slide transitions no longer show an empty strip; the old image leaves opposite the new one.
- Very long slideshow intervals (more than about 24 days) no longer change the
  image continuously.
- A category that has just been hidden can no longer leave its image in the
  theme variable or the accent colors when Discord redraws.
- A deleted current background no longer comes back after Discord redraws.
- With "Override theme variable", two quick changes can no longer leave
  the older image in place.
- A theme stylesheet that cannot be read no longer stops the plugin from
  starting.
- Disabling the plugin while it is still loading leaves nothing behind.
- If the plugin fails to start, it still checks once for a fixed version.
- The slideshow interval field in the manager no longer shortens or rounds a
  stored value. Manager and BetterDiscord settings accept the same range.
