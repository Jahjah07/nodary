import { createElement } from "react";
import { makeComponent, type ComponentType } from "../core/component-edits";
import { approximate, diagramFont, iconVectors, labelFont, labelLayout, lineFont, visualOf, type LineTypography, type Measure, type Typography } from "../core/visual";

let context: CanvasRenderingContext2D | null | undefined;
function textMetrics(text: string, size: number, style?: Typography) {
  if (typeof document === "undefined") return;
  if (context === undefined) context = document.createElement("canvas").getContext("2d");
  if (!context) return;
  const { fontFamily, fontStyle, fontWeight } = labelFont(style);
  context.font = `${fontStyle ?? "normal"} ${fontWeight ?? "normal"} ${size}px ${fontFamily}`;
  context.textBaseline = "alphabetic";
  context.textAlign = "left";
  return context.measureText(text);
}
export const measureLabel: Measure = Object.assign(
  (text: string, size: number, style?: Typography) => textMetrics(text, size, style)?.width ?? approximate(text, size),
  { ink(text: string, size: number, style?: Typography) {
    const result = textMetrics(text, size, style);
    if (!result) return;
    return { left: result.actualBoundingBoxLeft, right: result.actualBoundingBoxRight,
      ascent: result.actualBoundingBoxAscent, descent: result.actualBoundingBoxDescent };
  } },
);

type GraphicItem = Parameters<typeof visualOf>[0];
type Layout = ReturnType<typeof labelLayout>;

export function DiagramLabel({ style, placements, className }: {
  style: GraphicItem["style"]["text"]; placements: readonly { text: string; x: number; y: number; typography?: LineTypography | null }[]; className?: string;
}) {
  if (!placements.length) return null;
  return <text className={className} fill={style.color}
    {...labelFont(style)} fontSize={style.fontSize} xmlSpace="preserve">
    {placements.map((line, i) => <tspan key={i} x={line.x} y={line.y} {...lineFont(line.typography)}>{line.text}</tspan>)}
  </text>;
}

export function ComponentGraphic({ item, selected, tile, label, hideTitle }: {
  item: GraphicItem; selected?: boolean; tile?: boolean; label?: Layout; hideTitle?: boolean;
}) {
  const shape = visualOf(item);
  const { width, height } = item.size;
  const { style } = item;
  const { outline, decoration, icon, status, dash, bounds } = shape;
  const layout = label ?? labelLayout(item, tile ? approximate : measureLabel);
  const frame = "title" in item;
  const tileBox = icon ? `${icon.box.x - 3} ${icon.box.y - 3} 30 30` :
    `${bounds.x - 2} ${bounds.y - 2} ${bounds.width + 4} ${bounds.height + 4}`;
  const ink = tile ? `var(--nd-preview-ink, ${style.text.color})` : style.text.color;
  const paint = { fill: tile ? `color-mix(in srgb, ${style.fill} 28%, var(--nd-preview-surface, ${style.fill}))` : style.fill,
    fillOpacity: "fillOpacity" in style ? style.fillOpacity : 1,
    stroke: tile ? `color-mix(in srgb, ${style.stroke}, var(--nd-preview-ink, ${style.stroke}))` : style.stroke,
    strokeWidth: tile ? 1 : style.strokeWidth, strokeDasharray: tile && dash ? "3 2" : dash?.join(" "),
    vectorEffect: tile ? "non-scaling-stroke" : undefined,
    strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return <svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true"
    className={tile ? "component-preview" : frame ? "diagram-frame" : "diagram-node"}
    data-component={item.type} data-parent-id={tile ? undefined : item.parentId ?? ""} data-selected={selected} data-label-fits={layout.fits}
    viewBox={tile ? tileBox : `0 0 ${width} ${height}`}>
    {(!tile || !icon) && <>
      {outline.kind === "rect" && <rect {...paint} width={width} height={height} rx={outline.radius} />}
      {outline.kind === "ellipse" && <ellipse {...paint} cx={width / 2} cy={height / 2} rx={width / 2} ry={height / 2} />}
      {outline.kind === "path" && <path {...paint} d={outline.d} />}
      {decoration && <path {...paint} fill="none" d={decoration} />}
    </>}
    {icon && <g data-icon={icon.key} transform={`translate(${icon.box.x} ${icon.box.y})`} fill="none"
      color={ink} stroke={ink} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      {iconVectors[icon.key].map(([tag, props], index) => createElement(tag as string, { ...(props as object), key: index }))}
    </g>}
    {tile && outline.kind === "none" && <text x={width / 2} y={height / 2} dominantBaseline="central"
      fontFamily={diagramFont} fontSize={height * .65} textAnchor="middle" fill={ink}>T</text>}
    {!tile && !hideTitle && <DiagramLabel style={style.text} placements={layout.placements} className={frame ? "frame-title" : "diagram-label"} />}
    {!tile && status && <g data-status={"status" in item ? item.status : undefined} transform={`translate(${status.box.x} ${status.box.y})`}>
      <rect width={status.box.width} height={status.box.height} rx={4} fill="#FFFFFF" />
      <circle cx={11.5} cy={status.box.height / 2} r={3.5} fill={status.marker} />
      <text x={20} y={status.box.height / 2} dominantBaseline="central" fontFamily={diagramFont} fontSize={11} fill={status.text}>{status.label}</text>
    </g>}
    {!tile && !layout.fits && <text className="diagram-diagnostic" fontFamily={diagramFont} fontSize={11} x={0} y={height + 13}>Label exceeds shape</text>}
  </svg>;
}

export function ComponentPreview({ type }: { type: ComponentType }) {
  return <ComponentGraphic item={makeComponent(type, "", { x: 0, y: 0 })} tile />;
}
