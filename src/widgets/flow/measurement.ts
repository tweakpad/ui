// Reading a transformed box back through zoom can move it across a layout rounding boundary.
// Retain an existing measurement within a fraction of a CSS pixel, never a size or port hint.
export const stableMeasurement = (value: number, previous: number): number =>
  Math.abs(value - previous) < 1 / 32 ? previous : value;
