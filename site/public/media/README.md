# Landing page media

Images and demo videos of the landing pages `/de` and `/en` (`site/landing.mjs`). The build
looks files up by name: drop a file in with the right name and the next build uses it. A wrong
size or a half-finished set fails the build and names the file.

## Names

`<name>-<locale>-<width>[-dark].<ext>`, with

- `name`: `hero` (a still), or a demo slot: `add-tick`, `household-sync`, `mcp-chat`, `voice-add`;
- `locale`: `de` or `en` (each language has its own on-screen words);
- `width`: `wide` (shown from 601 px viewport width) or `compact` (up to 600 px);
- `-dark`: optional, the poster for `prefers-color-scheme: dark`. Without it dark mode shows the
  light poster.

## Posters (required for every name, both locales)

| File | Shape | Size | Notes |
| --- | --- | --- | --- |
| `hero-<locale>-wide[-dark].webp` | free | 1000 × 1080 | Current app still in the download section at launch |
| `hero-<locale>-compact[-dark].webp` | free | 716 × 800 | Phone column, full block width |
| `<slot>-<locale>-wide[-dark].webp` | 16:9 (checked) | 1152 × 648 | Wide recording poster |
| `<slot>-<locale>-compact[-dark].webp` | 4:5 (checked) | 716 × 896 | Phone recording poster |

WebP only, at twice the shown size, under 120 KB each. The hero is a still of `site/scenes/hero.html`
around a capture of the real app (`site/scenes/capture-hero.sh`); the demo slots' posters are frames of their
videos (see the Market shot list in `marketing/videos/MARKET.md`). A demo slot's
poster stays the reduced-motion and before-play picture once its video exists: replace it with a
calm frame of the video (the beat that tells the story alone), same names and shapes.

## Demo videos (job 54)

A slot shows a video once all four files and its captions are here; until then it shows the
poster. Some but not all of them fail the build.

| File | Format |
| --- | --- |
| `<slot>-<locale>-wide.webm` | 1920 × 1080 (16:9), VP9, 30 fps, no audio track |
| `<slot>-<locale>-wide.mp4` | 1920 × 1080, H.264 `yuv420p`, `+faststart`, 30 fps, no audio |
| `<slot>-<locale>-compact.webm` | 1080 × 1350 (4:5), VP9, no audio |
| `<slot>-<locale>-compact.mp4` | 1080 × 1350, H.264 `yuv420p`, `+faststart`, no audio |
| `<slot>-<locale>.vtt` | WebVTT captions shared by both widths. Missing cues fail the build. |

Silent loops of 10 to 16 s with identical first and last source frames. The Market cuts are
under 900 KB per video file. The
page plays a video muted and looped, only while half of it is in view and the visitor has not
asked for reduced motion (`site/public/demo.js`); it loads nothing before that (`preload="none"`).
With reduced motion the poster shows with a play button.

Every slot also has a text alternative in `site/content/landing/copy.yml` (`demo.<slot>`): rewrite
it to say what the video shows, and list the change in `site/COPY_NEEDED.md`
(`node site/scripts/copy-needed.mjs`).

| Slot | Story | Play control on wide screens |
| --- | --- | --- |
| `add-tick` | Select Honey, tick it off and see Undo | Bottom right |
| `household-sync` | Anna adds oat milk and Jonas checks it off for both | Top right |
| `mcp-chat` | A connected assistant adds grandma's lasagna ingredients, then makes a party list and returns an invite link | Bottom right |
| `voice-add` | Dictate milk, eggs and butter and see three separate rows | Bottom right |

Every compact cut reserves the top right for playback. Keep both layouts on the same timeline.
The player changes files on rotation and preserves the playhead.

Siri, Alexa and Google Assistant have no slot (Peter, 2026-10-31: no videos for them for now; job
150 kept it so).
