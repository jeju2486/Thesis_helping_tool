"use strict";

const Thesis = (() => {
  const kinds = { own: "My claim", literature: "Literature claim", gap: "Research gap" };
  const levels = { unset: "Unrated", high: "High", medium: "Medium", low: "Low" };
  const relations = { supports: "Supports", motivates: "Motivates", depends: "Depends on", mentions: "Mentions" };
  const directions = { incoming: "Incoming", outgoing: "Outgoing", either: "Either direction" };
  const rules = { manual: "Checklist item", evidence: "Minimum examples", link: "Required cross-link" };
  const blank = (title = "Untitled thesis") => ({ version: 1, title, nodes: [], links: [] });
  const get = (project, id) => project.nodes.find(node => node.id === id);
  const children = (project, parent) => project.nodes.filter(node => node.parent === parent);
  const related = (project, id) => project.links.filter(link => link.from === id || link.to === id);
  const count = node => node.evidence.filter(item => item.status === "added").length;
  const label = node => node?.text.trim() || (node?.type === "section" ? "Untitled section" : "Untitled claim");

  function ancestry(project, id) {
    const path = [];
    for (let node = get(project, id); node; node = get(project, node.parent)) path.unshift(node);
    return path;
  }

  function ordered(project, parent = null) {
    return children(project, parent).flatMap(node => node.type === "section" ? [node, ...ordered(project, node.id)] : [node]);
  }

  function canMove(project, id, parent, before = null) {
    return Boolean(get(project, id)) && id !== before &&
      (before === null || get(project, before)?.parent === parent) &&
      (parent === null || (get(project, parent)?.type === "section" &&
        !ancestry(project, parent).some(node => node.id === id)));
  }

  function move(project, id, parent, before = null) {
    if (!canMove(project, id, parent, before)) return false;
    const [node] = project.nodes.splice(project.nodes.findIndex(item => item.id === id), 1);
    node.parent = parent;
    const index = before === null ? project.nodes.length : project.nodes.findIndex(item => item.id === before);
    project.nodes.splice(index, 0, node);
    return true;
  }

  function remove(project, id) {
    const removed = new Set(project.nodes.filter(node => ancestry(project, node.id).some(item => item.id === id)).map(node => node.id));
    project.nodes = project.nodes.filter(node => !removed.has(node.id));
    project.links = project.links.filter(link => !removed.has(link.from) && !removed.has(link.to));
  }

  function passes(project, node, check) {
    if (check.type === "manual") return check.done;
    if (check.type === "evidence") return count(node) >= check.minimum;
    return related(project, node.id).some(link => link.relation === check.relation && (
      (check.direction !== "outgoing" && link.to === node.id && (!check.target || link.from === check.target)) ||
      (check.direction !== "incoming" && link.from === node.id && (!check.target || link.to === check.target))
    ));
  }

  function detail(project, node, check) {
    if (check.type === "evidence") return count(node) + " of " + check.minimum + " examples added";
    if (check.type !== "link") return "";
    const target = check.target ? (get(project, check.target) ? label(get(project, check.target)) : "Deleted claim") : "Any other claim";
    return [directions[check.direction], relations[check.relation], target].join(" · ");
  }

  function warnings(project) {
    const result = [];
    for (const node of ordered(project)) {
      if (node.type !== "claim") continue;
      const path = ancestry(project, node.id).slice(0, -1).map(label);
      const add = (type, item, text, details = "") => result.push({ node: node.id, type, item, text, path, details });
      if (!node.text.trim()) add("Main sentence", node.id, "Write the main sentence.");
      for (const item of node.evidence) {
        if (item.status === "missing") add("Evidence needed", item.id, item.label || "Describe the missing evidence.");
      }
      for (const check of node.requirements) {
        if (!passes(project, node, check)) add("Unmet requirement", check.id, check.label || rules[check.type], detail(project, node, check));
      }
    }
    return result;
  }

  function validate(project) {
    const fail = () => { throw new Error("This file is not a valid Thesis Flow project (version 1)."); };
    const string = value => typeof value === "string";
    const validId = value => string(value) && /^[\w-]+$/.test(value);
    const member = (group, value) => string(value) && Object.hasOwn(group, value);
    const ids = new Set(), nodes = new Map();
    function unique(id) {
      if (!validId(id) || ids.has(id)) fail();
      ids.add(id);
    }
    if (project?.version !== 1 || !string(project.title) || !Array.isArray(project.nodes) || !Array.isArray(project.links)) fail();
    for (const node of project.nodes) {
      if (!node || !string(node.text) || !["claim", "section"].includes(node.type)) fail();
      unique(node.id);
      nodes.set(node.id, node);
      if (node.type !== "claim") continue;
      if (!member(kinds, node.kind) || !member(levels, node.confidence) ||
          !Array.isArray(node.evidence) || !Array.isArray(node.requirements)) fail();
      for (const item of node.evidence) {
        if (!item || !string(item.label) || !string(item.note) || !["added", "missing"].includes(item.status) ||
            (item.status === "added" && !item.label.trim())) fail();
        unique(item.id);
      }
      for (const check of node.requirements) {
        if (!check || !string(check.label) || !member(rules, check.type)) fail();
        unique(check.id);
        if (check.type === "manual" && typeof check.done !== "boolean") fail();
        if (check.type === "evidence" && (!Number.isSafeInteger(check.minimum) || check.minimum < 1)) fail();
        if (check.type === "link" && (!member(relations, check.relation) || !member(directions, check.direction) ||
            (check.target !== "" && (!validId(check.target) || check.target === node.id)))) fail();
      }
    }
    for (const node of nodes.values()) {
      const seen = new Set([node.id]);
      for (let parent = node.parent; parent !== null; parent = nodes.get(parent).parent) {
        if (seen.has(parent) || nodes.get(parent)?.type !== "section") fail();
        seen.add(parent);
      }
      if (node.type !== "claim") continue;
      for (const check of node.requirements) {
        if (check.type === "link" && nodes.has(check.target) && nodes.get(check.target).type !== "claim") fail();
      }
    }
    const signatures = new Set();
    for (const link of project.links) {
      if (!link || link.from === link.to || nodes.get(link.from)?.type !== "claim" ||
          nodes.get(link.to)?.type !== "claim" || !member(relations, link.relation)) fail();
      unique(link.id);
      const signature = [link.from, link.relation, link.to].join(":");
      if (signatures.has(signature)) fail();
      signatures.add(signature);
    }
    return project;
  }

  return { kinds, levels, relations, directions, rules, blank, get, children, related, label, ancestry, ordered, canMove, move, remove, passes, detail, warnings, validate };
})();
if (typeof module !== "undefined") module.exports = Thesis;
