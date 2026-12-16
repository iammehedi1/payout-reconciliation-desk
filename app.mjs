import { escape, csv } from './ui.mjs';
import * as project from './project.mjs';

const repoLink = document.querySelector('[data-repo]');
if (location.hostname === 'iammehedi1.github.io') {
  repoLink.href = repoLink.dataset.repo;
  repoLink.textContent = 'Source on GitHub';
}

const main = document.querySelector('#workspace');
const feedback = document.querySelector('#feedback');
const storageKey = 'demo:' + project.slug + ':v1';
let state = readState();

function readState() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw === null || raw === undefined) return project.seed();
    const saved = JSON.parse(raw);
    if (saved && saved.version === 1 && project.isState(saved.data)) return saved.data;
  } catch { /* fall through to seed and discard unreadable data */ }
  return unreadableState();
}

function unreadableState() {
  const fresh = project.seed();
  forgetSaved(fresh);
  announce('Saved demo data could not be read. The example data has been loaded.', 'error');
  return fresh;
}

function forgetSaved(fresh) {
  try {
    localStorage.removeItem(storageKey);
  } catch {
    try { localStorage.setItem(storageKey, JSON.stringify({ version: 1, data: fresh })); } catch { /* storage is unavailable */ }
  }
}

function announce(message, tone = 'notice') {
  feedback.textContent = message;
  feedback.dataset.tone = tone;
}

// Errors appear next to the control that caused them, not only in the toast.
function showInlineError(source, message) {
  main.querySelectorAll('.inline-error').forEach(node => node.remove());
  main.querySelectorAll('[aria-invalid]').forEach(node => node.removeAttribute('aria-invalid'));
  const host = source?.closest('form') ?? source?.parentElement;
  if (!host || !main.contains(host)) return;
  const note = document.createElement('p');
  note.className = 'inline-error';
  note.id = 'inline-error';
  note.textContent = message;
  host.append(note);
  // Only a single-field form can say which field is wrong; multi-field rule errors stay on the form.
  const fields = host.matches('form') ? host.querySelectorAll('input,select,textarea') : [];
  const input = fields.length === 1 ? fields[0] : null;
  if (input) {
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', note.id);
    input.focus();
  }
}

function draw() {
  main.innerHTML = project.view(state);
}

function perform(action, values, source) {
  try {
    if (action === 'export') {
      const output = project.exportRows(state, values);
      const url = URL.createObjectURL(new Blob([csv(output.rows)], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = output.name + '.csv';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      announce('CSV downloaded.');
      return;
    }
    const candidate = structuredClone(state);
    const message = project.apply(candidate, action, values);
    localStorage.setItem(storageKey, JSON.stringify({ version: 1, data: candidate }));
    state = candidate;
    draw();
    const target = [...main.querySelectorAll('[data-action]')].find(element =>
      element.tagName === source.tagName && element.dataset.action === action && element.dataset.id === source.dataset.id);
    if (target) (target.matches('form') ? target.querySelector('button') : target).focus({ preventScroll: true });
    else feedback.focus({ preventScroll: true });
    announce(message);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The change could not be saved.';
    showInlineError(source, message);
    announce(message, 'error');
  }
}

main.addEventListener('click', event => {
  const trigger = event.target.closest('button[data-action]');
  if (trigger) perform(trigger.dataset.action, { id: trigger.dataset.id }, trigger);
});
main.addEventListener('submit', event => {
  const source = event.target;
  event.preventDefault();
  perform(source.dataset.action, { id: source.dataset.id, ...Object.fromEntries(new FormData(source)) }, source);
});
document.querySelector('#reset-demo')?.addEventListener('click', () => {
  state = project.seed();
  forgetSaved(state);
  draw();
  announce('Demo data reset to the original synthetic records.');
});
draw();
