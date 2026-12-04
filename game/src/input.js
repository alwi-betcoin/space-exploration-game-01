// Starlight Survey — keyboard and mouse input.
// One job: turn keys and clicks into the plain input object world.js steps.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    thrustX: 0,
    thrustY: 0,
    scanHeld: false,
    target: null,
    pausePressed: false,
    startPressed: false,
  };

  function recompute() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    input.thrustX = x;
    input.thrustY = y;
    input.scanHeld = keys.has('Space') || keys.has('KeyE');
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'KeyP' && !e.repeat) input.pausePressed = true;
    if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) input.startPressed = true;
    keys.add(e.code);
    recompute();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    recompute();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    recompute();
  });

  // Click a point in space to set a nav target; the ship flies there itself.
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    input.clickX = (e.clientX - rect.left) * scaleX;
    input.clickY = (e.clientY - rect.top) * scaleY;
    input.clicked = true;
  });

  return input;
}
