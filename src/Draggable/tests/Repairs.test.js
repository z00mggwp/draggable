import {
  clickMouse,
  createSandbox,
  moveMouse,
  releaseMouse,
  touchMove,
  touchRelease,
  touchStart,
  triggerEvent,
  waitForDragDelay,
  waitForPromisesToResolve,
  waitForRequestAnimationFrame,
} from 'helper';

import Draggable from '..';
import Sortable from '../../Sortable';
import {ResizeMirror, SortAnimation, SwapAnimation} from '../../Plugins';

const markup = `
  <ul><li>A</li><li>B <input></li><li>C</li></ul>
  <ul></ul>
`;

describe('Things that were broken', () => {
  let sandbox;
  let lists;
  let items;
  let draggable;

  function setup(Type, options = {}) {
    sandbox = createSandbox(markup);
    lists = [...sandbox.querySelectorAll('ul')];
    items = [...sandbox.querySelectorAll('li')];
    draggable = new Type(lists, {draggable: 'li', delay: 0, ...options});
  }

  function pickUp(element, options) {
    clickMouse(element, options);
    waitForDragDelay({dragDelay: 0});
    waitForRequestAnimationFrame();
  }

  afterEach(() => {
    draggable.destroy();
    sandbox.remove();
    delete document.documentElement.style.zoom;
  });

  it('puts everything back when it is destroyed while dragging', () => {
    setup(Sortable);
    pickUp(items[0]);
    moveMouse(items[2]);
    draggable.destroy();

    expect([...lists[0].children]).toStrictEqual(items);
    expect(items[0].style.display).toBe('');
    releaseMouse(document.body);
  });

  it('does not pick up a second element while dragging', () => {
    setup(Draggable);
    pickUp(items[0]);
    const {length} = lists[0].children;
    const finger = {identifier: 1, clientX: 0, clientY: 0, pageX: 0, pageY: 0};
    touchStart(items[1], {touches: [finger], changedTouches: [finger]});
    waitForDragDelay({dragDelay: 0});

    expect(lists[0].children).toHaveLength(length);
    touchRelease(items[1], {touches: [], changedTouches: [finger]});
    releaseMouse(items[0]);
    expect([...lists[0].children]).toStrictEqual(items);
  });

  it('follows the first finger only, relative to the window', () => {
    setup(Draggable);
    const finger = (identifier, clientY) => ({
      identifier,
      clientX: 5,
      clientY,
      pageX: 5,
      pageY: clientY + 1000,
    });
    const move = jest.fn();
    const stop = jest.fn();
    draggable.on('drag:move', ({sensorEvent}) => move(sensorEvent.clientY));
    draggable.on('drag:stop', stop);
    touchStart(items[0], {
      touches: [finger(1, 10)],
      changedTouches: [finger(1, 10)],
    });
    waitForDragDelay({dragDelay: 0});
    waitForRequestAnimationFrame();
    touchStart(items[1], {
      touches: [finger(1, 10), finger(2, 90)],
      changedTouches: [finger(2, 90)],
    });
    touchMove(items[1], {touches: [finger(2, 95), finger(1, 30)]});

    expect(move).toHaveBeenLastCalledWith(30);

    touchRelease(items[1], {
      touches: [finger(1, 30)],
      changedTouches: [finger(2, 95)],
    });

    expect(stop).not.toHaveBeenCalled();

    touchRelease(items[1], {touches: [], changedTouches: [finger(1, 30)]});

    expect(stop).toHaveBeenCalledTimes(1);
    expect(stop.mock.calls[0][0].sensorEvent.clientY).toBe(30);
  });

  it('stops the browser from dragging a link while a finger drags', () => {
    setup(Draggable);
    touchStart(items[0]);

    expect(triggerEvent(items[0], 'dragstart').defaultPrevented).toBe(true);
    touchRelease(items[0]);
    expect(triggerEvent(items[0], 'dragstart').defaultPrevented).toBe(false);
  });

  it('does not start from what `ignore` names', () => {
    setup(Draggable, {ignore: 'input'});
    pickUp(sandbox.querySelector('input'));

    expect(draggable.isDragging()).toBe(false);
    releaseMouse(document.body);
    pickUp(items[1]);
    expect(draggable.isDragging()).toBe(true);
    releaseMouse(document.body);
  });

  it('swallows the click that follows dragging, and only that one', () => {
    setup(Draggable);
    const click = jest.fn();
    sandbox.addEventListener('click', click);
    pickUp(items[0]);
    releaseMouse(items[0]);
    items[0].click();

    expect(click).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    items[0].click();
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('says what it was over when it stops', () => {
    setup(Draggable);
    const stop = jest.fn();
    draggable.on('drag:stop', stop).on('drag:stopped', stop);
    pickUp(items[0]);
    moveMouse(items[2]);
    releaseMouse(items[2]);

    for (const [event] of stop.mock.calls) {
      expect(event.over).toBe(items[2]);
      expect(event.overContainer).toBe(lists[0]);
      expect(event.sensorEvent).not.toBeNull();
    }
    expect(stop).toHaveBeenCalledTimes(2);
  });

  it('places the mirror right in a parent that is zoomed and has a filter', async () => {
    setup(Draggable);
    const [list] = lists;
    list.style.filter = 'blur(0px)';
    list.getBoundingClientRect = () => ({left: 40, top: 60});
    const rect = jest
      .spyOn(HTMLLIElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({left: 40, top: 60, width: 200, height: 40});
    const width = jest
      .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
      .mockReturnValue(100);
    const height = jest
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockReturnValue(20);
    pickUp(items[0], {clientX: 50, clientY: 70});
    await waitForPromisesToResolve();
    moveMouse(items[0], {clientX: 150, clientY: 90});
    await waitForPromisesToResolve();

    // 100 and 20 pixels on the screen are half as many in the list
    expect(draggable.mirror.style.transform).toBe('translate3d(50px, 10px, 0)');
    rect.mockRestore();
    width.mockRestore();
    height.mockRestore();
    releaseMouse(document.body);
  });

  it('survives animations between containers', () => {
    setup(Sortable, {plugins: [SortAnimation, SwapAnimation, ResizeMirror]});
    pickUp(items[0]);

    expect(() => {
      moveMouse(lists[1]);
      waitForRequestAnimationFrame();
      moveMouse(items[2]);
      waitForRequestAnimationFrame();
      releaseMouse(items[2]);
      waitForRequestAnimationFrame();
    }).not.toThrow();
    expect([...lists[0].children]).toHaveLength(3);
  });

  it('has a live region even when it is loaded late', () => {
    setup(Draggable);

    expect(document.querySelector('#draggable-live-region')).not.toBeNull();
  });
});
