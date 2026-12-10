export const headingFromTurn = (turn) => ((180 - turn * 180 / Math.PI) % 360 + 360) % 360;

export function monumentTurn(world, id, fallback) {
  const heading = world.monumentHeadings?.[id];
  return Number.isFinite(heading) && heading >= 0 && heading < 360 ? Math.PI - heading * Math.PI / 180 : fallback;
}
