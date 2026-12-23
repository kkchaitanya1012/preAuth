---
name: Pre-Auth
description: A line map of everything between you and a working Connect button
---

<!-- SEED: established with the user before implementation; re-run /impeccable document once there's code to capture the actual tokens and components. -->

# Design System: Pre-Auth

## Overview

**Creative North Star: "The Line Map"**

A transit map takes a messy city and answers one question: how do I get there, and where do I change? Pre-Auth does the same for app access. The route runs from an idea to a working Connect button. Steps are stations, approval gates are interchanges, and the line shows who is travelling: the agent, or you.

The map is structure, not costume. It governs the process canvas, the live run and the way colour carries meaning. Everything else, such as forms, buttons, dialogs and links, behaves like a familiar, well-made developer tool. No tickets, trains, station names or travel puns in the copy.

The scene that sets the theme: a developer at a desk, editor and docs already open, checking one more tab before committing to an integration. Dark, quiet and quick to scan. Dark only in v1, using semantic tokens so a light theme can follow.

**Key Characteristics:**
- Verdict readable before anything else
- Thick, flat, confident lines on a charcoal ground
- One meaning per colour
- Dense but calm; structure comes from alignment, not boxes
- Motion only when something has changed

**Provisional values.** Hex values, sizes and font names below are starting points. Contrast was calculated for the colours; nothing has been seen in a browser.

## Colors

A restrained palette: cool charcoal neutrals, one line colour, and three verdict colours that appear nowhere else.

### Primary
- **Agent Blue** (#4DA3FF): the Agent line, its stations, and the active stage of a live run. Never for links, buttons or decoration.

### Secondary
Verdicts only:
- **Clear Green** (#4CC38A): Easy
- **Signal Amber** (#F2B33D): Review needed
- **Stop Coral** (#FF7A6B): Blocked, and errors
- Unknown uses Muted Text with a dashed outline. It is a real answer, not a disabled state.

### Neutral
- **Night Charcoal** (#14171A): page ground
- **Platform** (#1C2024): panels and inputs
- **Raised Platform** (#262B31): popovers, menus and hover
- **Signal White** (#ECEFF1): text, primary buttons, focus rings, and the Only you line
- **Muted Text** (#A6AEB7): secondary text; passes AA on all three grounds
- **Rail** (#6B747E): control outlines and unvisited track. Not for text.

### Named Rules
**The One Meaning Rule.** A colour that names an owner or a verdict does nothing else.

**The Two Signals Rule.** Colour never works alone. Every verdict has its word and icon, every line its label and pattern, every evidence label its name and shape.

## Typography

**Interface font:** Inter, chosen by the owner on 23 December 2026, with a system sans fallback
**Mono font:** the system monospace, for scopes, URLs, codes and quoted technical strings only

Load Inter with `next/font`.

**Character:** wayfinding type, open and sturdy, built to be read at a glance. One family carries headings, labels and body.

### Hierarchy
- **Verdict** (700, 32px, 1.15): one per guide
- **Heading** (600, 22px, 1.25): guide sections
- **Title** (600, 17px, 1.35): steps, cards, dialogs
- **Body** (400, 16px, 1.55): explanations, at most 70 characters per line
- **Label** (500, 14px, 1.4): badges, metadata, controls, in sentence case

### Named Rules
**The Sentence Case Rule.** No tracked uppercase labels above headings, and no numbered section labels.

**The Aligned Time Rule.** Durations use tabular figures, with hands-on and waiting time in separate, aligned columns.

## Layout

A 4px base, with most gaps at 8, 12, 16, 24 and 40px. Content sits in a container of about 1200px and starts from the left; screens are not centred compositions.

- **Search:** one field, for the app. Saved apps sit directly below, each with links to its written steps.
- **App picker:** up to three options, each with logo, name, tagline and domain, then "None of these", which asks for the website URL. A missing logo shows the first letter; a missing tagline shows the domain alone. Domain is prominent because it separates companies that share a name.
- **Live run:** a vertical line of stages, with sources arriving beside the active one.
- **Overview:** the summary sentence is the headline. Below it, actions are rows and the three audiences are columns, with a verdict in each cell. The table is also the form: tick actions, choose one audience in the column headings, and the chosen column is tinted. The bar with "Write the steps" sticks to the bottom once an action is ticked. A reason shared by every action is stated once above its column. Below 768px each action lists its three audiences by name.
- **Unwritten guide:** the verdict and its reason in the guide's own layout, then one button to write the steps.
- **Guide:** verdict, "What to expect" and time per gate first, then the canvas, then the steps. Evidence stays beside the claim it supports.

**Process canvas.** Three lanes as columns on wide screens, in the order Agent, Agent drafts, Only you, with the route running top to bottom as in the technical requirements. Below 768px it becomes one vertical route whose line changes pattern as the owner changes. It never shrinks to fit or requires sideways scrolling on a phone.

## Elevation & Depth

Flat. Depth comes from the three neutral grounds. Only things that truly float, such as popovers and dialogs, get a soft shadow. No glows, glass or gradients.

**The Boxes Are Earned Rule.** Use a panel only when its contents are a separate object. Otherwise use spacing or one divider. Never nest panels.

## Shapes

- Controls 6px, panels 10px, badges 4px. Pills are not used.
- Lines are 6px thick with rounded joins, and turn only at 45 or 90 degrees.
- **Station:** a circle on the line. Hollow means ahead, filled means done, ringed means current.
- **End of the line:** a crossbar in Stop Coral where a route is blocked, as with Spotify beyond testing.
- **Interchange:** a larger capsule across lanes. It marks a gate, or a handover between agent and developer.

**Line patterns**
- **Agent:** solid blue
- **Agent drafts, you approve:** blue with a white centre stripe, because both parties are on it
- **Only you:** solid white, the brightest line on the map. The example canvases in the technical requirements colour these steps amber; here amber is reserved for Review needed.

**Evidence label shapes**
- **Tested:** filled circle with a check
- **Sourced:** filled square
- **Community report:** speech outline
- **Unverified:** dashed circle

Draw all four in one neutral colour so they never compete with the verdict. Use Phosphor icons throughout, one weight, in place of shadcn's default set.

## Components

None built yet. These rules bind the first build:

- **shadcn/ui is a base, not a look.** Restyle radius, colour, type and focus before a component reaches a screen.
- **Every control** has default, hover, focus, active, disabled, loading and error states.
- **Primary button:** Signal White fill with charcoal text, one per view.
- **Links:** Signal White with a visible underline. External links show their domain.
- **Inputs:** label above, help or error below. A placeholder is never the label.
- **Focus:** a 2px Signal White ring with a 2px gap.
- **Loading:** show real stages and real counts. Never invent progress or percentages.

**States to design from the start:** no match, several matches, run in progress, partial result, source could not be fetched, sources disagree, Unknown verdict, daily run limit reached, run failed, not reviewed.

### Motion

Based on Emil Kowalski's principles. First ask whether it should move at all.

- **Buttons:** scale to 0.97 on press, 140ms
- **Popovers and menus:** 160ms from their trigger, starting at 0.97 scale and zero opacity. Exits are faster.
- **Dialogs:** 220ms from the centre
- **Live run, the signature moment:** when a stage really completes, the line extends to the next station over about 280ms and the station fills. A waiting stage does not pulse forever.
- **Never animated:** keyboard actions, typing in search, and the verdict. The answer must not wait for an effect.
- **Curves:** `cubic-bezier(0.23, 1, 0.32, 1)` for entering, `cubic-bezier(0.77, 0, 0.175, 1)` for movement on screen. Never ease-in.
- **Method:** animate transform and opacity only, with CSS transitions so they can be interrupted. Extend the line with a scale transform.
- **Hover effects** apply only on devices that hover.
- **Reduced motion:** remove movement and keep short fades.

## Do's and Don'ts

### Do:
- **Do** lead every guide with the verdict in words.
- **Do** make the handover to the developer the most visible point on the canvas.
- **Do** give the canvas an equivalent ordered list for screen readers and keyboard use.
- **Do** show Unknown and Unverified with the same care as positive results.
- **Do** keep AA contrast: 4.5:1 for text, 3:1 for controls and lines.

### Don't:
- **Don't** use Agent Blue for links, buttons or focus.
- **Don't** add neon, glow, gradient text, glass or decorative grid lines.
- **Don't** fill the guide with a grid of identical cards.
- **Don't** add decorative status dots. A dot is always a station.
- **Don't** use em dashes, travel puns or marketing verbs in interface copy.
- **Don't** render an unlabelled claim. If it has no evidence label, it does not ship.
