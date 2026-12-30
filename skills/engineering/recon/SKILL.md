---
name: recon
description: Screenshot the design work in a prototype, state by state, and post the captioned set to its ticket as visual context for later planning and build work.
disable-model-invocation: true
argument-hint: "<destination ticket> [path to the design, if it isn't attached to the ticket] [notes: what to skip, what not to miss]"
---

# Recon

**Recon** a design: scout every state of the design work in an HTML prototype, photograph each one, and post the set to the destination ticket. Later agents plan and build from these pictures without opening the prototype, so a state you miss is a state they never learn about.

The ticket receives captioned screenshots and nothing else. Whatever else you learn (dead buttons, contradictions, open questions, behavior a still can't show) goes in your reply to the user.

The user may add notes, such as "no mobile screenshots" or "don't miss the settings screen behind the gear icon". A note outranks anything below that it conflicts with.

## Subject and backdrop

A clickable prototype mocks up the app around the design so that it feels real. Sort what you see into two kinds:

- **Subject**: the design work, what the ticket is asking someone to build or change. Every distinct state of it gets a shot.
- **Backdrop**: the mocked app around it, such as the site header, the main navigation, or the page a new panel opens over. It shows up behind the subject in the whole-page shots and gets no shot of its own.

The prototype won't label them, so take your best guess. The ticket's title and text name the subject. Backdrop tends to look like the app as it is today, to stay the same from state to state, and to have controls that do nothing. A piece of backdrop that the design changes, such as a new button in the existing header, is subject.

Within the subject, a shot earns its place by showing something the other shots don't. Small parts that are already readable in a wider shot are covered by it.

## 1. Stage

Make a work folder, `/tmp/recon-<issue number>/`, and put the design alone in its `design/` subfolder. Take it from the path the user gave, or else download the ticket's attachments:

`curl -sL -H "Authorization: token $(gh auth token)" <attachment url> -o <file>`

A ticket often carries one design twice, as a standalone `.html` and as a project `.zip`. Confirm they match, then work from the project: its `.dc.html` is readable source, while the standalone packs the same source as a JSON string in `<script type="__bundler/template">`.

If the ticket already shows screenshots of this design, ask the user whether to replace them before going further.

Done when the design is staged and you know which file opens it.

## 2. Scout

Read the prototype's source, all of it, markup and script. The screen shows you only the states you think to look for; the source lists them. Write `inventory.md` in the work folder. Open it with your call on what is subject and what is backdrop, then give each state of the subject a line, hunting through:

- every conditional block and every value the state object can hold
- every handler, including keyboard, drag, and hidden triggers such as a typed keyword that switches the view
- every hover, focus, selected, disabled and dragging style
- empty, loading, in-progress, error, success, limit-reached and long-text cases
- every menu, dialog, tooltip, toast, tab and secondary screen, opened

Give each line the shot that will cover it, or the reason it needs none (`dead: the button has no handler`, `same as <shot>`, `readable in <shot>`). States multiply: photograph each distinct state once, and a combination only when it looks different from its parts.

Done when every conditional and every handler in the source is either in the inventory or part of the backdrop, and every note from the user is reflected in it.

## 3. Shoot

Write the plan as `shots.mjs` in the work folder. It is the one source for order, captions and capture steps; the format and the capture helpers are documented at the top of [`scripts/shoot.mjs`](scripts/shoot.mjs), so read that header first. Then run:

`node <this skill>/scripts/shoot.mjs /tmp/recon-<n> [name regex, to retake some]`

- **Order** as a person would explore: the whole page first, then area by area, each area from its resting state to its deepest one.
- **Frame** the whole page when the state changes the page, and crop to the panel or dialog when the state lives inside it, so its text is readable.
- **Size** to the width the design was drawn for. Add a mobile pass only when the source has a separate mobile layout.
- **Caption** in one or two plain sentences that say, as fact, what is happening in the picture. Name the state, and how it was reached when the picture doesn't show that. Use the design's own labels, and claim only what the source or the picture proves. A caption describes the design and leaves how to build it to the reader. The register to match:
  - "New Album form, opened from the folder-plus icon."
  - "Album list scrolled to the end. The pinned rows stay put."
  - "Dragging between photos to reorder. The green line marks where the photo will land."

Done when every shot in the plan reports `ok`.

## 4. Inspect

The run also writes contact sheets to `sheets/`, each picture beside its caption. Look at every sheet, and open the full image wherever a detail is too small to judge. `ok` means only that a file was saved. The usual faults are a leftover hover or scroll position, a toast or animation caught half way, a missing image or font, a crop that cuts off a menu, and two shots that look the same because a click did nothing. Fix the plan and retake.

Done when you have seen every picture show what its caption says, and every inventory line has its shot or its reason.

## 5. Publish

`node <this skill>/scripts/publish.mjs /tmp/recon-<n> <issue url>`

It adds a collapsed "Design screenshots" section to the end of the ticket's description, keeps everything already there, and downloads each image back to check it. `--dry-run` writes the section to `section.md` without posting. `--replace` swaps out the section an earlier recon posted, and is also how to recover from a run that failed part way. It recognizes only its own section; screenshots added any other way stay where they are.

Done when it prints `VERIFIED`.

Reply with the ticket link, the number of shots by area, what you treated as backdrop (marking the calls you were unsure of, so the user can correct them), any inventory line you could not capture and why, and what you noticed about the design along the way.
