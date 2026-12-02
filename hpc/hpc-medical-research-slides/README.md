# Getting Started with HPC in Medical Research — slide source

The half-day HPC workshop, rebuilt with a medical focus in the same look as the
Git workshop (`../../git/version-control-for-researchers-slides/`). It replaces
the Reveal.js deck in `../../clusterintro/`, which is left untouched.

The rendered copy lives as a Claude Slides artifact:

    https://claude.ai/artifact/81X2tSAkHDwZ7tTcz2WJ16

Private, like the Git one. These files are the readable backup. There is no
sync: edit here and republish, or edit on the artifact page and copy back.

## Presenting it locally

    ./present.sh          # serves on :3132 (the Git deck keeps :3131)
    ./present.sh 8080     # another port

Same keys and presenter view as the Git deck (`?` lists them, `P` opens the
presenter window). The presenter's storage keys are `hpcmr-*`, so both decks
can be open on the same site without talking to each other.

## Layout

    project/deck.json          index: title, slide order, sections, typefaces
    project/deck.css           every shared rule; trimmed copy of the Git deck's
    project/slides/<id>.html   one <section> per slide, speaker notes in <aside>
    project/assets/            the images, mapped from /_blob/<id> by blobmap.json

## Structure

66 slides for an NHR audience, one running example throughout: a forecasting
model trained on ICU time series, 5 folds × 3 seeds, sized as an NHR Starter
project. Each part opens with a light divider.

1. **Why a cluster** — the running example, architecture, CLAIX-2023 and
   CLAIX-2025, time to results, memory per machine, medical workloads, access
   for NHR users (JARDS → RegApp invitation → NHR login → HPC service → member add)
2. **Getting in** — the account in the RegApp, logging in with 2FA, login nodes
   on both clusters, ssh config (with connection sharing as a personal tip),
   RegApp SSH keys, VS Code Remote (showLoginTerminal for 2FA)
3. **The command line** — a survival kit
4. **Data and software** — file systems, layout, small files, transfer, groups,
   modules and Python environments per cluster
5. **Running jobs** — SLURM, choosing a cluster, job scripts on c25ms/c25g,
   GPU and multi-GPU jobs, sizing, backfilling, arrays, dependencies,
   reproducible runs, interactive jobs, Jupyter, monitoring, errors, checkpoints
6. **Compute time** — core- and GPU-hours, measuring one run, estimating,
   which NHR project, sizes, applying for Normal, what an application needs,
   the NHR4CES acknowledgement

Then cheat sheet, summary, questions with feedback and website QR codes.

`project/cues.json` holds short cues per slide for the local presenter view.

## Check before each run

Cluster facts were checked against the IT Center help pages, nhr4ces.de and
nhr-verein.de on 2 Dec 2026 (CLAIX-2025 partitions and hardware, NHR access and
project types, the NHR4CES acknowledgement), plus:
quotas (250 GB / 250 GB / 1 TB), node counts, partitions (c23ms, c23g), the
Python module plus venv (no conda module; Miniforge in $HOME if conda),
SSH keys via the RegApp with password + 2FA every 10 hours, GPU-hours billed
separately from core-hours, project limits (RWTH Small: no new ML projects
since Aug 2026, WestAI 10k GPU-h; NHR Normal up to 20 Mio core-h), the
JupyterHub URL, and access to project storage ending 8 months after a
project. These change often; recheck them before each run.

The feedback QR points to https://deastiny.uber.space/feedback-hpc/, a copy
of the Git workshop form with HPC questions, writing to its own file next to
the Git one.
