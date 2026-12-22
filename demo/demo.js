/* global Draggable */
const lists = document.querySelectorAll('.songs');
const heard = document.querySelector('#heard');

function length(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function add() {
  lists.forEach((list) => {
    const seconds = [...list.querySelectorAll('li')]
      .filter((song) => !song.matches('.draggable--original, .draggable-mirror'))
      .reduce((sum, song) => sum + Number(song.dataset.seconds), 0);

    list.parentNode.querySelector('output').textContent = length(seconds);
  });
}

document.querySelectorAll('.songs li').forEach((song) => {
  song.dataset.length = length(Number(song.dataset.seconds));
});
add();

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sortable = new Draggable.Sortable(lists, {
  draggable: 'li',
  plugins: calm ? [] : [Draggable.Plugins.SortAnimation],
  mirror: {constrainDimensions: true},
});

sortable.on('drag:start', ({sensorEvent}) => {
  document.body.classList.toggle(
    'by-keyboard',
    sensorEvent.originalEvent.type === 'keydown',
  );
});
sortable.on('sortable:sorted', () => requestAnimationFrame(add));
sortable.on('drag:stopped', () => requestAnimationFrame(add));

new MutationObserver((changes) => {
  changes.forEach(({addedNodes}) =>
    addedNodes.forEach((node) => {
      heard.textContent = node.textContent;
    }),
  );
}).observe(document.querySelector('#draggable-live-region'), {childList: true});
