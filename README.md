# Your Personal Portfolio

A one-screen interactive portfolio inspired by the reference site: giant frosted-glass
name ("SATHWIK"), Sathwik's illustrated mascot that leans toward your cursor, a
hand-drawn hover menu, project logo bursts, day/night sky, and pop sounds
— all in vanilla HTML/CSS/JS (no build step).

## Run it

```powershell
cd "D:\Personal Portfolio"
npx --yes serve . -l 5173
# then open http://localhost:5173
```

(Or install the VS Code "Live Server" extension → right-click `index.html` → *Open with Live Server*.
Plain double-clicking `index.html` also works, but ES modules prefer being served over http.)

Or just open `index.html` in a browser (music generation and clipboard work best over `http://localhost`).

## Deploy (free, 1 minute)

1. Go to [vercel.com](https://vercel.com) → sign up free → **Add New → Project**.
2. Drag the `D:\Personal Portfolio` folder onto it (or push to GitHub and import).
3. Deploy. You get a public URL like `your-portfolio.vercel.app`.

---

## ★ WHAT I NEED FROM YOU — and exactly where to get each thing

Almost everything goes into **one file: `js/config.js`** (marked with `← REPLACE` comments),
or as files dropped into the folders below. Send me items by pasting text in chat
or by putting files in the folder and telling me the filename.

### 1. Your name (2 spellings)
- **Brand name** — shown in the top pill (e.g. `Ronit`).
- **Giant background word** — the huge letters (e.g. `YOURNAME`; can be a nickname/handle).
- **Where:** just type them in chat. → goes in `SITE` in `js/config.js`.

### 2. A photo / drawing of YOU for the mascot (most important visual)
Best result: a chest-up image with a **transparent background**, front-facing, smiling.
How to make one from a normal photo:
1. Take/select a clear, front-facing photo (good light, plain background helps).
2. Go to [remove.bg](https://www.remove.bg) → upload the photo → download the PNG
   (free preview is fine to start; the paid HD download is optional).
   *Alternatives: [photopea.com](https://www.photopea.com) (free Photoshop in browser →
   Select Subject → erase background → export PNG), or ask me and I'll cut it out for you
   if you send the raw photo.*
3. Save it as **`assets/mascot/me.png`** and tell me. I'll set `MASCOT_IMAGE` in config.

Optional upgrade later — **head-turning sprite sheet**: the same cut-out pose drawn/photographed
looking left / centre / right (3 images in a row) or a 3×3 grid of head directions.
If you can generate cartoon versions of yourself (any AI image tool), send those too and
I'll wire up head-tracking + the look picker with real images.

Also useful: **2–3 "looks"** (e.g. normal, sunglasses, cap) — same pose, different accessory.
Each becomes a picker entry with its own background font.

### 3. About text + email
- 1–2 sentences: who you are + what you make/do. (Draft it yourself, or give me facts and I'll polish it.)
- Your public email shown on the Contact panel (click-to-copy built in, plus a
  transparent glass **Email me** button that opens Gmail compose pre-addressed to it).
- **Where:** paste in chat. → `ABOUT` / `CONTACT` in `js/config.js`.

### 4. WhatsApp — removed (done)
The WhatsApp button was removed from the top nav and the hover menu, per
request — this is a personal portfolio (Projects / About / Contact only).

### 5. Your projects (name, link, logo, one-liner)
For each project: **name**, **live URL**, **one-line description**, and a **logo** if you have one.
Where to get a project logo/favicon:
- Open your live project site → the little icon in the browser tab *is* its favicon:
  right-click tab → or view-source and look for `rel="icon"` → download that file.
  (Or: `yoursite.com/favicon.ico` — type that in the address bar and save the page.)
- Or find the project's logo in its GitHub repo (`public/`, `assets/`, `src/assets/` folders).
- No logo? No problem — I'll use a coloured initials chip (already coded).
Save logos as **`assets/projects/<name>.svg|png`** and tell me. → `PROJECTS` in `js/config.js`.

### 6. Music — removed (done)
The drag-the-needle gramophone and all background music were removed, per request.
Small UI pop sounds remain (mute toggle in the nav pill); say the word if you want those gone too.

### 7. Colours / background (optional — skip = keep the reference vibe)
Tell me if you want different colours than navy-night/blue-day. For a custom painted
background later you'd provide/commission a wide landscape image (e.g. search
[unsplash.com](https://unsplash.com/s/photos/night-countryside) for free photos) —
I'll layer sun/moon/stars over it like the original.

---

## File map

```
index.html            the one screen
css/style.css         UI: nav, glass name, mascot, bursts, picker, panels, mobile
css/sky.css           day/night worlds, moon/sun, hills, sunset/sunrise
css/projects.css      project backdrop worlds + card
js/config.js          ★ EDIT ME — your name, about, email, socials, projects, looks, music
js/main.js            layout, modes, hover menu, picker, day-night wiring
js/sound.js           pop/tick/click UI sounds (Web Audio)
assets/mascot/me.png  Sathwik's mascot (processed from images/good1.png — originally transparent;
                      assets/mascot/me-good-cutout.png is the good.png experiment, kept as alternate)
assets/projects/      ← drop project logos here (when projects are added)
images/               original artwork (good.png white-bg, good1.png transparent)
```

## Interactions cheat-sheet
- **Hover the mascot** → hand-drawn menu (About/Projects/Contact). Click mascot = poke. **Esc** closes panels/menus.
- **Click the moon/sun** (or pill icon) → sunset/sunrise day-night switch (remembered).
- **Left wheel:** scroll/click thumbnails to switch looks (font + mascot change).
- Everything works with keyboard + touch; mobile layout is fully responsive.
