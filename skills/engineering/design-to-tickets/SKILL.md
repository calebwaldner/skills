---
name: design-to-tickets
description: Carry a design into the spec and tickets that build it. Use when writing a spec or splitting it into tickets from a design or prototype, or when a design changes after its tickets exist.
argument-hint: "<spec or ticket> [the design's ticket, link or file, if the spec doesn't name it]"
---

# Design to Tickets

Each ticket gets built in a fresh session that knows only what the ticket says. If the ticket doesn't carry the design, its builder never learns there is one and makes up a layout. A link alone doesn't fix that: `gh issue view` gives an agent a picture's caption and URL, never the picture. So this skill **equips** each ticket. A builder holding that ticket and nothing else will open the design, build from the parts we already have, and check the result against the pictures.

## Ours first, then the design

Prototypes are usually made by AI, outside the codebase, without our component library or the features we have already built. When a prototype's table or searchable picker looks different from ours, nobody asked for a new one; the tool couldn't see ours. Built as drawn, every prototype adds one more version of a thing we already have. So a picture gets translated, by splitting it in two:

- **Ours decides what the parts are made of and how they work**: our component library first, then the patterns our earlier features set, used as they are.
- **The design decides everything else**: what is on the page, where it sits, its order, wording, icons and states. Where we have no part that fits, it decides that too, as close to the picture as possible.

**Ours means the current library.** A codebase can also hold an outdated one that is still in use on older screens. An outdated part is never a match, however well it fits, because each new use makes it harder to retire. In Stratus:

- **Current**: composable components in the shadcn style, many of them built on Reka. They have no prefix (`Button`, `Select`) and live in `components/ui`, with shared ones built from them in `components/common`. An `X` prefix (`XButton`) marks a ready-made composition of them, and is current too.
- **Outdated**: every `Base`, `U` and `Ui` prefix, everything in `components/base` except `SvgIcon`, and anything styled with `tw:` classes.

The exception to "ours first" is a design whose purpose is to change one of our components. There the design wins: the ticket says so under "Follow the pictures for", and names the shared component to update.

## How far to run

- **With `/to-spec`**: steps 1 to 3 before the spec is written, then put the spec section from the templates in it.
- **With `/to-tickets`**: steps 1 to 4 before proposing the breakdown, because the answers can change the slices. Steps 5 and 6 once the tickets are published.
- **On tickets that already exist**, because they were never equipped or the design has a new version: every step.

When asked for only some of the tickets, open and compare only the pictures of what those build, and have the spec section name the parts that were compared.

## Steps

### 1. Gather

Read the design's ticket, the spec and the tickets under it, comments included. The design is usually numbered, captioned screenshots from `/recon` beside the prototype's files, but it can be a Figma link or pasted screenshots.

If there is a prototype and no pictures, ask the user to run `/recon <ticket>` first; only they can start it. A builder needs pictures it can open and compare with. If they would rather go on without, the tickets carry the prototype's file or link and name the screens and states to open.

Keep notes in `/tmp/design-to-tickets-<spec number>/notes.md`, starting with a line per picture: number, caption, link, and the newer picture that replaces it, if one does ("Newer than 02"). Only **current** pictures, the ones nothing replaces, go any further. Note the browser width each layout was drawn at, too. A 2x screenshot's file is twice as wide as that.

Done when every picture of the design has its line.

### 2. Look

Download the current pictures and open every one. A caption says what a picture is about; only the picture shows what else is there, and what isn't. Add to each picture's line the parts it shows. Search the prototype's readable source (`.dc.html` in a Claude Design project) for what a still can't show: exact wording, sizes, hover states, and controls that do nothing when clicked.

A large set won't fit in one sitting. Go area by area: open an area's pictures, take it through steps 3 and 4, write the findings and questions in the notes, then open the next. Contact sheets save reading, as long as you open the full picture wherever a detail is too small to judge.

Done when every current picture has been opened and its line names its parts.

### 3. Reconcile

Compare the text of the spec and tickets with the pictures, in both directions: what the text adds, moves, rewords or drops, and what the pictures show that the text doesn't mention. Each difference is one of four:

- **As drawn**: the pictures show it, the text is silent, and a ticket clearly builds that part. The design stands.
- **Ours**: our component or pattern in place of a drawn one, sitting where the drawn one sat. The rule above covers it.
- **On purpose**: the user decided it, and you can point to where: this conversation, a ticket comment, or a list of differences the spec already has. It goes on the spec's list.
- **A question**: everything else. That includes a part no ticket builds, and a part of ours that would change the layout around it, such as a list that floats where the design opens it in place.

A line in the rest of the spec doesn't count as a decision, because the spec is what is being checked. A line that quietly goes against the design is how a builder ends up building something nobody chose.

Ask all the questions together once the last area is compared, each with its picture number and your recommendation. An answer moves the difference to "on purpose", or corrects the spec and the tickets to match the design.

Done when no question is left open.

### 4. Match

For every part the tickets will build, find what we already have. Include the states no picture shows, such as loading and errors; those follow our patterns too. Start with the repo's own component library skill or doc (in Stratus, `contractors-cloud-spa/.claude/skills/ui-components/SKILL.md`; it still calls the `U` components preferred, and the list above overrules that), then look through the library itself and the features built most recently. Search by what a part does, since the prototype's name and look for it won't match ours. When several current ones fit, take the one our most recent builds use.

Give each part one of:

- **A component**, by name, with a feature that already uses it this way.
- **A pattern**: the earlier feature to copy, for things bigger than a component, such as a page frame, a filter bar or a delete confirmation.
- **New**: nothing current fits, and the notes say what you looked at. It gets built the way the current library is: in Stratus, a composable component made from the shadcn and Reka one, or our own composable component where they have none. When several tickets need the same new part, the first one to be built makes it shared, and the others name it as theirs to reuse. Separate sessions would otherwise each make their own.

A part that exists only in the outdated library is new. The ticket may name the outdated one as a reference for how it works.

Done when every part in the notes has its match.

### 5. Equip

Write the ticket sections below into every ticket that builds UI, and the spec section into the spec.

- **Pictures**: a ticket gets the smallest set of current pictures that shows every part and state it builds. Whole-page pictures show nearly everything, so one or two are enough. One picture can go to several tickets. When a picture is right about this ticket's part and out of date around it, the ticket says which part to use it for.
- **Different on purpose**: the items on the spec's list that touch this ticket, plus whatever its pictures show that another ticket builds, naming that ticket.
- **One voice**: replace older lines about the design, such as "where it differs from the prototype, the spec wins", and older picture blocks. Two instructions that disagree leave the builder to pick. First move anything in them that isn't about the design, such as a branch rule, to the ticket's notes. A list of differences the spec already has moves into the new section.
- **Whole-feature check**: if the last ticket checks the finished feature, it compares the whole feature with every current picture on the design's ticket.
- **Closed tickets** stay as they are. Report the ones the design has moved past.

Others may be editing. Read each body again right before writing it, save that copy in the work folder, and change only what the design touches, so ticked boxes and other people's edits survive. Generate the bodies with a script that copies captions and links from the design's ticket; retyped links break.

Done when every open UI ticket has its sections, and every current picture is in a ticket or on a list for your report.

### 6. Verify

Read the tickets back from the tracker and check each one:

- Its own download command, run as written, gives one file per picture, and `file` calls each an image.
- Compared with the saved copy, only the design's lines and the corrections from step 3 changed.
- Both design criteria are among its acceptance criteria.

Done when all three hold for every ticket.

Reply with the tickets you equipped, the spec's list of differences, the parts marked new, the pictures no ticket uses, and any closed ticket the design has moved past.

## Templates

### In each ticket

The Design section goes between "What to build" and "Acceptance criteria", and Pictures goes last. Under "Parent", point to the spec for how it behaves and to the Design section for how it looks. Leave the pictures unfolded. Fill in every `<…>`, and keep the rest word for word, so every builder gets the same rules. Drop the words about an outdated library where the codebase has none.

````markdown
## Design

**Build this to match the pictures at the end of this ticket.** Reading the ticket shows you only their captions, and the captions leave things out. Download the pictures and open every one before you write any UI:

```sh
N=<this ticket's number>; OUT=/tmp/design-$N; mkdir -p "$OUT"
gh issue view $N -R <owner>/<repo> --json body --jq .body \
  | grep -oE '!\[[^]]+\]\([^)]+\)' | sed -E 's/^!\[(.*)\]\((.*)\)$/\1 \2/' \
  | while read -r name url; do curl -sL -H "Authorization: token $(gh auth token)" "$url" -o "$OUT/$name.png"; done
curl -sL -H "Authorization: token $(gh auth token)" <link to the prototype's files> -o "$OUT/source.zip"
unzip -qo "$OUT/source.zip" -d "$OUT/source"
```

`source/<path to the readable source>` is the prototype's HTML. Search it for exact wording, order, sizes and hover states that a picture does not show.

The prototype was made outside this codebase, without our component library or the features we have already built. Translate it:

1. **Use what we already have.** Where one of our components, or a pattern from an earlier feature, does the job, use it as it is, even if the picture looks a little different. That difference is not a request for a new component or a restyled one. If ours lacks something this ticket needs, extend it without changing the screens that already use it. Our components are <the current library: its style, folders and naming>. <The outdated library: its prefixes and folders, with any exceptions> is outdated: build nothing new with it, even where it fits. Read <path to the repo's component library skill or doc> before you write UI.
2. **Follow the design for the rest**: what is on the page, where it sits, its order, wording, icons and states. Where we have nothing that fits, build it as close to the picture as you can, as <the kind of component the current library is made of>.
3. **Ask <the user's name> before you add, move or leave out anything** that is not under "Different on purpose", or when the design cannot work. Parts of a picture that this ticket does not mention belong to other tickets.
4. **Compare before you finish.** Open the built page at the width the design was drawn for (<browser width of each layout, such as 1440 px, and 390 px for the phone pictures>) and check it against each one, side by side. Report every difference.

**Use ours for:**

- <part in the picture>: `<Component>`, as in <feature that uses it this way>
- <part in the picture>: the same way <earlier feature> does it

**Follow the pictures for:**

- <part this ticket builds, with its picture number>
- <part that is new to us: what it looks like, and which other tickets will reuse it>

**Different on purpose:**

- <what differs from which picture, and why, or which ticket builds it>
````

```markdown
- [ ] Every part under "Use ours for" is built with what is named there. Nothing new repeats a component we have, and nothing new uses the outdated library.
- [ ] The built page has been compared with every picture below. The only differences are our own components and patterns, and the ones under "Different on purpose".
```

```markdown
## Pictures

The full set is on <the design's ticket>.

**<number>.** <caption>

![<number>-<name>](<link>)
```

### In the spec

Put it before the implementation decisions.

```markdown
## Following the design

The design is on <the design's ticket>; "picture N" is a numbered screenshot there. Build to match it, using our own components and established patterns wherever we have them. The list below is the only place this spec departs from the design. If another line here goes against a picture and is not on the list, that line is a mistake: ask <the user's name>.

**Different on purpose:**

- <what differs from which picture, and why>
```
