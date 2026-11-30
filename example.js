"use strict";

function thesisExample(model = Thesis) {
  const project = model.blank("Distal genomic covariation in bacterial pangenomes");
  function section(id, parent, text) { project.nodes.push({ id, parent, text, type: "section" }); }
  function claim(id, parent, kind, confidence, text, examples = [], requirements = []) {
    const evidence = examples.map(([status, label, note], index) => ({ id: id + "-ev-" + index, status, label, note }));
    project.nodes.push({ id, parent, text, type: "claim", kind, confidence, evidence, requirements });
  }

  section("intro", null, "General Introduction");
  section("background", "intro", "Genetic effects and genomic background");
  claim("effects", "background", "literature", "high", "A variant’s effect can depend on the genetic background in which it occurs.", [
    ["added", "Mackay and Anholt (2024)", "Introduce background dependence and the difficulty of estimating it in natural populations."],
    ["added", "Hale et al. (2024)", "Use yeast perturbations across segregants to illustrate background dependence."],
    ["missing", "Add a bacterial example with a specified fitness or phenotype outcome.", ""]
  ]);
  section("evolution", "intro", "Evolutionary sources of covariation");
  claim("ancestry", "evolution", "literature", "high", "Shared ancestry and locus-specific histories can shape covariation between distant loci.", [
    ["added", "Sakoparnig et al. (2021)", "Use locus-specific histories to illustrate why a core-genome tree can miss dependencies."],
    ["added", "Gao et al. (2025)", "Use the distribution of erm(B) in Campylobacter to illustrate why distributions alone do not settle the acquisition mechanism."]
  ]);
  section("representation", "intro", "Representing pangenome variation");
  claim("unitigs", "representation", "own", "high", "Sequence-based representations can retain both gene content and allelic variation.", [
    ["added", "Kobras et al. (2026), GeneScanner case studies", "Use the gyrase and topoisomerase comparison to illustrate allelic differences."]
  ]);
  section("inference", "intro", "Interpreting distal covariation");
  claim("gap", "inference", "gap", "high", "Distinct evolutionary processes can produce similar patterns of distal covariation.", [
    ["missing", "Add an example comparing ecological enrichment with genetic dependence.", "Explain which observations would distinguish the processes."]
  ], [
    { id: "gap-check", type: "link", label: "Link this gap to the literature claim about shared ancestry.", direction: "incoming", relation: "supports", target: "ancestry" }
  ]);
  claim("aim", "inference", "own", "high", "This thesis prioritises distal associations and evaluates their relevance to antimicrobial resistance.");
  section("ch1", null, "Chapter 1 · GOLD-GWAS");
  section("linkage", "ch1", "Local linkage");
  claim("junction", "linkage", "literature", "high", "Cassette sequence and integration junctions can dominate the local association signal.", [
    ["added", "Ko et al. (2026), Supplementary Fig. 1", "Use the altered junction to illustrate how sequences can mark SCCmec carriage."]
  ]);
  section("methods", "ch1", "Masking and population adjustment");
  claim("mask", "methods", "own", "high", "GOLD-GWAS masks target-associated sequence before testing the remaining features with a population-aware model.", [
    ["added", "Ko et al. (2026), workflow", "Explain the roles of the LD mask and the relatedness model."]
  ], [
    { id: "methods-check", type: "manual", label: "Check LD sampling and filtering settings against the archived analysis.", done: false }
  ]);
  section("results", "ch1", "Simulation and SCCmec findings");
  claim("ranks", "results", "own", "medium", "Masking can improve the ranking of specified distal associations in simulation.", [
    ["added", "Ko et al. (2026), simulation", "Use the planted distal associations to illustrate a change in prioritisation."]
  ], [
    { id: "results-check", type: "evidence", label: "Add a second example showing when masking changes prioritisation.", minimum: 2 }
  ]);
  section("limits", "ch1", "Biological interpretation");
  claim("acquisition", "limits", "own", "low", "Some distal associations could reflect preferential acquisition in particular backgrounds.", [
    ["missing", "Specify evidence that could distinguish preferential acquisition from selection after acquisition.", ""]
  ]);
  project.links = [
    { id: "example-link-1", from: "gap", to: "aim", relation: "motivates" },
    { id: "example-link-2", from: "junction", to: "mask", relation: "motivates" },
    { id: "example-link-3", from: "acquisition", to: "gap", relation: "mentions" }
  ];
  return project;
}
if (typeof module !== "undefined") module.exports = thesisExample;
