# Thesis Flow

A browser editor for planning a thesis argument, recording supporting examples and reviewing open requirements.

## Run it

Open `index.html` in a current desktop browser. The files can also be served by any static web server. No build or account is required.

The first visit opens a condensed example based on the General Introduction and Chapter 1 of a bacterial pangenome thesis. Choose **Project → New blank project** to start your own outline.

- Use the drag handle to reorder a card between rows or nest it by dropping it on a section header. The editor also provides **Move to section**, **Move up** and **Move down**.
- A claim has one main sentence, a claim type and a separate author-confidence rating. Blue dots mark added examples. Red dots mark evidence placeholders. Click a dot to edit its citation, description or role in the argument.
- Add a manual checklist item, a minimum number of examples or a required cross-link. A link rule can specify a direction, a relationship and a particular claim.
- Open **Warnings** to see each warning with its section path and claim. **Go to item** opens the correct outline location and highlights the item. **Print report** prints the current list.
- Use **Argument map** to follow direct incoming and outgoing relationships. Click a neighbouring claim to make it the focus.
- Save each editor form to apply its edits. Applied changes are saved in this browser. **Export JSON** makes a portable backup. **Import JSON** opens a backup. **Undo** is available for recent changes during the current session.

## Check it

Run `node --test model.test.cjs` with Node.js 20 or later. The app itself runs without Node.js.
