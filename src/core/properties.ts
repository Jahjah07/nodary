import { parseStructure, type Boundary, type DiagramDocument, type Edge, type Node } from "./contracts";
import { expandParents, indexHierarchy, moveTransformRoots, resizeObject, type ContainmentMetrics } from "./geometry";
import type { Immutable } from "./immutable";
import { componentFor } from "./registry";
import { defaultLabelPaint } from "./routes";
import { fail, limits, ok } from "./validation";
import { approximate, defaultTypography, defaultVerticalAlign, labelLayout, visualBounds, wrapLines, type LineStyles, type Measure } from "./visual";

export type PropertyItem = Immutable<Node | Boundary | Edge>;
const typographyFields = ["text.fontFamily", "text.fontWeight", "text.fontStyle"] as const;
const commonStyles = ["stroke", "strokeWidth", "strokeStyle", "text.color", "text.fontSize", "text.align", ...typographyFields] as const;
const labelPaintFields = ["labelOrientation", "labelBorder", "labelBorderColor", "labelFill", "labelFillOpacity"] as const;
export type PropertyField = typeof commonStyles[number] | typeof labelPaintFields[number] | "text.verticalAlign" | "fill" | "fillOpacity" | "label" |
  "status" | "route" | "arrows" | "x" | "y" | "width" | "height";
export type PropertyEdit = { ids: readonly string[]; field: PropertyField; value: string | number; lineStyles?: LineStyles };

export function rebaseLineStyles<T>(before: string, after: string, styles: readonly (T | null)[]) {
  if (!after || !styles.length) return [];
  const oldLines = before.split("\n"), newLines = after.split("\n");
  let start = 0, end = 0;
  const shared = Math.min(oldLines.length, newLines.length);
  while (start < shared && oldLines[start] === newLines[start]) start++;
  while (end < shared - start && oldLines.at(-end - 1) === newLines.at(-end - 1)) end++;
  return newLines.map((_, i) => {
    if (i >= newLines.length - end) return styles[i + oldLines.length - newLines.length] ?? null;
    return i < oldLines.length - end ? styles[i] ?? null : null;
  });
}

export function trimLineStyles(styles: LineStyles) {
  return styles.slice(0, styles.findLastIndex((style) => style !== null) + 1);
}

export function propertyFields(item: PropertyItem, single: boolean): PropertyField[] {
  if ("source" in item) return [...commonStyles, ...labelPaintFields, "route", "arrows", ...(single ? ["label" as const] : [])];
  const component = componentFor(item.type);
  return [...component.editableStyleFields, ...(component.editableStyleFields.includes("text.fontSize") ? typographyFields : []),
    ...(component.editableStyleFields.includes("text.align") ? ["text.verticalAlign" as const] : []),
    ...(component.supportsStatus ? ["status" as const] : []),
    ...(single ? ["label", "x", "y"] as const : []),
    ...(single && component.resizable ? ["width", "height"] as const : [])];
}

export function propertyValue(item: PropertyItem, field: PropertyField): string | number {
  switch (field) {
    case "label": return "title" in item ? item.title : item.label;
    case "text.color": return item.style.text.color;
    case "text.fontSize": return item.style.text.fontSize;
    case "text.align": return item.style.text.align;
    case "text.verticalAlign": return "type" in item ? item.style.text.verticalAlign ?? defaultVerticalAlign(item.type) : "";
    case "text.fontFamily": return item.style.text.fontFamily ?? defaultTypography.fontFamily;
    case "text.fontWeight": return item.style.text.fontWeight ?? defaultTypography.fontWeight;
    case "text.fontStyle": return item.style.text.fontStyle ?? defaultTypography.fontStyle;
    case "x": case "y": return "position" in item ? item.position[field] : "";
    case "width": case "height": return "size" in item ? item.size[field] : "";
    case "status": return "status" in item ? item.status : "";
    case "route": case "arrows": return "source" in item ? item[field] : "";
    case "fill": return "fill" in item.style ? item.style.fill : "";
    case "fillOpacity": return "fillOpacity" in item.style ? item.style.fillOpacity : "";
    case "labelOrientation": case "labelBorder": case "labelBorderColor": case "labelFill": case "labelFillOpacity":
      return "source" in item ? item.style[field] ?? defaultLabelPaint[field] : "";
    default: return item.style[field];
  }
}

export function containmentMetrics(measure?: Measure): ContainmentMetrics {
  return {
    visualBounds: (item) => visualBounds(item, labelLayout(item, measure)),
    titleHeight: (item) => labelLayout(item, measure).height,
  };
}

const reject = (message: string, code: "INVALID_FIELD" | "INVALID_CAPABILITY" | "CONTENT_DOES_NOT_FIT" = "INVALID_FIELD") =>
  fail({ code, path: ["document"], message });

function grow(item: Node | Boundary, measure: Measure, world: Node["position"]) {
  const { aspectRatio } = componentFor(item.type);
  const maxWidth = Math.min(limits.size, limits.coordinates - world.x);
  const maxHeight = Math.min(limits.size, limits.coordinates - world.y);
  const more = (size: number, max: number) => Math.min(max, Math.ceil(size * 1.35 + 4));
  let layout = labelLayout(item, measure);
  for (let attempt = 0; !layout.fits && attempt < 64; attempt++) {
    const { width, height } = item.size;
    if (aspectRatio === 1) {
      const side = more(width, Math.min(maxWidth, maxHeight));
      item.size = { width: side, height: side };
    } else if (!layout.widthFits || height === maxHeight) item.size = { width: more(width, maxWidth), height };
    else item.size = { width, height: more(height, maxHeight) };
    if (width === item.size.width && height === item.size.height) break;
    layout = labelLayout(item, measure);
  }
  return layout.fits;
}

// DGS-06/07 property edits stage a complete candidate before publishing a graph.
export function applyPropertyEdit(draft: DiagramDocument, edit: PropertyEdit, measure: Measure = approximate) {
  const { field, value, lineStyles } = edit;
  const ids = [...new Set(edit.ids)];
  const items = [...draft.nodes, ...draft.groups, ...draft.edges].filter(({ id }) => ids.includes(id));
  if (!items.length || items.length !== ids.length || items.some((item) => !propertyFields(item, ids.length === 1).includes(field))) {
    return reject("This property is unavailable for the current selection.", "INVALID_CAPABILITY");
  }
  if (lineStyles && (field !== "label" || typeof value !== "string")) {
    return reject("Line formatting requires a label.");
  }
  const changed = items.filter((item) => propertyValue(item, field) !== value ||
    (lineStyles && JSON.stringify(lineStyles) !== JSON.stringify(item.style.text.lineStyles ?? [])));
  if (!changed.length) return ok(undefined);
  const metrics = containmentMetrics(measure);
  if (field === "x" || field === "y" || field === "width" || field === "height") {
    const item = items[0] as Node | Boundary;
    const sizeField = field === "width" || field === "height";
    const max = sizeField ? limits.size : limits.coordinates;
    if (typeof value !== "number" || !Number.isFinite(value) || value > max || value < (sizeField ? 1 : -max)) {
      return reject("Enter a finite number within the supported world limits.");
    }
    if (field === "x" || field === "y") {
      const delta = { x: 0, y: 0, [field]: value - item.position[field] };
      const moved = moveTransformRoots(draft, ids, delta, metrics);
      if (!moved.ok) return moved;
      draft.nodes = moved.value.nodes; draft.groups = moved.value.groups;
      return ok(undefined);
    }
    const definition = componentFor(item.type);
    const size = definition.aspectRatio === 1 ? { width: value, height: value } : { ...item.size, [field]: value };
    if (size.width < definition.minSize.width || size.height < definition.minSize.height) {
      return reject(`Minimum size is ${definition.minSize.width} × ${definition.minSize.height}.`);
    }
    if (!labelLayout({ ...item, size }, measure).fits) return reject("The component needs more space for its label or status.", "CONTENT_DOES_NOT_FIT");
    const index = indexHierarchy(draft);
    if (!index.ok) return index;
    const resized = resizeObject(draft, item.id, { ...index.value.get(item.id)!.world, ...size }, metrics);
    if (!resized.ok) return resized;
    draft.nodes = resized.value.nodes; draft.groups = resized.value.groups;
    return ok(undefined);
  }

  for (const item of changed) {
    let target: object = item.style;
    let key: string = field;
    if (field === "label") {
      target = item; key = "title" in item ? "title" : "label";
      if (typeof value === "string") {
        const before = "title" in item ? item.title : item.label;
        const overrides = lineStyles ?? trimLineStyles(rebaseLineStyles(before, value, item.style.text.lineStyles ?? []));
        if (overrides.length) item.style.text.lineStyles = overrides.map((style) => style && { ...style });
        else delete item.style.text.lineStyles;
      }
    }
    else if (field === "status" || field === "route" || field === "arrows") target = item;
    else if (field.startsWith("text.")) { target = item.style.text; key = field.slice(5); }
    const set = target as Record<string, string | number>;
    if ((target === item.style.text && defaultTypography[key as keyof typeof defaultTypography] === value) ||
      (field === "text.verticalAlign" && "type" in item && defaultVerticalAlign(item.type) === value) ||
      (target === item.style && defaultLabelPaint[key as keyof typeof defaultLabelPaint] === value)) {
      delete set[key];
    } else set[key] = value;
  }
  const valid = parseStructure({ document: draft, viewport: null });
  if (!valid.ok) {
    const issue = valid.issues[0];
    return issue.code === "INVALID_FIELD" ? reject("Enter a supported value within the field’s range.") : valid;
  }
  const frames = new Set<string>();
  const changesFit = ["label", "strokeWidth", "text.fontSize", "status", ...typographyFields].includes(field);
  if (!changesFit) return ok(undefined);
  const index = indexHierarchy(draft);
  if (!index.ok) return index;
  for (const item of changed) {
    if ("source" in item) {
      if (!wrapLines(item.label, 232, item.style.text.fontSize, measure, item.style.text).widthFits) {
        return reject("A label character cannot fit with these font settings.", "CONTENT_DOES_NOT_FIT");
      }
      continue;
    }
    if (!grow(item, measure, index.value.get(item.id)!.world)) {
      return reject("Content cannot fit within the supported component size.", "CONTENT_DOES_NOT_FIT");
    }
    if ("title" in item) frames.add(item.id);
    if (item.parentId) frames.add(item.parentId);
  }
  const expanded = expandParents(draft, frames, metrics);
  return expanded.ok ? ok(undefined) : expanded;
}
