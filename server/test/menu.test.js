import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { ROOT_DIR } from '../src/config.js';

// Just enough of the DOM for the menu: no browser is needed.
function element() {
  const listeners = {};
  const classes = new Set();
  const attributes = {};
  return {
    attributes,
    classList: {
      contains: (name) => classes.has(name),
      toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)),
    },
    setAttribute: (name, value) => { attributes[name] = value; },
    addEventListener: (type, listener) => { listeners[type] = listener; },
    emit: (type, event) => listeners[type]?.(event),
    focus() { this.focused = true; },
  };
}

test('the mobile menu opens, and closes on a link, on Escape and on navigation', async (t) => {
  const top = element();
  const button = element();
  const windowStub = element();
  globalThis.document = { querySelector: (selector) => (selector === '#menuBtn' ? button : top) };
  globalThis.window = windowStub;
  t.after(() => { delete globalThis.document; delete globalThis.window; });

  const { initMenu } = await import(pathToFileURL(path.join(ROOT_DIR, 'public/js/app/menu.js')));
  initMenu();
  const isOpen = () => top.classList.contains('open');
  const open = () => { button.emit('click'); assert.ok(isOpen()); assert.equal(button.attributes['aria-expanded'], 'true'); };

  open();
  top.emit('click', { target: { closest: () => null } });
  assert.ok(isOpen(), 'a click that is not on a link keeps it open');
  top.emit('click', { target: { closest: () => ({}) } });
  assert.ok(!isOpen());
  assert.equal(button.attributes['aria-expanded'], 'false');

  open();
  top.emit('keydown', { key: 'Escape' });
  assert.ok(!isOpen());
  assert.ok(button.focused, 'focus returns to the button');

  open();
  windowStub.emit('hashchange');
  assert.ok(!isOpen());
});
