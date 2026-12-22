import {closest} from 'shared/utils';

import Sensor from '../Sensor';
import {
  DragStartSensorEvent,
  DragMoveSensorEvent,
  DragStopSensorEvent,
} from '../SensorEvent';

const onKeyDown = Symbol('onKeyDown');
const onKeyDownWhileDragging = Symbol('onKeyDownWhileDragging');
const onMouseDown = Symbol('onMouseDown');
const pickUp = Symbol('pickUp');
const step = Symbol('step');
const drop = Symbol('drop');
const move = Symbol('move');
const reset = Symbol('reset');
const findTargets = Symbol('findTargets');

const directions = {
  ArrowUp: {x: 0, y: -1},
  ArrowDown: {x: 0, y: 1},
  ArrowLeft: {x: -1, y: 0},
  ArrowRight: {x: 1, y: 0},
};

/**
 * This sensor picks up the focused draggable element with space or enter, moves it with the arrow keys,
 * drops it with space, enter or tab, and puts it back with escape
 * @class KeyboardSensor
 * @module KeyboardSensor
 * @extends Sensor
 */
export default class KeyboardSensor extends Sensor {
  /**
   * KeyboardSensor constructor.
   * @constructs KeyboardSensor
   * @param {HTMLElement[]|NodeList|HTMLElement} containers - Containers
   * @param {Object} options - Options
   */
  constructor(containers = [], options = {}) {
    super(containers, options);

    /**
     * What the source was moved over last
     * @property lastTarget
     * @type {HTMLElement|null}
     */
    this.lastTarget = null;

    this[onKeyDown] = this[onKeyDown].bind(this);
    this[onKeyDownWhileDragging] = this[onKeyDownWhileDragging].bind(this);
    this[onMouseDown] = this[onMouseDown].bind(this);
  }

  /**
   * Attaches sensors event listeners to the DOM
   */
  attach() {
    document.addEventListener('keydown', this[onKeyDown]);
    // Comes first, so that escape does not close a dialog as well
    document.addEventListener('keydown', this[onKeyDownWhileDragging], true);
  }

  /**
   * Detaches sensors event listeners to the DOM
   */
  detach() {
    document.removeEventListener('keydown', this[onKeyDown]);
    document.removeEventListener('keydown', this[onKeyDownWhileDragging], true);
    document.removeEventListener('mousedown', this[onMouseDown], true);
  }

  /**
   * Key down handler
   * @private
   * @param {KeyboardEvent} event - Key down event
   */
  [onKeyDown](event) {
    const isPickKey = event.key === ' ' || event.key === 'Enter';

    if (
      isPickKey &&
      !this.dragging &&
      !event.repeat &&
      !event.defaultPrevented &&
      !hasModifier(event)
    ) {
      this[pickUp](event);
    }
  }

  /**
   * Key down handler while an element is dragged
   * @private
   * @param {KeyboardEvent} event - Key down event
   */
  [onKeyDownWhileDragging](event) {
    if (!this.dragging || hasModifier(event)) {
      return;
    }

    // Somebody else has stopped dragging
    if (!this.source.isConnected) {
      this[reset]();
      return;
    }

    if (directions[event.key]) {
      event.preventDefault();
      this[step](directions[event.key], event);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this[drop](event, {revert: true});
    } else if (event.key === 'Tab') {
      this[drop](event);
    } else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();

      if (!event.repeat) {
        this[drop](event);
      }
    }
  }

  /**
   * The mouse takes over
   * @private
   * @param {MouseEvent} event - Mouse down event
   */
  [onMouseDown](event) {
    this[drop](event);
  }

  /**
   * Starts to drag the focused element
   * @private
   * @param {KeyboardEvent} event - Key down event
   */
  [pickUp](event) {
    const {draggable, handle} = this.options;
    const {target} = event;
    const container = closest(target, this.containers);
    const originalSource = container && closest(target, draggable);

    if (!originalSource) {
      return;
    }

    const isHandle = Boolean(handle) && closest(target, handle) === target;

    // Keys that are pressed in a field, link or button inside of the element are not for us
    if (target !== originalSource && !isHandle) {
      return;
    }

    // Enter follows a link
    if (event.key === 'Enter' && target.hasAttribute('href') && !isHandle) {
      return;
    }

    event.preventDefault();

    const {x, y} = centerOf(originalSource);
    const dragStartEvent = new DragStartSensorEvent({
      clientX: x,
      clientY: y,
      // An element with a handle that has the focus itself is dragged as well
      target:
        typeof handle === 'string' && !isHandle
          ? target.querySelector(handle) || target
          : target,
      container,
      originalSource,
      originalEvent: event,
    });

    this.focused = target;
    this.originalSource = originalSource;
    this.currentContainer = container;
    this.lastTarget = null;
    this.trigger(container, dragStartEvent);
    this.dragging = !dragStartEvent.canceled();
    this.source = dragStartEvent.source || originalSource;

    if (this.dragging) {
      document.addEventListener('mousedown', this[onMouseDown], true);
    } else {
      this[reset]();
      target.focus();
    }
  }

  /**
   * Moves over the nearest element in a direction
   * @private
   * @param {Object} direction - Direction
   * @param {KeyboardEvent} event - Key down event
   */
  [step](direction, event) {
    const {source} = this;
    const from = centerOf(this.lastTarget || source);
    const target = nearest(from, direction, this[findTargets](source));

    if (!target) {
      return;
    }

    if (target.scrollIntoView) {
      target.scrollIntoView({block: 'nearest', inline: 'nearest'});
    }

    this[move](target, event);

    const hasMoved =
      source.parentNode !== this.sourceParent ||
      source.nextElementSibling !== this.sourceSibling;

    if (hasMoved) {
      // The source is where the target was. A pointer would be over the source now
      this.lastTarget = null;
      this[move](source, event);
    } else {
      this.lastTarget = target;
    }
  }

  /**
   * Triggers a move over an element
   * @private
   * @param {HTMLElement} target - Element to move over
   * @param {Event} originalEvent - Original event
   */
  [move](target, originalEvent) {
    const {source} = this;

    this.sourceParent = source.parentNode;
    this.sourceSibling = source.nextElementSibling;

    const {x, y} = centerOf(target);

    this.trigger(
      this.currentContainer,
      new DragMoveSensorEvent({
        clientX: x,
        clientY: y,
        target,
        container: this.currentContainer,
        originalEvent,
      }),
    );
  }

  /**
   * Stops dragging
   * @private
   * @param {Event} originalEvent - Original event
   * @param {Object} options - Options
   * @param {Boolean} options.revert - Put the element back
   */
  [drop](originalEvent, {revert = false} = {}) {
    const target = this.lastTarget || this.source;
    const {x, y} = centerOf(target);
    const {focused} = this;
    const dragStopEvent = new DragStopSensorEvent({
      clientX: x,
      clientY: y,
      target,
      container: this.currentContainer,
      originalEvent,
    });

    if (revert) {
      dragStopEvent.cancel();
    }

    this.trigger(this.currentContainer, dragStopEvent);

    this[reset]();

    // The element was hidden meanwhile, and hidden elements lose the focus
    if (originalEvent.type === 'keydown') {
      focused.focus();
    }
  }

  /**
   * Forgets the dragged element
   * @private
   */
  [reset]() {
    document.removeEventListener('mousedown', this[onMouseDown], true);
    this.dragging = false;
    this.currentContainer = null;
    this.originalSource = null;
    this.source = null;
    this.lastTarget = null;
    this.focused = null;
  }

  /**
   * Everything one can move over: other draggable elements, dropzones and empty containers
   * @private
   * @param {HTMLElement} source - Dragged element
   * @return {HTMLElement[]}
   */
  [findTargets](source) {
    const {draggable, dropzone} = this.options;
    const targets = [];

    for (const container of this.containers) {
      const elements = dropzone
        ? findDropzones(container, dropzone).filter(
            (element) =>
              !element.contains(source) &&
              // One can always go back to where the element came from
              (element.contains(this.originalSource) ||
                !this.hasClass(element, 'droppable:occupied')),
          )
        : [...container.querySelectorAll(draggable)].filter(
            (element) =>
              element !== this.originalSource &&
              !this.hasClass(element, 'mirror'),
          );

      targets.push(...(elements.length || dropzone ? elements : [container]));
    }

    return targets.filter(
      (element) => element !== source && element !== this.lastTarget,
    );
  }

  /**
   * @param {HTMLElement} element - Element
   * @param {String} name - Name of a class in the options
   * @return {Boolean}
   */
  hasClass(element, name) {
    const classes = this.options.classes && this.options.classes[name];

    return (
      Boolean(classes) &&
      [].concat(classes).every((value) => element.classList.contains(value))
    );
  }
}

function hasModifier({ctrlKey, metaKey, altKey, isComposing}) {
  return ctrlKey || metaKey || altKey || isComposing;
}

function findDropzones(container, dropzone) {
  if (typeof dropzone === 'string') {
    return [...container.querySelectorAll(dropzone)];
  } else if (typeof dropzone === 'function') {
    return [...dropzone()].filter((element) => container.contains(element));
  } else if (dropzone instanceof HTMLElement) {
    return container.contains(dropzone) ? [dropzone] : [];
  }
  return [...dropzone].filter((element) => container.contains(element));
}

function centerOf(element) {
  const {left, top, width, height} = element.getBoundingClientRect();

  return {x: left + width / 2, y: top + height / 2};
}

function nearest(from, direction, elements) {
  let best = null;
  let bestScore = Infinity;

  elements.forEach((element) => {
    const {x, y} = centerOf(element);
    const ahead = (x - from.x) * direction.x + (y - from.y) * direction.y;
    const aside = Math.abs(
      (x - from.x) * direction.y + (y - from.y) * direction.x,
    );
    // What lies straight ahead comes before what is closer but to the side
    const score = ahead + aside * 2;

    if (ahead > 1 && score < bestScore) {
      best = element;
      bestScore = score;
    }
  });

  return best;
}
