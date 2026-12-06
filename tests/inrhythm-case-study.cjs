const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const featureStart = html.indexOf('<article class="framework-feature"');
const featureEnd = html.indexOf('</article>', featureStart) + '</article>'.length;
assert.notEqual(featureStart, -1, 'InRhythm framework feature exists');
const feature = html.slice(featureStart, featureEnd);
assert.match(feature, /Read the case study/, 'the workflow feature links to its case study');
assert.match(feature, /35%/, 'the 35% result is shown on the feature');
const dialogStart = html.indexOf('<dialog id="case-workbench"');
assert.notEqual(dialogStart, -1, 'the AI SDLC Workbench case study exists');
const dialog = html.slice(dialogStart, html.indexOf('</dialog>', dialogStart));
for (const phrase of ['Security', '3,000+', 'two enterprise clients']) assert.ok(dialog.includes(phrase), phrase);

console.log('PASS: Enterprise agentic framework opens the AI SDLC Workbench case study.');
