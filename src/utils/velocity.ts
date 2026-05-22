export const clampVelocity = (value: unknown): number => {
  if (value === undefined || value === null || typeof value !== 'number' || Number.isNaN(value)) {
    return 100;
  }
  return Math.max(1, Math.min(127, Math.round(value)));
};
