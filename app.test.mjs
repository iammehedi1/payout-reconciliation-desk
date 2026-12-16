import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, seed } from './project.mjs';

let serial = 0;

function createStorage({ saved = null, removeThrows = false, setThrows = false } = {}) {
  let value = saved;
  return {
    get value() { return value; },
    getItem() { return value; },
    setItem(_key, next) {
      if (setThrows) throw new Error('storage is blocked');
      value = next;
    },
    removeItem() {
      if (removeThrows) throw new Error('storage is blocked');
      value = null;
    },
  };
}

async function withApp(options, callback) {
  const storage = options.storage ?? createStorage(options);
  const main = {
    innerHTML: '',
    addEventListener() {},
    querySelectorAll() { return []; },
    contains() { return false; },
  };
  const feedback = { textContent: '', dataset: {} };
  const reset = {
    handlers: {},
    addEventListener(type, handler) { this.handlers[type] = handler; },
  };
  const mocks = {
    document: {
      querySelector(selector) {
        if (selector === '#workspace') return main;
        if (selector === '#feedback') return feedback;
        if (selector === '#reset-demo') return reset;
        return null;
      },
      createElement() { throw new Error('createElement was not expected in this test'); },
    },
    location: { hostname: 'localhost' },
    localStorage: storage,
  };
  const names = Object.keys(mocks);
  const previous = names.map(name => Object.getOwnPropertyDescriptor(globalThis, name));
  for (const name of names) Object.defineProperty(globalThis, name, { value: mocks[name], configurable: true, writable: true });
  try {
    await import(new URL(`./app.mjs?case=${++serial}`, import.meta.url));
    return await callback({ main, feedback, reset, storage });
  } finally {
    names.forEach((name, index) => {
      if (previous[index]) Object.defineProperty(globalThis, name, previous[index]);
      else delete globalThis[name];
    });
  }
}

test('malformed saved worksheet data falls back to seed data instead of crashing', async () => {
  const storage = createStorage({ saved: JSON.stringify({ version: 1, data: {} }) });
  await withApp({ storage }, async ({ main, feedback }) => {
    assert.match(main.innerHTML, /Settlement worksheet/);
    assert.match(feedback.textContent, /could not be read/);
    assert.equal(feedback.dataset.tone, 'error');
    assert.equal(storage.value, null);
  });
  await withApp({ storage }, async ({ feedback }) => {
    assert.equal(feedback.textContent, '');
  });
});

test('null, array and unsupported-version saved values are reported and discarded', async () => {
  for (const raw of ['null', '[]', JSON.stringify({ version: 2, data: seed() })]) {
    const storage = createStorage({ saved: raw });
    await withApp({ storage }, async ({ main, feedback }) => {
      assert.match(main.innerHTML, /Settlement worksheet/);
      assert.match(feedback.textContent, /could not be read/, raw);
      assert.equal(storage.value, null, raw);
      await withApp({ storage }, async ({ feedback: reloadFeedback }) => {
        assert.equal(reloadFeedback.textContent, '', `reload after ${raw}`);
      });
    });
  }
});

test('saved state with prototype-chain ids falls back to seed without throwing', async () => {
  const bad = {
    ...seed(),
    batches: [{ id: 'SET-101', date: '2026-10-04', entries: [{ id: 'constructor', deposit: 100 }] }],
    matches: {},
    closed: {},
  };
  const storage = createStorage({ saved: JSON.stringify({ version: 1, data: bad }) });
  await withApp({ storage }, async ({ main, feedback }) => {
    assert.match(main.innerHTML, /Settlement worksheet/);
    assert.match(feedback.textContent, /could not be read/);
    assert.equal(feedback.dataset.tone, 'error');
    assert.equal(storage.value, null);
  });
});

test('valid saved worksheet data is restored', async () => {
  const state = seed();
  apply(state, 'confirm', { id: 'PAY-1' });
  await withApp({ saved: JSON.stringify({ version: 1, data: state }) }, async ({ main, feedback }) => {
    assert.match(main.innerHTML, /Clear match/);
    assert.equal(feedback.textContent, '');
  });
});

test('reset restores seed data and overwrites stale storage when removal fails', async () => {
  const state = seed();
  apply(state, 'confirm', { id: 'PAY-1' });
  const storage = createStorage({ saved: JSON.stringify({ version: 1, data: state }), removeThrows: true });
  await withApp({ storage }, async ({ main, feedback, reset }) => {
    assert.match(main.innerHTML, /Clear match/);
    assert.doesNotThrow(() => reset.handlers.click());
    assert.doesNotMatch(main.innerHTML, /Clear match/);
    assert.equal(feedback.textContent, 'Demo data reset to the original synthetic records.');
    assert.deepEqual(JSON.parse(storage.value), { version: 1, data: seed() });
  });
  await withApp({ storage }, async ({ main, feedback }) => {
    assert.doesNotMatch(main.innerHTML, /Clear match/);
    assert.equal(feedback.textContent, '');
  });
});

test('reset still restores seed data when all storage operations fail', async () => {
  const state = seed();
  apply(state, 'confirm', { id: 'PAY-1' });
  const storage = createStorage({ saved: JSON.stringify({ version: 1, data: state }), removeThrows: true, setThrows: true });
  await withApp({ storage }, async ({ main, feedback, reset }) => {
    assert.match(main.innerHTML, /Clear match/);
    assert.doesNotThrow(() => reset.handlers.click());
    assert.doesNotMatch(main.innerHTML, /Clear match/);
    assert.equal(feedback.textContent, 'Demo data reset to the original synthetic records.');
  });
});
