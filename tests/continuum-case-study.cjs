const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const markdown = fs.readFileSync('assets/case-studies/continuum-case-study.md', 'utf8');
const highlightStart = html.indexOf('<section id="featured"');
const projectStart = html.indexOf('<section id="projects"', highlightStart);
const projectEnd = html.indexOf('<section id="experience"', projectStart);
assert.notEqual(highlightStart, -1, 'highlights section exists');
assert.notEqual(projectStart, -1, 'projects section exists');
const highlights = html.slice(highlightStart, html.indexOf('</section>', highlightStart));
const projects = html.slice(projectStart, projectEnd);
const frameworkStart = highlights.indexOf('<article class="framework-feature"');
const mcpStart = highlights.indexOf('<article class="mcp-feature"');
const frameworkFeature = highlights.slice(frameworkStart, mcpStart);
const modalStart = html.indexOf('<dialog id="case-continuum"');
const modalEnd = html.indexOf('</dialog>', modalStart);
assert.notEqual(html.indexOf('<dialog id="case-workbench"'), -1, 'Workbench case study dialog exists');
assert.notEqual(modalStart, -1, 'Continuum case study dialog exists');
const caseStudy = html.slice(modalStart, modalEnd);

assert.match(frameworkFeature, /data-case-open="case-workbench"/,
  'the InRhythm framework opens the AI SDLC Workbench case study');
for (const projectName of ['Rufus Office']) {
  assert.ok(projects.includes(projectName), `${projectName} is listed in Projects`);
  assert.doesNotMatch(highlights, new RegExp(projectName), `${projectName} is removed from Highlights`);
}
assert.doesNotMatch(highlights, /id="agent-card-1"/, 'the Continuum card is outside Selected Work');
assert.match(projects, /aria-labelledby="agent-card-1"[\s\S]*?data-case-open="case-continuum"/,
  'the Continuum card opens its case study from Fun Work');
assert.doesNotMatch(projects, /Persistent Agent Memory/, 'Persistent Agent Memory is left out until it has a link');
assert.match(projects, /Rufus Office/, 'Rufus Office remains in Projects');
for (const [metric, description] of [
  ['&lt;1%', 'materially incorrect recommendations'],
  ['0', 'duplicate or unauthorized actions'],
  ['95%', 'accepted without substantive analyst correction'],
]) {
  assert.ok(caseStudy.includes(metric) && caseStudy.includes(description), `case study includes ${metric} ${description}`);
}
assert.match(caseStudy, /target/i, 'the requested future-facing percentages are labeled as targets');
assert.match(caseStudy, /Google Cloud/ , 'case study keeps the Google Cloud architecture context');
for (const obsolete of ['83% → 0%', 'not yet built', 'not deployed', 'video has no sound']) {
  assert.ok(!html.includes(obsolete), `portfolio omits obsolete phrase: ${obsolete}`);
  assert.ok(!markdown.includes(obsolete), `downloadable case study omits obsolete phrase: ${obsolete}`);
}
assert.doesNotMatch(highlights, /Explore Continuum on GitHub/i, 'Continuum card leads with its case study only');
assert.doesNotMatch(caseStudy, /github\.com\/MythriP\/continuum/i, 'the public repository link stays outside the case study');
assert.match(markdown, /Production success targets/i, 'downloadable case study explains the target metrics');
assert.match(markdown, /github\.com\/MythriP\/continuum/i, 'downloadable case study links to the public repository');

console.log('PASS: Continuum targets, project placement, deployment wording, and public repository link are consistent.');
