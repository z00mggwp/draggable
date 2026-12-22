import {
  createSandbox,
  triggerEvent,
  waitForRequestAnimationFrame,
} from 'helper';

import Draggable from '../../..';
import Droppable from '../../../../Droppable';
import Sortable from '../../../../Sortable';
import Swappable from '../../../../Swappable';

const lists = `
  <ul id="first">
    <li tabindex="0">A</li>
    <li tabindex="0">B <input></li>
    <li tabindex="0">C</li>
  </ul>
  <ul id="second"></ul>
`;

const zones = `
  <section>
    <div class="zone full"><b tabindex="0">A</b></div>
    <div class="zone"></div>
    <div class="zone full"><b tabindex="0">B</b></div>
    <div class="zone"></div>
  </section>
`;

describe('KeyboardSensor', () => {
  let sandbox;
  let draggable;
  let restoreRects;

  /**
   * There is no layout in jsdom. Every row is 20 pixels high, and the lists are side by side
   */
  function layOut() {
    const original = Element.prototype.getBoundingClientRect;

    Element.prototype.getBoundingClientRect = function () {
      const list = this.closest('ul, section') || this;
      const left = list.id === 'second' ? 200 : 0;
      const row = this.closest('li, .zone');
      const rows =
        row && row.parentNode
          ? [...row.parentNode.children].filter(
              (element) =>
                element.style.display !== 'none' &&
                element.style.position !== 'fixed',
            )
          : [];
      const top = row ? rows.indexOf(row) * 20 : 0;

      return {left, top, width: 100, height: 20};
    };

    return () => {
      Element.prototype.getBoundingClientRect = original;
    };
  }

  function press(key, options = {}) {
    const target = document.activeElement || document.body;

    return triggerEvent(target, 'keydown', {key, ...options});
  }

  function pressAll(...keys) {
    keys.forEach((key) => {
      press(key);
      waitForRequestAnimationFrame();
    });
  }

  function order(selector) {
    return [...sandbox.querySelectorAll(`${selector} li`)]
      .map((element) => element.textContent.trim())
      .join('');
  }

  function item(text) {
    return [...sandbox.querySelectorAll('li, b')].find(
      (element) => element.textContent.trim() === text,
    );
  }

  function setup(Type, markup, options = {}) {
    sandbox = createSandbox(markup);
    draggable = new Type(sandbox.querySelectorAll('ul, section'), {
      draggable: 'li',
      ...options,
    });
    waitForRequestAnimationFrame();
  }

  beforeEach(() => {
    restoreRects = layOut();
  });

  afterEach(() => {
    draggable.destroy();
    sandbox.remove();
    restoreRects();
  });

  describe('with Sortable', () => {
    it('picks up, moves and drops an element, which keeps the focus', () => {
      setup(Sortable, lists);
      const stopped = jest.fn();
      const element = item('A');
      draggable.on('sortable:stop', stopped);
      element.focus();

      const event = press(' ');

      expect(event.defaultPrevented).toBe(true);
      expect(draggable.isDragging()).toBe(true);

      pressAll('ArrowDown', 'ArrowDown', ' ');

      expect(draggable.isDragging()).toBe(false);
      expect(order('#first')).toBe('BCA');
      expect(item('A')).toBe(element);
      expect(document.activeElement).toBe(element);
      expect(stopped.mock.calls[0][0]).toMatchObject({
        oldIndex: 0,
        newIndex: 2,
      });
    });

    it('moves back up', () => {
      setup(Sortable, lists);
      item('C').focus();
      pressAll('Enter', 'ArrowUp', 'ArrowUp', 'ArrowDown', 'Enter');

      expect(order('#first')).toBe('ACB');
    });

    it('moves into an empty container', () => {
      setup(Sortable, lists);
      item('A').focus();
      pressAll(' ', 'ArrowRight', ' ');

      expect(order('#first')).toBe('BC');
      expect(order('#second')).toBe('A');
    });

    it('puts the element back with escape', () => {
      setup(Sortable, lists);
      const stopped = jest.fn();
      const outside = jest.fn();
      draggable.on('sortable:stop', stopped);
      sandbox.addEventListener('keydown', outside);
      item('A').focus();
      pressAll(' ', 'ArrowDown', 'ArrowRight');
      outside.mockClear();
      pressAll('Escape');

      expect(order('#first')).toBe('ABC');
      expect(order('#second')).toBe('');
      expect(outside).not.toHaveBeenCalled();
      expect(stopped.mock.calls[0][0]).toMatchObject({
        oldIndex: 0,
        newIndex: 0,
      });
    });

    it('drops when the focus or the mouse goes elsewhere', () => {
      setup(Sortable, lists);
      item('A').focus();
      pressAll(' ', 'ArrowDown', 'Tab');

      expect(draggable.isDragging()).toBe(false);
      expect(order('#first')).toBe('BAC');

      pressAll(' ', 'ArrowDown');
      triggerEvent(document.body, 'mousedown', {button: 0});

      expect(draggable.isDragging()).toBe(false);
      expect(order('#first')).toBe('BCA');
    });

    it('leaves keys alone that are not meant for it', () => {
      setup(Sortable, lists);
      sandbox.querySelector('input').focus();

      expect(press(' ').defaultPrevented).toBe(false);

      item('A').focus();

      expect(press(' ', {ctrlKey: true}).defaultPrevented).toBe(false);
      expect(press('ArrowDown').defaultPrevented).toBe(false);
      expect(press(' ', {repeat: true}).defaultPrevented).toBe(false);
      expect(draggable.isDragging()).toBe(false);
    });

    it('gives the keys back after `cancel`', () => {
      setup(Sortable, lists);
      item('A').focus();
      pressAll(' ', 'ArrowDown');
      draggable.cancel();

      expect(press('ArrowDown').defaultPrevented).toBe(false);
      expect(order('#first')).toBe('BAC');
    });

    it('can start from a handle', () => {
      setup(Sortable, lists.replace('A<', '<button>A</button><'), {
        handle: 'button',
      });
      sandbox.querySelector('button').focus();
      pressAll('Enter', 'ArrowDown', 'Enter');

      expect(order('#first')).toBe('BAC');
      expect(document.activeElement.tagName).toBe('BUTTON');
    });
  });

  it('swaps, and escape swaps back', () => {
    setup(Swappable, lists);
    item('A').focus();
    pressAll(' ', 'ArrowDown', 'ArrowDown', ' ');

    expect(order('#first')).toBe('CBA');

    pressAll(' ', 'ArrowUp', 'Escape');

    expect(order('#first')).toBe('CBA');
  });

  it('moves between dropzones and skips full ones', () => {
    setup(Droppable, zones, {
      draggable: 'b',
      dropzone: '.zone',
      classes: {'droppable:occupied': 'full'},
    });
    const places = () =>
      [...sandbox.querySelectorAll('.zone')].map(
        (zone) =>
          zone.textContent + (zone.classList.contains('full') ? '!' : ''),
      );

    item('A').focus();
    pressAll(' ', 'ArrowDown', 'ArrowDown', ' ');

    expect(places()).toStrictEqual(['', '', 'B!', 'A!']);

    pressAll(' ', 'ArrowUp', 'Escape');

    expect(places()).toStrictEqual(['', '', 'B!', 'A!']);
  });

  it('tells a plain Draggable what is under the element', () => {
    setup(Draggable, lists);
    const over = jest.fn();
    const stop = jest.fn();
    draggable.on('drag:over', (event) => over(event.over.textContent.trim()));
    draggable.on('drag:stop', (event) => stop(event.over));
    item('A').focus();
    pressAll(' ', 'ArrowDown', 'ArrowDown', ' ');

    expect(over.mock.calls.map(([text]) => text)).toStrictEqual([
      'A',
      'B',
      'C',
    ]);
    expect(stop).toHaveBeenCalledWith(item('C'));
  });
});
