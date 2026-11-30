"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const model = require("./model.js");
const example = require("./example.js");

test("warning paths follow claims and sections moved in the outline", () => {
  const project = model.validate(example(model));
  assert.equal(model.warnings(project).length, 6);
  assert.equal(model.move(project, "intro", "background"), false);
  assert.equal(model.move(project, "inference", "ch1", "methods"), true);
  assert.deepEqual(model.children(project, "ch1").map(node => node.id),
    ["linkage", "inference", "methods", "results", "limits"]);
  const warning = model.warnings(project).find(issue => issue.item === "gap-check");
  assert.deepEqual(warning.path, ["Chapter 1 · GOLD-GWAS", "Interpreting distal covariation"]);
  assert.equal(warning.node, "gap");
});

test("required links check direction, relationship and target", () => {
  const project = example(model);
  const claim = model.get(project, "gap");
  const [check] = claim.requirements;
  project.links.push(
    { id: "wrong-direction", from: "gap", to: "ancestry", relation: "supports" },
    { id: "wrong-relation", from: "ancestry", to: "gap", relation: "mentions" },
    { id: "wrong-target", from: "effects", to: "gap", relation: "supports" }
  );
  assert.equal(model.passes(project, claim, check), false);
  project.links.push({ id: "right-link", from: "ancestry", to: "gap", relation: "supports" });
  assert.equal(model.passes(project, claim, check), true);
  model.remove(project, "evolution");
  assert.equal(model.passes(project, claim, check), false);
  assert.match(model.detail(project, claim, check), /Deleted claim/);
  assert.doesNotThrow(() => model.validate(JSON.parse(JSON.stringify(project))));
});

test("placeholder examples do not satisfy an evidence minimum", () => {
  const project = example(model);
  const claim = model.get(project, "ranks");
  const exampleItem = { id: "next-example", status: "missing", label: "Second example", note: "" };
  claim.evidence.push(exampleItem);
  assert.equal(model.passes(project, claim, claim.requirements[0]), false);
  assert.equal(model.detail(project, claim, claim.requirements[0]), "1 of 2 examples added");
  exampleItem.status = "added";
  model.get(project, "mask").requirements[0].done = true;
  assert.ok(model.warnings(project).every(issue => !["next-example", "results-check", "methods-check"].includes(issue.item)));
});

test("imports reject cycles, claim parents and dangling links", () => {
  const cycle = example(model), claimParent = example(model), dangling = example(model);
  model.get(cycle, "intro").parent = "background";
  model.get(claimParent, "background").parent = "aim";
  dangling.links[0].from = "absent";
  for (const invalid of [cycle, claimParent, dangling]) assert.throws(() => model.validate(invalid), /valid Thesis Flow/);
});
