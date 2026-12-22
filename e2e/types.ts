// Code as users write it. It only has to compile
import {
  Draggable,
  Droppable,
  Plugins,
  Sensors,
  Sortable,
  Swappable,
} from '@shopify/draggable';

const lists = document.querySelectorAll('ul');
const sortable = new Sortable(lists, {
  draggable: 'li',
  ignore: 'input',
  exclude: {
    sensors: [Sensors.KeyboardSensor],
    plugins: [Draggable.Plugins.Focusable],
  },
  sensors: [Sensors.ForceTouchSensor],
  plugins: [Plugins.SortAnimation, Plugins.SwapAnimation],
  classes: {mirror: ['mirror', 'shadow']},
  announcements: {'drag:start': (event) => `Took ${event.source.id}`},
  swapAnimation: {horizontal: true},
});

sortable
  .on('drag:stopped', (event) => console.log(event.over))
  .on('sortable:sort', (event) => console.log(event.currentIndex, event.over));
sortable.cancel({revert: true});

new Droppable(lists, {dropzone: '.zone', classes: {'droppable:occupied': 'full'}});
new Swappable(lists).addSensor(Sensors.DragSensor);
new Draggable().destroy();
