// Keep the native click for audio playback, including on iOS Safari.
const stopGesture = (event) => event.stopPropagation();

export const speakerEvents = {
  onTouchStart: stopGesture,
  onTouchEnd: stopGesture,
  onPointerDown: stopGesture,
  onPointerUp: stopGesture,
};
