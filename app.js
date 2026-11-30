(function app() {
  "use strict";
  const { kinds, levels, relations, directions, rules, blank, get, children, related, label, ancestry, ordered, canMove, move, remove, passes, detail, warnings, validate } = Thesis;
  const $ = selector => document.querySelector(selector);
  const escape = value => String(value ?? "").replace(/[&<>"']/g, character =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
  const storageKey = "thesis-flow-v1";
  const history = [], collapsed = new Set();

  let project = thesisExample();
  let storageAvailable = true;
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) project = validate(JSON.parse(raw));
  } catch {
    storageAvailable = false;
    notice("The saved project could not be opened. The example is displayed. Export JSON to keep your changes.");
  }
  const firstClaim = () => ordered(project).find(node => node.type === "claim")?.id ?? null;
  let selected = firstClaim();
  let view = "outline", editing = null, focused = null, warningFilter = null, dragging = null;
  const current = () => get(project, selected);
  const location = id => ancestry(project, id).slice(0, -1).map(label).join(" › ") || "Thesis root";

  function notice(message) {
    $("#notice").textContent = message;
    $("#notice").hidden = !message;
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(project));
      storageAvailable = true;
    } catch {
      storageAvailable = false;
      notice("Autosave is unavailable. Export JSON to keep a backup.");
    }
  }

  function update(callback) {
    const previous = JSON.stringify(project);
    callback();
    if (JSON.stringify(project) !== previous) {
      history.push(previous);
      if (history.length > 30) history.shift();
      save();
    }
    render();
  }

  function openProject(next) {
    notice("");
    update(() => {
      project = next;
      selected = firstClaim();
      editing = focused = warningFilter = null;
      view = "outline";
      collapsed.clear();
    });
  }

  function jump(id, item = null) {
    for (const node of ancestry(project, id)) collapsed.delete(node.id);
    selected = id;
    editing = null;
    focused = item;
    view = "outline";
    render();
    const target = item === id ? $("#inspector [name=text]") : document.getElementById(item ? "item-" + item : "node-" + id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  }

  const button = (action, caption, attributes = "") =>
    `<button type="button" data-action="${action}" ${attributes}>${escape(caption)}</button>`;
  const nodeAttr = id => `data-node="${escape(id)}"`;
  const itemAttr = id => `data-item="${escape(id)}"`;
  const badge = (caption, style) => `<span class="tag ${style}">${escape(caption)}</span>`;
  const option = (value, caption, active) =>
    `<option value="${escape(value)}"${value === active ? " selected" : ""}>${escape(caption)}</option>`;
  const options = (items, active) => Object.entries(items).map(([value, title]) => option(value, title, active)).join("");
  const select = (caption, key, items) => `<label>${caption}<select name="${key}">${items}</select></label>`;
  const input = (caption, key, value) => `<label>${caption}<input name="${key}" value="${escape(value)}"></label>`;
  const memo = (caption, key, value) => `<label>${caption}<textarea name="${key}">${escape(value)}</textarea></label>`;
  const form = (type, fields, submit, item = "") =>
    `<form data-form="${type}" ${itemAttr(item)}>${fields}<button class="primary">${escape(submit)}</button></form>`;
  const slot = (parent, before = "") =>
    `<div class="slot" data-drop data-parent="${escape(parent)}" data-before="${escape(before)}" aria-hidden="true"></div>`;
  const grip = id => `<span class="grip" draggable="true" data-drag="${escape(id)}" aria-hidden="true" title="Drag to move">⠿</span>`;

  function tree(parent, issues) {
    return children(project, parent).map(node => {
      const state = node.id === selected ? " selected" : "";
      const frame = `id="node-${escape(node.id)}" tabindex="-1"`;
      const title = button("select", label(node), `${nodeAttr(node.id)} class="title"`);
      const before = slot(parent, node.id);
      if (node.type === "section") {
        const folded = collapsed.has(node.id);
        const count = issues.filter(issue => ancestry(project, issue.node).some(item => item.id === node.id)).length;
        return before + `<section class="section${state}" ${frame}>
          <div class="row" data-drop data-parent="${escape(node.id)}">
            ${grip(node.id)}
            ${button("fold", folded ? "▸" : "▾", `${nodeAttr(node.id)} aria-expanded="${!folded}" aria-label="${folded ? "Expand" : "Collapse"} ${escape(label(node))}"`)}
            ${title}${count ? badge(count + " open", "open") : ""}
          </div>
          ${folded ? "" : `<div class="children">${tree(node.id, issues)}</div>`}</section>`;
      }
      const count = issues.filter(issue => issue.node === node.id).length;
      const dots = node.evidence.map(item => {
        const caption = (item.status === "added" ? "Example added: " : "Example needed: ") + (item.label || "Untitled");
        return button("jump", "", `${nodeAttr(node.id)} ${itemAttr(item.id)} class="dot ${item.status}" title="${escape(caption)}" aria-label="${escape(caption)}"`);
      }).join("");
      return before + `<article class="claim ${node.kind}${state}" ${frame}>${grip(node.id)}${title}
        <div class="row">${badge(kinds[node.kind], "kind")}${badge(levels[node.confidence], node.confidence)}${dots}
          ${count ? button("claim-warnings", count + " open", `${nodeAttr(node.id)} class="tag open"`) : ""}
        </div></article>`;
    }).join("") + slot(parent);
  }

  function outline(issues) {
    return `<p class="label">Outline</p><h1>${escape(project.title)}</h1>
      <div class="toolbar no-print">
        ${button("section", "+ Section", 'class="primary"')}${button("claim", "+ Claim")}
        ${button("expand", "Expand all")}${button("collapse", "Collapse all")}
      </div>
      ${project.nodes.length ? "" : '<p class="muted">Add a section or claim to start.</p>'}
      ${tree(null, issues)}`;
  }

  function warningPage(issues) {
    const listed = warningFilter ? issues.filter(issue => issue.node === warningFilter) : issues;
    return `<p class="label">${escape(project.title)}</p><h1>Warnings</h1>
      <div class="toolbar no-print">${button("print", "Print report")}${warningFilter ? button("all-warnings", "Show all warnings") : ""}</div>
      <p class="muted">${listed.length} open ${listed.length === 1 ? "warning" : "warnings"}${warningFilter ? " for this claim" : ""}</p>
      ${listed.map(issue => `<article class="warning">
        <small>${escape(issue.path.join(" › ") || "Thesis root")}</small>
        <h2>${escape(label(get(project, issue.node)))}</h2>
        <p><strong>${escape(issue.type)}</strong> · ${escape(issue.text)}</p>
        ${issue.details ? `<p class="muted">${escape(issue.details)}</p>` : ""}
        ${button("jump", "Go to item", `${nodeAttr(issue.node)} ${itemAttr(issue.item)} class="no-print"`)}</article>`).join("")}`;
  }

  function mapPage() {
    const node = current();
    if (node?.type !== "claim") return "<h1>Argument map</h1><p>Add or select a claim to see its connections.</p>";
    const links = related(project, node.id);
    function neighbours(incoming) {
      const relevant = links.filter(link => incoming ? link.to === node.id : link.from === node.id);
      return relevant.map(link => {
        const target = get(project, incoming ? link.from : link.to);
        const card = button("map-focus", label(target), `${nodeAttr(target.id)} class="map-card ${target.kind}"`);
        const edge = `<p class="edge">${escape(relations[link.relation])} →</p>`;
        return `<article class="map-cell">${incoming ? card + edge : edge + card}</article>`;
      }).join("") || '<p class="muted">No links.</p>';
    }
    const claims = ordered(project).filter(item => item.type === "claim");
    return `<p class="label">${escape(project.title)}</p><h1>Argument map</h1>
      ${select("Focus claim", "map-focus", claims.map(item => option(item.id, label(item), node.id)).join(""))}
      <div class="map">
        <section><h3>Incoming</h3>${neighbours(true)}</section>
        <section><h3>Selected claim</h3><div class="map-card ${node.kind}">
          <strong>${escape(label(node))}</strong><p>${badge(kinds[node.kind], "kind")} ${badge(levels[node.confidence], node.confidence)}</p>
          ${button("jump", "Go to outline", nodeAttr(node.id))}
        </div></section>
        <section><h3>Outgoing</h3>${neighbours(false)}</section>
      </div>`;
  }

  function claimOptions(node, active = "", placeholder = "Choose claim") {
    const candidates = ordered(project).filter(item => item.type === "claim" && item.id !== node.id);
    const missing = active && !candidates.some(item => item.id === active) ? option(active, "Deleted claim", active) : "";
    return option("", placeholder, active) + missing +
      candidates.map(item => option(item.id, location(item.id) + " · " + label(item), active)).join("");
  }

  function itemBox(id, content) {
    return `<div class="item${focused === id ? " highlight" : ""}" id="item-${escape(id)}" tabindex="-1">${content}</div>`;
  }

  function evidenceForm(item) {
    return form("evidence", select("Status", "status", options({ missing: "Example needed", added: "Example added" }, item.status)) +
      input("Citation or evidence needed", "label", item.label) + memo("Role in the argument", "note", item.note), "Save evidence", item.id);
  }

  function checkForm(node, check) {
    const group = (type, content) => `<div data-fields="${type}"${check.type === type ? "" : " hidden"}>${content}</div>`;
    const manual = `<label><input name="done" type="checkbox"${check.done ? " checked" : ""}> Completed</label>`;
    const link = select("Direction", "direction", options(directions, check.direction ?? "incoming")) +
      select("Relationship", "relation", options(relations, check.relation ?? "supports")) +
      select("Target claim", "target", claimOptions(node, check.target ?? "", "Any other claim"));
    return form("requirement", select("Check", "type", options(rules, check.type)) + input("Requirement", "label", check.label) +
      group("manual", manual) + group("evidence", input("Number of examples", "minimum", check.minimum ?? 1)) + group("link", link),
    "Save requirement", check.id);
  }

  function claimEditor(node) {
    const editItem = key => button("edit-item", "Edit", itemAttr(key)) + button("remove-item", "Remove", itemAttr(key));
    const evidence = node.evidence.map(item => itemBox(item.id, editing === item.id ? evidenceForm(item) :
      `<p>${badge(item.status === "added" ? "Added" : "Needed", item.status === "added" ? "" : "open")}
        ${escape(item.label || "Example needed")}</p>
        ${item.note ? `<p class="muted">${escape(item.note)}</p>` : ""}
        <div class="row">${editItem(item.id)}</div>`)).join("");
    const checks = node.requirements.map(check => {
      const passed = passes(project, node, check);
      const summary = detail(project, node, check);
      return itemBox(check.id, editing === check.id ? checkForm(node, check) :
        `<p>${badge(passed ? "Satisfied" : "Open", passed ? "high" : "open")} ${escape(check.label || rules[check.type])}</p>
        ${summary ? `<small>${escape(summary)}</small>` : ""}<div class="row">
        ${check.type === "manual" ? button("toggle", check.done ? "Reopen" : "Mark complete", itemAttr(check.id)) : ""}
        ${editItem(check.id)}</div>`);
    }).join("");
    const links = related(project, node.id).map(link => {
      const outgoing = link.from === node.id;
      const partner = get(project, outgoing ? link.to : link.from);
      return `<div class="item"><small>${outgoing ? "→" : "←"} ${escape(relations[link.relation])}</small>
        <p>${button("jump", label(partner), nodeAttr(partner.id))}</p>${button("remove-link", "Remove link", itemAttr(link.id))}</div>`;
    }).join("");
    return form("node", memo("Main sentence", "text", node.text) + select("Claim type", "kind", options(kinds, node.kind)) +
      select("Author confidence", "confidence", options(levels, node.confidence)), "Save claim") +
      `<h3>Evidence</h3>${evidence}${editing === "new-evidence" ?
        evidenceForm({ id: "new-evidence", status: "missing", label: "", note: "" }) :
        button("edit-item", "+ Evidence", itemAttr("new-evidence"))}
      <h3>Requirements</h3>${checks}${editing === "new-check" ?
        checkForm(node, { id: "new-check", type: "manual", label: "" }) :
        button("edit-item", "+ Requirement", itemAttr("new-check"))}
      <h3>Cross-links</h3>${links}${editing === "new-link" ?
        form("link", select("Direction", "direction", options({ outgoing: "Outgoing", incoming: "Incoming" }, "outgoing")) +
          select("Relationship", "relation", options(relations, "supports")) +
          select("Other claim", "target", claimOptions(node)), "Add link", "new-link") :
        button("edit-item", "+ Cross-link", itemAttr("new-link"))}`;
  }

  function inspector() {
    const node = current();
    if (!node) return '<h2>Editor</h2><p class="muted">Select a section or claim.</p>';
    const parents = ordered(project).filter(item => item.type === "section" && canMove(project, node.id, item.id));
    const destinations = option("", "Thesis root", node.parent ?? "") + parents.map(item =>
      option(item.id, ancestry(project, item.id).map(label).join(" › "), node.parent)).join("");
    const siblings = children(project, node.parent), index = siblings.indexOf(node);
    return `<p class="label">${escape(location(node.id))}</p><h2>${node.type === "claim" ? "Claim editor" : "Section editor"}</h2>
      ${node.type === "claim" ? claimEditor(node) :
        form("node", input("Section title", "text", node.text), "Save section") +
        `<div class="row">${button("section", "+ Subsection", `data-parent="${escape(node.id)}"`)}
        ${button("claim", "+ Claim", `data-parent="${escape(node.id)}"`)}</div>`}
      <h3>Outline position</h3>
      ${form("move", select("Move to section", "parent", destinations), "Move to end")}
      <div class="row">${button("up", "Move up", index === 0 ? "disabled" : "")}
        ${button("down", "Move down", index === siblings.length - 1 ? "disabled" : "")}
        ${button("delete", "Delete " + node.type)}</div>`;
  }

  function render() {
    const issues = warnings(project);
    document.querySelectorAll("[data-view]").forEach(tab => tab.setAttribute("aria-current", String(tab.dataset.view === view)));
    $("#warning-count").textContent = "(" + issues.length + ")";
    $("#save-status").textContent = storageAvailable ? "Local autosave" : "Export to save";
    $("#undo").disabled = !history.length;
    $("#sections").innerHTML = children(project, null).filter(node => node.type === "section")
      .map(node => button("jump", label(node), nodeAttr(node.id))).join("");
    $("#canvas").innerHTML = view === "outline" ? outline(issues) : view === "warnings" ? warningPage(issues) : mapPage();
    $("#inspector").innerHTML = inspector();
    if (focused === selected && focused) $("#inspector [name=text]")?.classList.add("highlight");
  }

  function addNode(type, parent) {
    const node = { id: uid(), type, parent, text: type === "section" ? "Untitled section" : "" };
    if (type === "claim") Object.assign(node, { kind: "own", confidence: "unset", evidence: [], requirements: [] });
    update(() => project.nodes.push(node));
    jump(node.id, node.id);
  }

  function exportProject() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(project, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "thesis-flow.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  document.addEventListener("click", event => {
    const control = event.target.closest("[data-action]");
    if (!control) return;
    control.closest(".project-menu")?.removeAttribute("open");
    const { action, node: id, item, parent } = control.dataset;
    const node = current();
    switch (action) {
      case "view":
        view = control.dataset.view;
        warningFilter = null;
        if (view === "map" && node?.type !== "claim") selected = firstClaim();
        render();
        break;
      case "claim-warnings": view = "warnings"; warningFilter = id; render(); break;
      case "all-warnings": warningFilter = null; render(); break;
      case "print": window.print(); break;
      case "jump": jump(id, item); break;
      case "select":
      case "map-focus": selected = id; editing = focused = null; render(); break;
      case "fold":
        if (collapsed.has(id)) collapsed.delete(id); else collapsed.add(id);
        render();
        break;
      case "expand": collapsed.clear(); render(); break;
      case "collapse":
        for (const section of project.nodes.filter(item => item.type === "section")) collapsed.add(section.id);
        render();
        break;
      case "rename": {
        const title = prompt("Project title", project.title)?.trim();
        if (title) update(() => { project.title = title; });
        break;
      }
      case "section":
      case "claim": addNode(action, parent || null); break;
      case "edit-item":
        editing = item;
        render();
        document.querySelector(`form[data-item="${item}"] :is(input, select, textarea)`)?.focus();
        break;
      case "remove-item":
        update(() => {
          node.evidence = node.evidence.filter(entry => entry.id !== item);
          node.requirements = node.requirements.filter(entry => entry.id !== item);
        });
        break;
      case "toggle":
        update(() => {
          const rule = node.requirements.find(entry => entry.id === item);
          rule.done = !rule.done;
        });
        break;
      case "remove-link": update(() => { project.links = project.links.filter(link => link.id !== item); }); break;
      case "up":
      case "down": {
        const siblings = children(project, node.parent), index = siblings.indexOf(node);
        update(() => move(project, node.id, node.parent, siblings[index + (action === "up" ? -1 : 2)]?.id ?? null));
        break;
      }
      case "delete":
        if (confirm(node.type === "section" ? "Delete the section and its contents?" : "Delete the claim and its links?")) {
          update(() => { selected = node.parent; remove(project, node.id); editing = focused = warningFilter = null; });
        }
        break;
      case "undo":
        if (history.length) {
          project = JSON.parse(history.pop());
          if (!current()) selected = firstClaim();
          editing = focused = warningFilter = null;
          save();
          render();
        }
        break;
      case "blank":
      case "example":
        if (!project.nodes.length || confirm("Replace the current project? You can use Undo in this session.")) {
          openProject(action === "blank" ? blank() : thesisExample());
        }
        break;
      case "import": $("#import-file").click(); break;
      case "export": exportProject(); break;
    }
  });

  document.addEventListener("submit", event => {
    const editor = event.target.closest("[data-form]");
    if (!editor || !current()) return;
    event.preventDefault();
    notice("");
    const node = current(), data = new FormData(editor), key = editor.dataset.item;
    const field = name => String(data.get(name) ?? "").trim();
    function replace(items, value) {
      const index = items.findIndex(item => item.id === key);
      if (index === -1) items.push(value); else items[index] = value;
      editing = null;
    }
    switch (editor.dataset.form) {
      case "node":
        update(() => {
          node.text = field("text");
          if (node.type === "claim") Object.assign(node, { kind: field("kind"), confidence: field("confidence") });
        });
        break;
      case "move":
        update(() => move(project, node.id, field("parent") || null));
        jump(node.id);
        break;
      case "evidence": {
        const status = field("status"), label = field("label");
        if (status === "added" && !label) { notice("Give the added example a citation or description."); return; }
        update(() => replace(node.evidence, { id: key === "new-evidence" ? uid() : key, status, label, note: field("note") }));
        break;
      }
      case "requirement": {
        const type = field("type"), minimum = Number(field("minimum"));
        if (type === "evidence" && (!Number.isSafeInteger(minimum) || minimum < 1)) {
          notice("Enter a whole number of examples, at least 1.");
          return;
        }
        const check = { id: key === "new-check" ? uid() : key, type, label: field("label") };
        if (type === "manual") check.done = data.has("done");
        if (type === "evidence") check.minimum = minimum;
        if (type === "link") Object.assign(check, { direction: field("direction"), relation: field("relation"), target: field("target") });
        update(() => replace(node.requirements, check));
        break;
      }
      case "link": {
        const other = field("target"), outgoing = field("direction") === "outgoing";
        if (!other) { notice("Choose the other claim."); return; }
        const from = outgoing ? node.id : other, to = outgoing ? other : node.id, relation = field("relation");
        if (project.links.some(link => link.from === from && link.to === to && link.relation === relation)) {
          notice("This cross-link already exists.");
          return;
        }
        update(() => { project.links.push({ id: uid(), from, to, relation }); editing = null; });
        break;
      }
    }
  });

  document.addEventListener("change", async event => {
    const input = event.target;
    if (input.name === "map-focus") {
      selected = input.value;
      editing = focused = null;
      render();
      $('[name="map-focus"]').focus();
    }
    if (input.name === "type" && input.form?.dataset.form === "requirement") {
      input.form.querySelectorAll("[data-fields]").forEach(group => { group.hidden = group.dataset.fields !== input.value; });
    }
    if (input.id !== "import-file") return;
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    try {
      const next = validate(JSON.parse(await file.text()));
      if (!project.nodes.length || confirm("Replace the current project with this JSON file?")) openProject(next);
    } catch (error) {
      notice(error.message);
    }
  });

  function dropTarget(event) {
    const target = event.target.closest("[data-drop]");
    return dragging && target && canMove(project, dragging, target.dataset.parent || null, target.dataset.before || null) ? target : null;
  }
  function clearDrag() {
    dragging = null;
    document.body.classList.remove("dragging");
    $(".drop-active")?.classList.remove("drop-active");
  }

  document.addEventListener("dragstart", event => {
    const handle = event.target.closest("[data-drag]");
    if (!handle) return;
    dragging = handle.dataset.drag;
    event.dataTransfer.setData("text/plain", dragging);
    event.dataTransfer.effectAllowed = "move";
    document.body.classList.add("dragging");
  });
  document.addEventListener("dragover", event => {
    $(".drop-active")?.classList.remove("drop-active");
    const target = dropTarget(event);
    if (!target) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    target.classList.add("drop-active");
  });
  document.addEventListener("drop", event => {
    const target = dropTarget(event);
    if (!target) return;
    event.preventDefault();
    const id = dragging;
    clearDrag();
    update(() => move(project, id, target.dataset.parent || null, target.dataset.before || null));
    jump(id);
  });
  document.addEventListener("dragend", clearDrag);

  render();
})();
