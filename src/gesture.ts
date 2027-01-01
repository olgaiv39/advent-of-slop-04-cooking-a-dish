export type GestureStage = 'Peel' | 'Grate' | 'Season';
export type Stroke = { id: number; stage: GestureStage; x: number; y: number; remainder: number };
export const strokeDistance = 43;

// Path length is measured in authored canvas units, retaining any partial stroke.
export function sampleStroke(stroke: Stroke, x: number, y: number): number {
  const dx = x - stroke.x, dy = y - stroke.y;
  const travel = stroke.remainder + (stroke.stage === 'Grate' ? Math.abs(dy) : Math.hypot(dx, dy));
  if (!Number.isFinite(travel)) return 0;
  stroke.x = x;
  stroke.y = y;
  const units = Math.floor(travel / strokeDistance);
  stroke.remainder = travel % strokeDistance;
  return units;
}
