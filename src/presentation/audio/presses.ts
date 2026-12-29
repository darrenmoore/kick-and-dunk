/** Whether anything is pressed on any gamepad, known to the browser or not. */
const isPadPressed = () => navigator.getGamepads().some((pad) => pad?.buttons.some(({ pressed }) => pressed));

/**
 * Calls `listener` at every press of a mouse, a finger, a key or a gamepad's button. Nobody announces a gamepad's
 * buttons, so they are looked at once for each picture. Returns the function that stops it.
 */
export function onAnyPress(listener: () => void): () => void {
  let frame = 0;
  let wasPressed = false;
  const look = () => {
    frame = requestAnimationFrame(look);
    const isPressed = isPadPressed();
    if (isPressed && !wasPressed) listener();
    wasPressed = isPressed;
  };
  look();
  const heard = () => listener();
  window.addEventListener('pointerdown', heard);
  window.addEventListener('keydown', heard);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('pointerdown', heard);
    window.removeEventListener('keydown', heard);
  };
}
