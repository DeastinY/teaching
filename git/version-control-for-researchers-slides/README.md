# Version Control for Researchers — slide source

The source for the Claude Slides version of the Git workshop. The canonical,
rendered copy lives as a Claude artifact:

    https://claude.ai/artifact/N9M5xd7JXbm45jkkbWoeGq

That artifact is private. The link does nothing for anyone it has not been
shared with, so it is safe to keep here, but it is also not a backup you can
read without an account — these files are.

This is **not** the Slidev deck. That one still lives in
`../version-control-for-researchers/` and is what `deploy.sh` builds and ships
to `/version-control-for-researchers/` on the site. Nothing in this folder is
published: `deploy.sh` lists `git` in `NOT_PUBLISHED`.

## Presenting it locally

    ./present.sh          # serves on :3131
    ./present.sh 8080     # another port

Then open <http://localhost:3131/>. It must be served over http — opening
`index.html` from disk will not work, because the browser blocks the fetches.

There is no build step. `index.html` reads `project/deck.json` and the slide
files at run time, so editing a slide and reloading is enough.

| Key | |
| --- | --- |
| `→` `Space` `J` | Next reveal, then next slide |
| `←` `K` | Back a step |
| `↓` `↑` | Skip a whole slide, reveals and all |
| `Home` `End` | First, last |
| digits then `Enter` | Jump to a slide number |
| `O` | Overview of every slide, click to jump |
| `S` | Speaker notes for this slide |
| `F` | Full screen |
| `?` | Key list |

Reveals step one click at a time, arrival animations replay on every entry,
and `data-transition` on the slide being left is honoured. The one thing it
cannot draw: `<x-shape>` arrows and `<x-icon>` icons are custom elements only
the published renderer knows, so they appear as plain blocks.

For a faithful offline copy — to present from with no server, or to hand out —
export PDF or PPTX from the artifact page's Share menu instead.

### A note on fidelity

`present.css` carries a "renderer baseline" block written with **bare**
element selectors (`h1`, `h2`, `h3`, `section`). That is deliberate:
`project/deck.css` loads after it and must win, exactly as it wins over the
real renderer's defaults. Scoping those rules to `#stage` raises their
specificity above deck.css and silently resizes every heading — which makes
slides measure taller than they are and card titles wrap. Two other details
matter for the same reason: the stage inherits `line-height: 1.2`, the
renderer's baseline, and it must stay `content-box`.

## Layout

    project/deck.json          index: title, slide order, sections, typefaces
    project/deck.css           every shared rule and colour variable
    project/slides/<id>.html   one <section> per slide, id matches the filename

A slide file holds exactly one `<section>`, nothing around it. The last child is
an `<aside>` of speaker notes. Slide order comes from `order` in `deck.json`, not
from the filenames.

To change the deck, edit here and republish to the artifact, or edit on the
artifact page and copy back. There is no sync — whichever you edit, the other
goes stale.

## Structure

Four cumulative blocks, so the same deck runs at several lengths. Every content
slide is marked with its part along the bottom edge, and each block ends on a
recap or a lab rather than mid-topic.

| Part | Slides | Block | Running total |
| ---- | ------ | ----- | ------------- |
| 1 · The Core | 4–11 | 29 min | 30 min |
| 2 · Branching & Collaboration | 13–19 | 31 min | 60 min |
| 3 · Research Practice | 21–25 | 27 min | 90 min |
| 4 · AI-Assisted and LLM Work | 27–29 | 15 min | 105 min |

Plus cover, the timing map, three part dividers, a summary and a questions
slide. The three-part run is 89 minutes with the summary; the full run is 104.
Per-slide time budgets and cuts-if-short are in the speaker notes.

Part 4 depends only on Part 1 and the `.gitignore` material, not on the
branching detail, so it can follow a 60-minute run as a shorter "Git and AI"
version.
