# Version Control for Researchers — slide source

The source for the Claude Slides version of the Git workshop. The canonical,
rendered copy lives as a Claude artifact:

    https://claude.ai/artifact/N9M5xd7JXbm45jkkbWoeGq

That artifact is private. The link does nothing for anyone it has not been
shared with, so it is safe to keep here, but it is also not a backup you can
read without an account — these files are.

This is **not** the Slidev deck, which still lives in
`../version-control-for-researchers/` but no longer ships. `deploy.sh` copies
this folder, as committed, to `/version-control-for-researchers/` on the site,
so <https://www.richardpolzin.com/version-control-for-researchers/> is this
deck, presenter view included.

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

22 slides, straight through, no dividers and no timings on the slides:

1. **Why version control** — the filename mess, key concepts, setup, the basic
   workflow, a worked example
2. **Branching and merging** — the idea, the commands, undoing things, merge
   conflicts, remotes, where to host
3. **Research practice** — best practices, keeping data out of the repo, Zenodo
   and DOIs, common pitfalls
4. **AI and LLM work** — reviewing what an assistant wrote, what a reproducible
   LLM result needs, the pitfalls specific to prompts and keys

Then a summary and a questions slide. Speaker notes carry the teaching cues —
what to emphasise, what to demonstrate live, what people usually push back on.

The wording follows the original Slidev deck in
`../version-control-for-researchers`: **bold label:** then explanation, with
the same emoji and the same titles wherever a slide corresponds to one there.
