import type { Boundary, Edge, Node, Position, Viewport } from "../core/contracts";
import { clientToWorld, snapWorld } from "../core/geometry";
import type { Rect } from "../core/graph";
import type { Immutable } from "../core/immutable";
import { componentFor } from "../core/registry";

import { hitVisual, visualOf } from "../core/visual";
import { connectorStubLength, worldAnchor, type Anchor } from "../core/routes";
import type { Endpoint } from "../core/edge-edits";

import type { Scene } from "../core/scene";
export { buildScene, projectConnection, type Scene, type SceneEdge } from "../core/scene";
export type SceneAnchor = Anchor & { endpoint: Endpoint };

const addStroke = ({ x, y, width, height }: Rect, pad: number): Rect =>
  ({ x: x - pad, y: y - pad, width: width + 2 * pad, height: height + 2 * pad });

export function rectBetween(a: Position, b: Position): Rect {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}

export function connectionAnchor(scene: Pick<Scene, "nodes">, endpoint: Endpoint) {
  const node = scene.nodes.find(({ item }) => item.id === endpoint.nodeId);
  return node && worldAnchor(node.item, node.rect, endpoint.handleId);
}

export function connectionAnchors(scene: Scene): SceneAnchor[] {
  return scene.nodes.flatMap(({ item, rect }) => componentFor(item.type).allowedHandles.map((handleId) => ({
    ...worldAnchor(item, rect, handleId)!, endpoint: { nodeId: item.id, handleId },
  })));
}

// CI-10/21. Align facing connection points in world space, with a screen-space snap distance.
export function connectorAlignment(scene: Scene, id: string, rect: Rect, delta: Position, zoom: number, grid: boolean) {
  const along = grid ? snapWorld({ x: rect.x + delta.x, y: rect.y + delta.y }) : undefined;
  let best: { axis: keyof Position; offset: number; distance: number } | undefined;
  for (const { item, source, target } of scene.edges) {
    const moving = id === item.source.nodeId ? source : id === item.target.nodeId ? target : undefined;
    if (!moving) continue;
    const fixed = moving === source ? target : source;
    const direction = moving.direction;
    if (direction.x !== -fixed.direction.x || direction.y !== -fixed.direction.y) continue;
    const travel = direction.x ? "x" : "y";
    const axis = travel === "x" ? "y" : "x";
    const offset = fixed.point[axis] - moving.point[axis];
    const distance = Math.abs(offset - delta[axis]) * zoom;
    const travelDelta = along ? along[travel] - rect[travel] : delta[travel];
    const gap = (fixed.point[travel] - moving.point[travel] - travelDelta) * direction[travel];
    const minGap = item.route === "orthogonal" ? 2 * connectorStubLength(item.style.strokeWidth) : 0;
    if (gap > 0 && gap >= minGap && distance <= 24 && (!best || distance < best.distance)) best = { axis, offset, distance };
  }
  return best;
}

export type AlignmentGuide = { axis: keyof Position; coordinate: number; offset: number; target: Rect; center: boolean };
type SceneObjects = Pick<Scene, "nodes" | "groups">;
type SceneObject = Scene["nodes"][number] | Scene["groups"][number];

function siblingRects(scene: SceneObjects, moving: SceneObject) {
  return [...scene.nodes, ...scene.groups]
    .filter(({ item }) => item.id !== moving.item.id && item.parentId === moving.item.parentId)
    .map(({ rect }) => rect);
}

export function movementGuides(scene: SceneObjects, moving: SceneObject, delta: Position, visible: Rect, zoom: number) {
  return alignmentGuides(scene, moving, delta, visible, zoom);
}

export function resizeGuides(scene: SceneObjects, moving: SceneObject, previous: Rect, zoom: number) {
  return alignmentGuides(scene, moving, { x: 0, y: 0 }, undefined, zoom, previous);
}

// DGS-07 alignment guides compare canonical boxes in the current hierarchy scope.
function alignmentGuides(scene: SceneObjects, moving: SceneObject,
  delta: Position, visible: Rect | undefined, zoom: number, previous?: Rect): AlignmentGuide[] {
  const { item, rect } = moving;
  const scope = previous ? undefined : item.parentId ? scene.groups.find(({ item: group }) => group.id === item.parentId)?.rect : visible;
  const siblings = siblingRects(scene, moving);
  const guides: AlignmentGuide[] = [];
  for (const axis of ["x", "y"] as const) {
    const length = axis === "x" ? "width" : "height";
    const cross = axis === "x" ? "y" : "x";
    const crossLength = axis === "x" ? "height" : "width";
    const fractions = previous ? [0, 1].filter((fraction) =>
      Math.abs(rect[axis] + fraction * rect[length] - previous[axis] - fraction * previous[length]) > 1e-6) : [0, .5, 1];
    if (!fractions.length) continue;
    let best: AlignmentGuide | undefined;
    let bestDistance = 6 / zoom;
    let bestGap = Infinity;
    function consider(target: Rect, fraction: number, movingFraction: number, center: boolean) {
      const coordinate = target[axis] + fraction * target[length];
      const offset = coordinate - (rect[axis] + movingFraction * rect[length]);
      const distance = Math.abs(offset - delta[axis]);
      const crossPosition = rect[cross] + delta[cross];
      const gap = Math.max(0, target[cross] - crossPosition - rect[crossLength],
        crossPosition - target[cross] - target[crossLength]);
      if (distance > bestDistance || (best && distance === bestDistance && gap >= bestGap)) return;
      best = { axis, coordinate, offset, target, center };
      bestDistance = distance;
      bestGap = gap;
    }
    if (scope) consider(scope, .5, .5, true);
    for (const sibling of siblings) {
      for (const fraction of fractions) {
        consider(sibling, fraction, fraction, false);
        if (previous) consider(sibling, 1 - fraction, fraction, false);
      }
    }
    if (best) guides.push(best);
  }
  return guides;
}

type Gap = { start: number; end: number; near: number; far: number; other: Rect };

// DGS-07 spacing is measured edge to edge from the validated transform preview.
export function spacingGuides(scene: SceneObjects, moving: SceneObject) {
  const siblings = siblingRects(scene, moving);
  return (["x", "y"] as const).flatMap((axis) => {
    const cross = axis === "x" ? "y" : "x";
    const length = axis === "x" ? "width" : "height";
    const crossLength = axis === "x" ? "height" : "width";
    function nearest(rect: Rect, before: boolean, band = { near: rect[cross], far: rect[cross] + rect[crossLength] }) {
      let best: Gap | undefined;
      for (const other of siblings) {
        if (other === rect) continue;
        const start = before ? other[axis] + other[length] : rect[axis] + rect[length];
        const end = before ? rect[axis] : other[axis];
        const near = Math.max(band.near, other[cross]);
        const far = Math.min(band.far, other[cross] + other[crossLength]);
        if (start <= end && near < far && (!best || end - start < best.end - best.start)) {
          best = { start, end, near, far, other };
        }
      }
      return best;
    }
    const before = nearest(moving.rect, true);
    const after = nearest(moving.rect, false);
    const first = before ?? (after && nearest(after.other, false, after));
    const second = after ?? (before && nearest(before.other, true, before));
    const sharedNear = first && second ? Math.max(first.near, second.near) : 0;
    const sharedFar = first && second ? Math.min(first.far, second.far) : 0;
    const matched = !!first && !!second && sharedNear < sharedFar &&
      Math.abs((first.end - first.start) - (second.end - second.start)) < 1e-6;
    return [first, second].flatMap((gap) => gap ? [{
      axis, start: gap.start, end: gap.end, coordinate: matched ? (sharedNear + sharedFar) / 2 : (gap.near + gap.far) / 2,
      matched,
    }] : []);
  });
}

const contains = (box: Rect, point: Position) =>
  point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height;
const inside = (area: Rect, box: Rect) =>
  contains(area, box) && contains(area, { x: box.x + box.width, y: box.y + box.height });

function distance(point: Position, a: Position, b: Position): number {
  const x = b.x - a.x;
  const y = b.y - a.y;
  const length = x * x + y * y;
  const t = length ? Math.max(0, Math.min(1, ((point.x - a.x) * x + (point.y - a.y) * y) / length)) : 0;
  return Math.hypot(point.x - a.x - t * x, point.y - a.y - t * y);
}
function roundedContains(box: Rect, point: Position, padding: number) {
  const corner = Math.min(8, box.width / 2, box.height / 2);
  const x = Math.max(box.x + corner, Math.min(point.x, box.x + box.width - corner));
  const y = Math.max(box.y + corner, Math.min(point.y, box.y + box.height - corner));
  return Math.hypot(point.x - x, point.y - y) <= corner + padding;
}

// DGS-07 §4. Layers remain stable even when React Flow reorders its internal DOM.
export function hitTest(scene: Scene, point: Position, zoom: number): string | null {
  for (const edge of scene.edges.toReversed()) if (edge.label && contains(edge.label.box, point)) return edge.item.id;
  for (const group of scene.groups.toReversed()) if (group.title && contains(group.title, point)) return group.item.id;
  for (const node of scene.nodes.toReversed()) {
    if (hitVisual(visualOf(node.item), node.item.size, { x: point.x - node.rect.x, y: point.y - node.rect.y },
      node.item.style.strokeWidth / 2 + 2 / zoom)) return node.item.id;
  }
  for (const edge of scene.edges.toReversed()) {
    const tolerance = Math.max(6 / zoom, edge.item.style.strokeWidth / 2 + 4 / zoom);
    if (edge.points.slice(1).some((p, i) => distance(point, edge.points[i], p) <= tolerance)) return edge.item.id;
  }
  for (const group of scene.groups.toReversed()) {
    const tolerance = Math.max(4 / zoom, group.item.style.strokeWidth / 2);
    if (roundedContains(group.rect, point, tolerance) && !contains(addStroke(group.rect, -tolerance), point)) return group.item.id;
  }
  return null;
}

export const objectsIn = (scene: Scene, area?: Rect) => [...scene.groups, ...scene.nodes, ...scene.edges]
  .filter(({ bounds }) => !area || inside(area, bounds)).map(({ item }) => item.id);

export function objectName(item: Immutable<Node | Boundary | Edge>, scene: Scene) {
  if ("title" in item) return item.title || "Boundary";
  if ("type" in item) return item.label || componentFor(item.type).displayName;
  if (item.label) return item.label;
  const label = (id: string) => scene.nodes.find(({ item }) => item.id === id)?.item.label || "Node";
  return `${label(item.source.nodeId)} → ${label(item.target.nodeId)}`;
}

export const originView: Viewport = { x: 0, y: 0, zoom: 1 };
const clampZoom = (zoom: number) => Math.min(2, Math.max(.25, zoom));
export const clampTranslation = (value: number) => Math.min(4e6, Math.max(-4e6, value));
export function zoomAt(view: Viewport, requested: number, pivot: Position): Viewport {
  const zoom = clampZoom(requested);
  const world = clientToWorld(pivot, view, originView);
  return { x: clampTranslation(pivot.x - world.x * zoom), y: clampTranslation(pivot.y - world.y * zoom), zoom };
}
export function fitScene(bounds: Rect | null, width: number, height: number) {
  if (!bounds || width <= 0 || height <= 0) return { view: originView, cropped: false };
  const pad = Math.min(48, Math.min(width, height) / 4);
  const requested = Math.min((width - 2 * pad) / Math.max(bounds.width, 1), (height - 2 * pad) / Math.max(bounds.height, 1));
  const zoom = clampZoom(requested);
  return { view: { x: clampTranslation(width / 2 - (bounds.x + bounds.width / 2) * zoom),
    y: clampTranslation(height / 2 - (bounds.y + bounds.height / 2) * zoom), zoom }, cropped: requested < .25 };
}
