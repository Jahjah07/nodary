import type { Boundary, Edge, Node, Position, Size, TextStyle } from "./contracts";
import type { Rect } from "./graph";
import type { Immutable } from "./immutable";
import { componentFor, componentRegistry } from "./registry";
import vectors from "./assets/lucide-vectors.json";

type Item = Immutable<Node | Boundary>;
export type HandleId = Edge["source"]["handleId"];
export const diagramFont = "Arial, Liberation Sans, sans-serif";
export const fontStacks = {
  sans: diagramFont,
  serif: "Times New Roman, Liberation Serif, serif",
  mono: "Courier New, Liberation Mono, monospace",
} satisfies Record<NonNullable<TextStyle["fontFamily"]>, string>;
export const defaultTypography = { fontFamily: "sans", fontWeight: "normal", fontStyle: "normal" } as const;
export type Typography = Pick<TextStyle, keyof typeof defaultTypography>;
export type LineStyles = NonNullable<TextStyle["lineStyles"]>;
export type LineTypography = NonNullable<LineStyles[number]>;
export function labelFont(style: Typography = {}) {
  return {
    fontFamily: fontStacks[style.fontFamily ?? defaultTypography.fontFamily],
    fontWeight: style.fontWeight === "bold" ? "bold" : undefined,
    fontStyle: style.fontStyle === "italic" ? "italic" : undefined,
  } as const;
}
export function lineFont(style: LineTypography | null | undefined) {
  return {
    fontFamily: style?.fontFamily ? fontStacks[style.fontFamily] : undefined,
    fontWeight: style?.fontWeight,
    fontStyle: style?.fontStyle,
    fontSize: style?.fontSize,
  };
}
export const normals = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } } as const;
type Ink = { left: number; right: number; ascent: number; descent: number };
export type Measure = ((text: string, size: number, style?: Typography) => number) &
  { ink?(text: string, size: number, style?: Typography): Ink | undefined };
export const approximate: Measure = (text, size) => [...text].length * size * .55;
export const inset = (box: Rect, s: number): Rect => ({ x: box.x + s, y: box.y + s, width: box.width - 2 * s, height: box.height - 2 * s });
const rect = (x: number, y: number, width: number, height: number): Rect => ({ x, y, width, height });
type Outline = { kind: "rect"; radius: number } | { kind: "ellipse" } | { kind: "path"; d: string } | { kind: "none" };

export const iconVectors = vectors;
export const defaultVerticalAlign = (type: Item["type"]) =>
  type === "general.text" || type === "general.note" || type === "general.boundary" ? "top" : "middle";
const shapePolygons: Record<string, readonly (readonly [number, number])[]> = {
  arrow: [[0, .22], [.75, .22], [.75, 0], [1, .5], [.75, 1], [.75, .78], [0, .78]],
  double_arrow: [[0, .5], [.25, 0], [.25, .22], [.75, .22], [.75, 0], [1, .5], [.75, 1], [.75, .78], [.25, .78], [.25, 1]],
  triangle: [[.5, 0], [1, 1], [0, 1]],
  hexagon: [[.25, 0], [.75, 0], [1, .5], [.75, 1], [.25, 1], [0, .5]],
};

// DGS-06 §5–6. One local outline, label region and anchor definition per registry primitive.
export function visualOf(item: Item) {
  const { width: w, height: h } = item.size;
  const { primitiveKey, textRegionKey, iconKey, allowedHandles } = componentFor(item.type);
  const c = w / 2, m = h / 2, r = Math.min(c, m), d = Math.min(16, w / 6), a = Math.min(12, h / 6), q = Math.min(8, h / 8);
  const s = item.style.strokeWidth / 2;
  const head = w * .25, shaftTop = h * .22, shaftBottom = h * .78;
  const polygon = shapePolygons[primitiveKey]?.map(([x, y]) => [x * w, y * h]);
  const status = "status" in item && componentRegistry.statuses[item.status].visible ? componentRegistry.statuses[item.status] : null;
  const paths: Record<string, string> = {
    diamond: `M ${c} 0 L ${w} ${m} L ${c} ${h} L 0 ${m} Z`,
    parallelogram: `M ${d} 0 L ${w} 0 L ${w - d} ${h} L 0 ${h} Z`,
    document: `M 0 0 H ${w} V ${h - q} Q ${.75 * w} ${h - q} ${c} ${h} C ${.33 * w} ${h} ${.17 * w} ${h - q} 0 ${h - q} Z`,
    cylinder: `M 0 ${a} A ${c} ${a} 0 0 1 ${w} ${a} V ${h - a} A ${c} ${a} 0 0 1 0 ${h - a} Z`,
  };
  const corners: Record<string, number> = { rounded_rect: 8, capsule: r, arch_card: 6, note: 4, boundary: 8 };
  const outline: Outline = (() => {
    if (primitiveKey === "ellipse") return { kind: "ellipse" };
    if (primitiveKey === "text") return { kind: "none" };
    if (polygon) return { kind: "path", d: `M ${polygon.map((vertex) => vertex.join(" ")).join(" L ")} Z` };
    if (paths[primitiveKey]) return { kind: "path", d: paths[primitiveKey] };
    return { kind: "rect", radius: Math.min(r, corners[primitiveKey] ?? 0) };
  })();
  const k = Math.SQRT1_2;
  const regions: Record<string, Rect> = {
    rect: rect(8, 8, w-16, h-16), capsule: rect(r+4, 8, w-2*r-8, h-16),
    diamond: rect(w/4+4, h/4+4, w/2-8, h/2-8), parallelogram: rect(d+8, 8, w-2*d-16, h-16),
    document: rect(8, 8, w-16, h-q-16), cylinder: rect(8, 2*a+4, w-16, h-3*a-8),
    subprocess: rect(d+6, 8, w-2*d-12, h-16), ellipse: rect(w*(1-k)/2+4, h*(1-k)/2+4, w*k-8, h*k-8),
    arch_card: rect(44,8,w-56,h-(status ? 38 : 16)), text: rect(4,4,w-8,h-8),
    note: rect(10,10,w-20,h-20), boundary: rect(16,8,w-32,20),
    arrow: rect(6, shaftTop+4, w-head-12, shaftBottom-shaftTop-8),
    double_arrow: rect(head+4, shaftTop+4, w-2*head-8, shaftBottom-shaftTop-8),
    triangle: rect(w/4+4, h/2+4, w/2-8, h/2-8),
    hexagon: rect(head+4, 6, w-2*head-8, h-12),
  };
  const bevel = primitiveKey === "parallelogram" ? d/2 : 0;
  const positions = { top: {x:c,y:0}, right:{x:w-bevel,y:m}, bottom:{x:c,y:h}, left:{x:bevel,y:m} };
  if (primitiveKey === "arrow" || primitiveKey === "double_arrow") {
    positions.top.x = w - head;
    positions.bottom.x = w - head;
  }
  if (primitiveKey === "triangle") {
    positions.left.x = w / 4;
    positions.right.x = w * .75;
  }
  const anchors = allowedHandles.map((id) => ({ id, position: positions[id], direction: normals[id] }));
  return { outline, anchors, bounds: inset(rect(0,0,w,h), -s), region: inset(regions[textRegionKey], s),
    primitiveKey, polygon,
    decoration: primitiveKey === "cylinder" ? `M 0 ${a} A ${c} ${a} 0 0 0 ${w} ${a}` :
      primitiveKey === "subprocess" ? `M ${d} 0 V ${h} M ${w-d} 0 V ${h}` : null,
    icon: iconKey ? { key: iconKey as keyof typeof vectors, box: rect(Math.max(12, s),m-12,24,24) } : null,
    status: status ? { ...status, box: inset(rect(44,h-30,w-56,22),s) } : null,
    dash: item.style.strokeStyle === "dashed" ? [4*item.style.strokeWidth,3*item.style.strokeWidth] : null,
  };
}

// CR-10. Intersect the chosen side's cross-section with the shared outline.
export function outlinePoint(shape: ReturnType<typeof visualOf>, size: Size, side: HandleId, offset: number): Position {
  const { width, height } = size;
  const horizontal = side === "top" || side === "bottom";
  const far = side === "bottom" || side === "right";
  const span = horizontal ? width : height, depth = horizontal ? height : width;
  const along = span * (offset / 100);
  const { outline, primitiveKey } = shape;
  const curve = (radius: number, distance: number) => Math.sqrt(Math.max(0, radius ** 2 - distance ** 2));
  let inward = 0;
  const polygon = shape.polygon ?? (primitiveKey === "diamond" ? [[width / 2, 0], [width, height / 2], [width / 2, height], [0, height / 2]] :
    primitiveKey === "parallelogram" ? [[Math.min(16, width / 6), 0], [width, 0], [width - Math.min(16, width / 6), height], [0, height]] : undefined);
  if (polygon) {
    const hits: number[] = [];
    const axis = horizontal ? 0 : 1, cross = 1 - axis;
    for (const [index, end] of polygon.entries()) {
      const start = polygon.at(index - 1)!;
      if (along < Math.min(start[axis], end[axis]) || along > Math.max(start[axis], end[axis])) continue;
      const delta = end[axis] - start[axis];
      if (delta === 0) hits.push(start[cross], end[cross]);
      else hits.push(start[cross] + (end[cross] - start[cross]) * (along - start[axis]) / delta);
    }
    inward = far ? depth - Math.max(...hits) : Math.min(...hits);
  } else if (outline.kind === "ellipse") {
    inward = depth * (1 - curve(1, 2 * offset / 100 - 1)) / 2;
  } else if (outline.kind === "rect") {
    const { radius } = outline;
    inward = radius - curve(radius, Math.max(0, radius - Math.min(along, span - along)));
  } else if (primitiveKey === "cylinder") {
    const radius = Math.min(12, height / 6);
    inward = horizontal ? radius * (1 - curve(1, 2 * offset / 100 - 1)) :
      width / 2 * (1 - curve(1, Math.max(0, 1 - Math.min(along, height - along) / radius)));
  } else if (primitiveKey === "document") {
    const wave = Math.min(8, height / 8);
    if (!horizontal) return { x: far ? width : 0, y: Math.min(along, height - wave) };
    if (far && offset >= 50) inward = wave * (1 - (2 - 2 * offset / 100) ** 2);
    else if (far) {
      let low = 0, high = 1;
      for (let step = 0; step < 20; step++) {
        const t = (low + high) / 2, u = 1 - t;
        const x = .5 * u ** 3 + .99 * u ** 2 * t + .51 * u * t ** 2;
        if (x > offset / 100) low = t;
        else high = t;
      }
      inward = wave * (1 - (1 - (low + high) / 2) ** 3);
    }
  }
  const coordinate = far ? depth - inward : inward;
  return horizontal ? { x: along, y: coordinate } : { x: coordinate, y: along };
}

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const words = new Intl.Segmenter(undefined, { granularity: "word" });
export function measuredInk(text: string, size: number, measure: Measure, style?: Typography) {
  const advance = measure(text, size, style);
  const ink = measure.ink?.(text, size, style) ?? { left: 0, right: advance, ascent: size * .75, descent: size * .2 };
  const left = Math.max(0, ink.left);
  return { ...ink, left, width: left + Math.max(advance, ink.right), right: Math.max(advance, ink.right) };
}

export function wrapLines(text: string, width: number, fontSize: number, measure: Measure,
  style?: Typography & { lineStyles?: LineStyles }) {
  const lines: string[] = [];
  const lineStyles: LineStyles[number][] = [];
  let widthFits = true;
  for (const [index, paragraph] of (text ? text.replaceAll("\t", "    ").split("\n") : []).entries()) {
    const override = style?.lineStyles?.[index] ?? null;
    const typography = override ? { ...style, ...override } : style;
    let line = "";
    const push = (value: string) => { lines.push(value); lineStyles.push(override); };
    const fits = (value: string) => measuredInk(value, override?.fontSize ?? fontSize, measure, typography).width <= width;
    for (const { segment: word } of words.segment(paragraph)) {
      if (fits(line + word)) { line += word; continue; }
      if (line) { push(line); line = ""; }
      if (fits(word)) { line = word; continue; }
      for (const { segment } of graphemes.segment(word)) {
        if (line && !fits(line + segment)) { push(line); line = ""; }
        line += segment;
        if (!fits(line)) widthFits = false;
      }
    }
    push(line);
  }
  return { lines, widthFits, lineStyles };
}

export function lineMetrics(lines: readonly string[], fontSize: number, measure: Measure, style: Typography, lineStyles: LineStyles) {
  const sizes = lines.map((_, i) => lineStyles[i]?.fontSize ?? fontSize);
  const metrics = new Map<number, Pick<Ink, "ascent" | "descent">>();
  const ink = lines.map((line, i) => {
    const size = sizes[i];
    const row = measuredInk(line, size, measure, lineStyles[i] ? { ...style, ...lineStyles[i] } : style);
    const common = metrics.get(size);
    metrics.set(size, { ascent: Math.max(common?.ascent ?? size * .75, row.ascent),
      descent: Math.max(common?.descent ?? size * .2, row.descent) });
    return row;
  });
  let height = 0;
  const baselines = sizes.map((size) => {
    const { ascent, descent } = metrics.get(size)!;
    const lineHeight = Math.max(size * 1.25, ascent + descent);
    const baseline = height + ascent + (lineHeight - ascent - descent) / 2;
    height += lineHeight;
    return baseline;
  });
  return { ink, baselines, height };
}

export function labelLayout(item: Item, measure: Measure = approximate) {
  const shape = visualOf(item);
  const text = "title" in item ? item.title : item.label;
  const style = item.style.text;
  const { fontSize, align } = style;
  const { lines, widthFits, lineStyles } = wrapLines(text, shape.region.width, fontSize, measure, style);
  const { ink, baselines, height } = lineMetrics(lines, fontSize, measure, style, lineStyles);
  const statusFits = !shape.status || (measuredInk(shape.status.label, 11, measure).width + 25 <= shape.status.box.width && shape.status.box.height >= 13.75);
  const heightLimit = item.type === "general.boundary" ? item.size.height - 16 - item.style.strokeWidth : shape.region.height;
  const x = shape.region.x + (align === "left" ? 0 : align === "right" ? shape.region.width : shape.region.width/2);
  const verticalAlign = style.verticalAlign ?? defaultVerticalAlign(item.type);
  const extraHeight = Math.max(0, shape.region.height - height);
  const y = shape.region.y + extraHeight * (verticalAlign === "top" ? 0 : verticalAlign === "bottom" ? 1 : .5);
  const placements = lines.map((text, i) => ({
    text, typography: lineStyles[i], x: x + ink[i].left - ink[i].width * (align === "left" ? 0 : align === "right" ? 1 : .5),
    y: y + baselines[i], width: ink[i].width, left: ink[i].left, ascent: ink[i].ascent, descent: ink[i].descent,
  }));
  return { lines, placements, height, widthFits: (!text || (widthFits && shape.region.width > 0)) && statusFits,
    fits: (!text || (widthFits && shape.region.width > 0 && height <= heightLimit)) && statusFits };
}

export function visualBounds(item: Item, layout: ReturnType<typeof labelLayout>): Rect {
  const box = visualOf(item).bounds;
  const x = Math.min(box.x, ...layout.placements.map((line) => line.x - line.left));
  const y = Math.min(box.y, ...layout.placements.map((line) => line.y - line.ascent));
  const right = Math.max(box.x + box.width, ...layout.placements.map((line) => line.x - line.left + line.width));
  const bottom = Math.max(box.y + box.height, ...layout.placements.map((line) => line.y + line.descent));
  return { x, y, width: right - x, height: bottom - y };
}

export function hitVisual(shape: ReturnType<typeof visualOf>, size: Size, p: Position, tolerance: number): boolean {
  const { width: w, height: h } = size, c = w/2, m = h/2;
  if (p.x < -tolerance || p.y < -tolerance || p.x > w+tolerance || p.y > h+tolerance) return false;
  if (shape.outline.kind === "ellipse") return ((p.x-c)/(c+tolerance))**2 + ((p.y-m)/(m+tolerance))**2 <= 1;
  if (shape.polygon) {
    let inside = false;
    for (const [i, [bx, by]] of shape.polygon.entries()) {
      const [ax, ay] = shape.polygon.at(i - 1)!;
      const dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy)));
      if (Math.hypot(p.x - ax - t * dx, p.y - ay - t * dy) <= tolerance) return true;
      if ((ay > p.y) !== (by > p.y) && p.x < ax + (p.y - ay) * dx / dy) inside = !inside;
    }
    return inside;
  }
  if (shape.primitiveKey === "diamond") return Math.abs(p.x-c)/(c+tolerance) + Math.abs(p.y-m)/(m+tolerance) <= 1;
  if (shape.primitiveKey === "parallelogram") {
    const t = Math.max(0, Math.min(1,p.y/h)), d = Math.min(16,w/6);
    return p.x >= d*(1-t)-tolerance && p.x <= w-d*t+tolerance;
  }
  if (shape.primitiveKey === "cylinder") {
    const a=Math.min(12,h/6), y=Math.max(a,Math.min(h-a,p.y));
    return ((p.x-c)/(c+tolerance))**2+((p.y-y)/(a+tolerance))**2<=1;
  }
  if (shape.outline.kind === "rect") {
    const r=shape.outline.radius, x=Math.max(r,Math.min(w-r,p.x)), y=Math.max(r,Math.min(h-r,p.y));
    return Math.hypot(p.x-x,p.y-y)<=r+tolerance;
  }
  // The document wave uses the enclosing editor hit area; drawing and anchors use the exact path.
  return true;
}
