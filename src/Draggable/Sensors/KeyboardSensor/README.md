## KeyboardSensor

Picks up the focused draggable element and moves it with keys. It is included by default.

| Key                                  | What it does                                          |
| ------------------------------------ | ----------------------------------------------------- |
| <kbd>Space</kbd>, <kbd>Enter</kbd>   | Picks the element up, or drops it                     |
| Arrow keys                           | Move over the nearest element in that direction       |
| <kbd>Tab</kbd>, or a press of the mouse | Drops the element                                  |
| <kbd>Esc</kbd>                       | Puts the element back. `sensorEvent.canceled()` is `true` in `drag:stop` |

- Elements need the focus. The `Focusable` plugin sets `tabindex` when the instance is created.
- With the option `handle`, both the element and its handle can have the focus.
- Keys pressed in a field, link or button inside of the element are left alone, and so is enter on a link.
- Arrow keys reach other draggable elements, empty containers and, in `Droppable`, free dropzones.

### Leaving it out

```js
new Draggable(containers, {
  exclude: {sensors: [Draggable.Sensors.KeyboardSensor]},
});
```
