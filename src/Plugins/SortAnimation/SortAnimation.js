import AbstractPlugin from 'shared/AbstractPlugin';

const onSortableSorted = Symbol('onSortableSorted');
const onSortableSort = Symbol('onSortableSort');

/**
 * SortAnimation default options
 * @property {Object} defaultOptions
 * @property {Number} defaultOptions.duration
 * @property {String} defaultOptions.easingFunction
 * @type {Object}
 */
export const defaultOptions = {
  duration: 150,
  easingFunction: 'ease-in-out',
};

/**
 * SortAnimation plugin adds sort animation for sortable
 * @class SortAnimation
 * @module SortAnimation
 * @extends AbstractPlugin
 */
export default class SortAnimation extends AbstractPlugin {
  /**
   * SortAnimation constructor.
   * @constructs SortAnimation
   * @param {Draggable} draggable - Draggable instance
   */
  constructor(draggable) {
    super(draggable);

    /**
     * SortAnimation options
     * @property {Object} options
     * @property {Number} defaultOptions.duration
     * @property {String} defaultOptions.easingFunction
     * @type {Object}
     */
    this.options = {
      ...defaultOptions,
      ...this.getOptions(),
    };

    /**
     * Last animation frame
     * @property {Number} lastAnimationFrame
     * @type {Number}
     */
    this.lastAnimationFrame = null;
    this.lastElements = [];

    this[onSortableSorted] = this[onSortableSorted].bind(this);
    this[onSortableSort] = this[onSortableSort].bind(this);
  }

  /**
   * Attaches plugins event listeners
   */
  attach() {
    this.draggable.on('sortable:sort', this[onSortableSort]);
    this.draggable.on('sortable:sorted', this[onSortableSorted]);
  }

  /**
   * Detaches plugins event listeners
   */
  detach() {
    this.draggable.off('sortable:sort', this[onSortableSort]);
    this.draggable.off('sortable:sorted', this[onSortableSorted]);
  }

  /**
   * Returns options passed through draggable
   * @return {Object}
   */
  getOptions() {
    return this.draggable.options.sortAnimation || {};
  }

  /**
   * Remembers where everything is, in all containers
   * @param {SortableSortEvent} sortableEvent
   */
  [onSortableSort]({dragEvent}) {
    this.lastElements = this.draggable
      .getDraggableElements()
      .filter((element) => element !== dragEvent.source)
      .map((element) => ({
        element,
        offsetTop: element.offsetTop,
        offsetLeft: element.offsetLeft,
      }));
  }

  /**
   * Lets everything that has been moved slide from where it was
   */
  [onSortableSorted]() {
    const {lastElements} = this;

    cancelAnimationFrame(this.lastAnimationFrame);

    // Can be done in a separate frame
    this.lastAnimationFrame = requestAnimationFrame(() => {
      lastElements.forEach((last) => animate(last, this.options));
    });
  }
}

/**
 * Animates an element from its last place
 * @param {Object} last
 * @param {HTMLElement} last.element
 * @param {Number} last.offsetTop
 * @param {Number} last.offsetLeft
 * @param {Object} options
 * @param {Number} options.duration
 * @param {String} options.easingFunction
 * @private
 */
function animate({element, offsetTop, offsetLeft}, {duration, easingFunction}) {
  const x = offsetLeft - element.offsetLeft;
  const y = offsetTop - element.offsetTop;

  if (!x && !y) {
    return;
  }

  element.style.transition = 'none';
  element.style.pointerEvents = 'none';
  element.style.transform = `translate3d(${x}px, ${y}px, 0)`;

  requestAnimationFrame(() => {
    element.addEventListener('transitionend', resetElement);
    element.addEventListener('transitioncancel', resetElement);
    element.style.transition = `transform ${duration}ms ${easingFunction}`;
    element.style.transform = '';
  });
}

/**
 * Resets animation style properties after animation has completed
 * @param {TransitionEvent} event
 * @private
 */
function resetElement({target, currentTarget}) {
  // Something inside of the element has its own transition
  if (target !== currentTarget) {
    return;
  }

  target.style.transition = '';
  target.style.pointerEvents = '';
  target.removeEventListener('transitionend', resetElement);
  target.removeEventListener('transitioncancel', resetElement);
}
