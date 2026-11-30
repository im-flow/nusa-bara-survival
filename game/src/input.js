// Nusa Bara — keyboard and mouse. WASD/arrows move, click gathers or attacks,
// E interacts, 1-8 pick a hotbar slot, C crafts, F builds, Space dodges,
// P pauses, M mutes. Mouse position is kept in world coordinates for the
// build ghost preview.
export function createInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false,
    dodge: false, mouseX: 0, mouseY: 0, worldX: 0, worldY: 0,
    clicked: false, pressed: {},
  };
  const keyMap = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  };
  window.addEventListener('keydown', (e) => {
    if (keyMap[e.key] || e.code === 'Space') e.preventDefault();
    const mapped = keyMap[e.code];
    if (mapped) input[mapped] = true;
    if (e.code === 'Space' && !e.repeat) input.dodge = true;
    if (!e.repeat) input.pressed[e.code] = true;
  });
  window.addEventListener('keyup', (e) => {
    const mapped = keyMap[e.code];
    if (mapped) input[mapped] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    e.preventDefault();
    input.clicked = true;
    input.mouseX = e.clientX - canvas.getBoundingClientRect().left;
    input.mouseY = e.clientY - canvas.getBoundingClientRect().top;
  });
  // Keep focus on the canvas so arrow keys and space never scroll the page.
  canvas.addEventListener('click', () => canvas.focus());
  return input;
}

// Read and clear one-shot key presses at the end of each frame.
export function consumePress(input, code) {
  if (input.pressed[code]) {
    input.pressed[code] = false;
    return true;
  }
  return false;
}

export function clearPresses(input) {
  for (const key of Object.keys(input.pressed)) input.pressed[key] = false;
  input.clicked = false;
  input.dodge = false;
}
