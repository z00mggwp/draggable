> **Note:** This fork is no longer actively maintained. The code and releases stay available.

# Draggable

Drag and drop, sorting and swapping for the mouse, touch **and the keyboard**.

[![CI](https://github.com/z00mggwp/draggable/actions/workflows/ci.yml/badge.svg)](https://github.com/z00mggwp/draggable/actions/workflows/ci.yml)

![Two sides of a mixtape. A song is being moved with the keyboard, and the page shows what a screen reader says.](demo/keyboard.png)

This is a maintained fork of [Shopify/draggable](https://github.com/Shopify/draggable), which was archived in December 2025. It is not connected to Shopify. The API is the same, so your code stays as it is.

## What is different from 1.2.1

- **Keyboard.** <kbd>Tab</kbd> to an element, <kbd>Space</kbd> or <kbd>Enter</kbd> picks it up, the arrow keys move it, <kbd>Space</kbd>, <kbd>Enter</kbd> or <kbd>Tab</kbd> drops it, <kbd>Esc</kbd> puts it back. It works in `Sortable`, `Swappable`, `Droppable` and plain `Draggable`, without an option to set. It needs something to focus, which the `Focusable` plugin takes care of.
- **The mirror stays under the pointer** when a parent has a CSS `zoom`, `transform`, `filter`, `backdrop-filter` or `container-type`.
- **Touch** ignores a second finger, does not leave a second copy behind, and reports positions relative to the window like the mouse does.
- **Links** are not followed after they were dragged.
- `ignore: 'input, button'` names elements that dragging must not start from.
- `cancel({revert: true})` puts the element back, and `destroy()` does so by itself.
- `drag:stop` and `drag:stopped` tell what the element was `over`.
- `SortAnimation` and `SwapAnimation` no longer fail when an element changes its container.
- Screen readers hear announcements even when the library is loaded late.

The full list is in the [changelog](CHANGELOG.md).

## Install

There is no npm package of this fork yet. Install the file from the [latest release](https://github.com/z00mggwp/draggable/releases/latest). It takes the place of the original package, so `import ... from '@shopify/draggable'` keeps working:

```bash
npm install https://github.com/z00mggwp/draggable/releases/download/v1.3.0/draggable.tgz
```

Without a bundler, download `draggable.min.js` from the same release:

```html
<ul>
  <li>One</li>
  <li>Two</li>
</ul>

<script src="draggable.min.js"></script>
<script>
  new Draggable.Sortable(document.querySelectorAll('ul'), {draggable: 'li'});
</script>
```

Every change is tested in Chromium, Firefox and WebKit, the engine of Safari. Touch is tested in Chromium only.

## Documentation

You can find the documentation for each module within their respective directories.

- [Draggable](src/Draggable)
  - [DragEvent](src/Draggable/DragEvent)
  - [DraggableEvent](src/Draggable/DraggableEvent)
  - [Plugins](src/Draggable/Plugins)
    - [Announcement](src/Draggable/Plugins/Announcement)
    - [Focusable](src/Draggable/Plugins/Focusable)
    - [Mirror](src/Draggable/Plugins/Mirror)
    - [MirrorEvent](src/Draggable/Plugins/Mirror/MirrorEvent)
    - [Scrollable](src/Draggable/Plugins/Scrollable)
  - [Sensors](src/Draggable/Sensors)
    - [DragSensor](src/Draggable/Sensors/DragSensor)
    - [ForceTouchSensor](src/Draggable/Sensors/ForceTouchSensor)
    - [KeyboardSensor](src/Draggable/Sensors/KeyboardSensor)
    - [MouseSensor](src/Draggable/Sensors/MouseSensor)
    - [Sensor](src/Draggable/Sensors/Sensor)
    - [SensorEvent](src/Draggable/Sensors/SensorEvent)
    - [TouchSensor](src/Draggable/Sensors/TouchSensor)
- [Droppable](src/Droppable)
  - [DroppableEvent](src/Droppable/DroppableEvent)
- [Plugins](src/Plugins)
  - [Collidable](src/Plugins/Collidable)
  - [ResizeMirror](src/Plugins/ResizeMirror)
  - [Snappable](src/Plugins/Snappable)
  - [SwapAnimation](src/Plugins/SwapAnimation)
  - [SortAnimation](src/Plugins/SortAnimation)
- [Sortable](src/Sortable)
  - [SortableEvent](src/Sortable/SortableEvent)
- [Swappable](src/Swappable)
  - [SwappableEvent](src/Swappable/SwappableEvent)

### TypeScript

Draggable includes TypeScript definitions. [Documentation](doc/typescript.md)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Good places to start are marked [good first issue](https://github.com/z00mggwp/draggable/issues?q=is%3Aissue+label%3A%22good+first+issue%22).

## Copyright

Copyright (c) 2018-present Shopify. MIT license, see [LICENSE.md](LICENSE.md).
