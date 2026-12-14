import type { Boundary, Edge, Node, Position } from "./contracts";
import type { Rect } from "./graph";
import { add, subtract } from "./hierarchy";
import type { Immutable } from "./immutable";
import { fail, ok, type Result } from "./validation";
import { approximate, inset, lineMetrics, normals, outlinePoint, visualOf, wrapLines, type Measure } from "./visual";

export type Anchor = { point: Position; direction: Position; rect: Rect; stroke: number; boundary?: true };
type Ink = { points: Position[]; line: Position[]; arrows: Position[][]; bounds: Rect; warning?: string };
const point = (x: number, y: number) => ({ x, y });
const scale = (p: Position, factor: number) => point(p.x * factor, p.y * factor);
const dot = (a: Position, b: Position) => a.x * b.x + a.y * b.y;
const cross = (a: Position, b: Position) => a.x * b.y - a.y * b.x;
const length = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);
const markerLengthFor = (stroke: number) => Math.max(8, 4 * stroke);
export const connectorStubLength = (stroke: number) => Math.max(12, markerLengthFor(stroke) + stroke + 4);
const unit = (a: Position, b: Position) => scale(subtract(b, a), 1 / length(a, b));
const positive = (a: Position, b: Position) => cross(a, b) === 0 && dot(a, b) > 0;
const unavailable = () => fail({ code: "ROUTE_UNAVAILABLE", path: ["edges"], message: "A visible path could not be calculated for these connection points." });
export const anchorMidpoint = (a: Anchor, b: Anchor) => scale(add(a.point, b.point), .5);
export const defaultLabelPaint = { labelOrientation: "horizontal", labelBorder: "none", labelBorderColor: "#64748B",
  labelFill: "#FFFFFF", labelFillOpacity: 1 } as const;

export function worldAnchor(item: Immutable<Node | Boundary>, rect: Rect, id: Edge["source"]["handleId"], offset?: number): Anchor | undefined {
  const shape = visualOf(item);
  const anchor = shape.anchors.find((handle) => handle.id === id);
  return anchor && { point: add(rect, offset === undefined || offset === 50 ? anchor.position : outlinePoint(shape, rect, id, offset)),
    direction: anchor.direction, rect, stroke: item.style.strokeWidth, ...("title" in item && { boundary: true }) };
}

export function freeAnchor(endpoint: Extract<Edge["source"], { nodeId: null }>): Anchor {
  return { point: endpoint.point, direction: normals[endpoint.handleId], rect: { ...endpoint.point, width: 0, height: 0 }, stroke: 0 };
}

function simplify(points: Position[]) {
  const result: Position[] = [];
  for (const vertex of points) {
    const last = result.at(-1);
    if (last && length(last, vertex) === 0) continue;
    if (result.length > 1 && positive(subtract(last!, result.at(-2)!), subtract(vertex, last!))) result.pop();
    result.push(vertex);
  }
  return result;
}

function intersects(a: Position, b: Position, rect: Rect) {
  return a.x === b.x
    ? a.x > rect.x && a.x < rect.x + rect.width && Math.max(a.y, b.y) > rect.y && Math.min(a.y, b.y) < rect.y + rect.height
    : a.y > rect.y && a.y < rect.y + rect.height && Math.max(a.x, b.x) > rect.x && Math.min(a.x, b.x) < rect.x + rect.width;
}

function orthogonal(a: Anchor, b: Anchor, stub: number) {
  const p = add(a.point, scale(a.direction, stub));
  const q = add(b.point, scale(b.direction, stub));
  const x = (p.x + q.x) / 2, y = (p.y + q.y) / 2;
  const xs = [Math.min(a.rect.x, b.rect.x, p.x, q.x) - stub, Math.max(a.rect.x + a.rect.width, b.rect.x + b.rect.width, p.x, q.x) + stub];
  const ys = [Math.min(a.rect.y, b.rect.y, p.y, q.y) - stub, Math.max(a.rect.y + a.rect.height, b.rect.y + b.rect.height, p.y, q.y) + stub];
  const candidates: Position[][] = [
    ...(p.x === q.x || p.y === q.y ? [[]] : []),
    [point(q.x, p.y)], [point(p.x, q.y)],
    [point(x, p.y), point(x, q.y)], [point(p.x, y), point(q.x, y)],
    ...xs.map((lane) => [point(lane, p.y), point(lane, q.y)]),
    ...ys.map((lane) => [point(p.x, lane), point(q.x, lane)]),
  ];
  for (const xx of xs) for (const yy of ys) {
    candidates.push([point(xx, p.y), point(xx, yy), point(q.x, yy)],
      [point(p.x, yy), point(xx, yy), point(xx, q.y)]);
  }
  const scored = candidates.flatMap((bends, order) => {
    const interior = simplify([p, ...bends, q]);
    const points = simplify([a.point, ...interior, b.point]);
    const vectors = points.slice(1).map((v, i) => subtract(v, points[i]));
    if (!vectors.length || !positive(vectors[0], a.direction) || !positive(vectors.at(-1)!, scale(b.direction, -1))) return [];
    if (vectors.some((v, i) => (v.x !== 0 && v.y !== 0) ||
      (i > 0 && cross(v, vectors[i - 1]) === 0 && dot(v, vectors[i - 1]) < 0))) return [];
    const crossings = interior.slice(1).reduce((n, current, i) => n +
      Number(intersects(interior[i], current, a.rect)) + Number(intersects(interior[i], current, b.rect)), 0);
    const distance = vectors.reduce((n, v) => n + Math.abs(v.x) + Math.abs(v.y), 0);
    return [{ points, crossings, distance, bends: vectors.length - 1, order }];
  });
  return scored.sort((a, b) => a.crossings - b.crossings || a.distance - b.distance || a.bends - b.bends || a.order - b.order)[0]?.points;
}

export function unionBounds(rects: readonly Rect[]): Rect | null {
  if (!rects.length) return null;
  const x = Math.min(...rects.map((box) => box.x));
  const y = Math.min(...rects.map((box) => box.y));
  const right = Math.max(...rects.map((box) => box.x + box.width));
  const bottom = Math.max(...rects.map((box) => box.y + box.height));
  return { x, y, width: right - x, height: bottom - y };
}

export const dashPattern = (style: Edge["style"]) => style.strokeStyle === "dashed" ? [4 * style.strokeWidth, 3 * style.strokeWidth] : undefined;

function orthogonalThrough(a: Anchor, b: Anchor, bend: Position, stub: number) {
  const rect = { ...bend, width: 0, height: 0 };
  const directions = [point(1, 0), point(0, 1), point(-1, 0), point(0, -1)];
  let best: Position[] | undefined;
  let distance = Infinity;
  for (const direction of directions) {
    const before = orthogonal(a, { point: bend, direction: scale(direction, -1), rect, stroke: 0 }, stub);
    const after = orthogonal({ point: bend, direction, rect, stroke: 0 }, b, stub);
    if (!before || !after) continue;
    const path = simplify([...before, ...after.slice(1)]);
    const total = path.slice(1).reduce((sum, p, i) => sum + length(path[i], p), 0);
    if (total < distance) { best = path; distance = total; }
  }
  return best;
}

// A boundary acts as a frame. Approach its outline from inside when the far end is inside it.
function routingAnchor(anchor: Anchor, other: Position): Anchor {
  if (!anchor.boundary) return anchor;
  const { x, y, width, height } = anchor.rect;
  const internal = other.x > x && other.x < x + width && other.y > y && other.y < y + height;
  return { ...anchor, direction: internal ? scale(anchor.direction, -1) : anchor.direction,
    rect: { ...anchor.point, width: 0, height: 0 } };
}

// DGS-07 §7. Stubs and label travel use the untrimmed centerline.
export function routeInk(source: Anchor, target: Anchor, edge: Pick<Edge, "route" | "arrows" | "style" | "bend">): Result<Ink> {
  if (![source, target].every(({ point, direction, rect, stroke }) =>
    [...Object.values(point), ...Object.values(direction), ...Object.values(rect), stroke].every(Number.isFinite) &&
    Math.abs(direction.x) + Math.abs(direction.y) === 1 && (direction.x === 0 || direction.y === 0))) return unavailable();
  const a = routingAnchor(source, target.point), b = routingAnchor(target, source.point);
  const stroke = edge.style.strokeWidth;
  if (!Number.isFinite(stroke) || stroke <= 0) return unavailable();
  const markerLength = markerLengthFor(stroke);
  const markerWidth = Math.max(6, 3 * stroke);
  const bend = edge.bend && add(anchorMidpoint(a, b), edge.bend);
  const straight = edge.route === "straight" && (length(a.point, b.point) !== 0 || (bend && length(a.point, bend) !== 0));
  const stub = connectorStubLength(stroke);
  const points = straight ? simplify(bend ? [a.point, bend, b.point] : [a.point, b.point]) :
    bend ? orthogonalThrough(a, b, bend, stub) : orthogonal(a, b, stub);
  if (!points || points.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))) return unavailable();
  const warning = edge.route === "straight" && (!straight || (a.rect.width > 0 && dot(subtract(points[1], a.point), a.direction) < 0) ||
    (b.rect.width > 0 && dot(subtract(points.at(-2)!, b.point), b.direction) < 0)) ? "Straight connector endpoints overlap or face inward." : undefined;
  const arrows: Position[][] = [];
  const line = [...points];
  const count = points.length;
  for (const [from, next, node] of [[0, 1, a], [count - 1, count - 2, b]] as const) {
    if (edge.arrows === "none" || (from === 0 && edge.arrows !== "both")) continue;
    const outward = unit(points[from], points[next]);
    const available = length(points[from], points[next]) / (count === 2 && edge.arrows === "both" ? 2 : 1);
    const offset = Math.min(node.stroke / 2, available / 3);
    const tip = add(points[from], scale(outward, offset));
    const depth = Math.min(markerLength, available - offset);
    const base = add(tip, scale(outward, depth));
    const side = scale(point(-outward.y, outward.x), markerWidth * depth / (2 * markerLength));
    line[from] = base;
    arrows.push([tip, add(base, side), subtract(base, side)]);
  }
  const bounds = unionBounds([inset(unionBounds(line.map((p) => ({ ...p, width: 0, height: 0 })))!, -stroke / 2),
    ...arrows.flat().map((p) => ({ ...p, width: 0, height: 0 }))])!;
  return ok({ points, line, arrows, bounds, warning });
}

export function halfPath(points: readonly Position[]) {
  const lengths = points.slice(1).map((p, i) => length(points[i], p));
  let remaining = lengths.reduce((total, distance) => total + distance, 0) / 2;
  for (const [i, distance] of lengths.entries()) {
    if (distance && remaining <= distance) return add(points[i], scale(subtract(points[i + 1], points[i]), remaining / distance));
    remaining -= distance;
  }
  return points[0];
}

export function edgeLabel(edge: Pick<Edge, "label" | "style">, points: readonly Position[], measure: Measure = approximate) {
  if (!edge.label) return null;
  const style = edge.style.text;
  const { fontSize, align } = style;
  const { lines, lineStyles } = wrapLines(edge.label, 232, fontSize, measure, style);
  const { ink, baselines, height: textHeight } = lineMetrics(lines, fontSize, measure, style, lineStyles);
  const width = Math.max(...ink.map((line) => line.width)) + 8;
  const height = textHeight + 4;
  const center = halfPath(points);
  const orientation = edge.style.labelOrientation ?? defaultLabelPaint.labelOrientation;
  const rotation = orientation === "up" ? -90 : orientation === "down" ? 90 : 0;
  const border = edge.style.labelBorder === "solid";
  const paint = { fill: edge.style.labelFill ?? defaultLabelPaint.labelFill,
    opacity: edge.style.labelFillOpacity ?? defaultLabelPaint.labelFillOpacity,
    stroke: border ? edge.style.labelBorderColor ?? defaultLabelPaint.labelBorderColor : undefined };
  const inkWidth = rotation ? height : width, inkHeight = rotation ? width : height;
  const box = inset({ x: center.x - inkWidth / 2, y: center.y - inkHeight / 2, width: inkWidth, height: inkHeight }, border ? -.5 : 0);
  const transform = (x: number, y: number) => rotation
    ? `translate(${center.x - x} ${center.y - y}) rotate(${rotation}) translate(${-width / 2} ${-height / 2})`
    : `translate(${center.x - width / 2 - x} ${center.y - height / 2 - y})`;
  const available = width - 8;
  const placements = lines.map((text, i) => ({ text, typography: lineStyles[i], x: 4 + ink[i].left +
    (available - ink[i].width) * (align === "left" ? 0 : align === "right" ? 1 : .5), y: 2 + baselines[i] }));
  return { box, width, height, transform, paint, lines, placements, align };
}
