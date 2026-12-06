const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const projectsStart = html.indexOf('<section id="projects"');
const beyondStart = html.indexOf('<section id="experience"', projectsStart);
const projects = html.slice(projectsStart, beyondStart);

assert.ok(projects.includes('id="project-source-to-screen"'), 'Source-to-Screen appears in Projects');
assert.match(projects, /<h3>AI GTM System<\/h3>/, 'the project is presented as an AI GTM system');
assert.match(projects, /https:\/\/github\.com\/MythriP\/Source-to-Screen-Workflow/, 'the card links to its renamed repository');
assert.match(projects, /AI\/ML research/i, 'the project describes its research inputs');
assert.match(projects, /human review/i, 'the project explains the review step');
assert.doesNotMatch(projects, /Predictive Toxicology using GANs|project-toxicology/, 'the toxicology card is removed');

console.log('PASS: AI GTM System sits in Side quests and links to its repository.');
