"use client";

import { ConnectionMode, EdgeLabelRenderer, Handle, Position as Port, ReactFlow, ViewportPortal, type Edge as FlowEdge, type EdgeProps, type Node as FlowNode, type NodeProps } from "@xyflow/react";
import type { Boundary, Node, Position, Viewport } from "../core/contracts";
import type { Immutable } from "../core/immutable";
import { visualOf } from "../core/visual";
import { dashPattern } from "../core/routes";
import { ComponentGraphic, DiagramLabel } from "./component-graphic";
import type { Scene } from "./scene";
import "@xyflow/react/dist/style.css";

type SceneNode = FlowNode<{ item: Immutable<Node | Boundary>; selected: boolean; label: Scene["nodes"][number]["label"]; rect: Scene["nodes"][number]["rect"]; layer: number }>;
type SceneConnector = FlowEdge<{ edge: Scene["edges"][number]; selected: boolean }>;
const ports = { top: Port.Top, right: Port.Right, bottom: Port.Bottom, left: Port.Left };
function DiagramObject({ data }: NodeProps<SceneNode>) {
  const { item, selected } = data;
  const frame = "title" in item;
  return <>
    <ComponentGraphic item={item} selected={selected} label={data.label} hideTitle={frame} />
    {frame && item.title && <EdgeLabelRenderer><svg className="boundary-title-layer" data-frame-id={item.id}
      width={data.rect.width} height={data.rect.height} style={{ left: data.rect.x, top: data.rect.y, zIndex: 1 + data.layer }}>
      <DiagramLabel style={item.style.text} placements={data.label.placements} className="frame-title" />
    </svg></EdgeLabelRenderer>}
    {visualOf(item).anchors.map(({ id, position }) => <Handle className="projection-port" key={id} id={id}
      type="source" position={ports[id]} isConnectable={false}
      style={{ left: position.x, top: position.y, right: "auto", bottom: "auto", transform: "translate(-50%, -50%)" }} />)}
  </>;
}

const poly = (points: Position[]) => points.map(({ x, y }) => `${x},${y}`).join(" ");
export function Connector({ data }: Pick<EdgeProps<SceneConnector>, "data">) {
  const { edge, selected } = data!;
  const { style } = edge.item;
  const label = edge.label;
  return <>
    {selected && <polyline className="connection-selection" points={poly(edge.points)} fill="none" strokeOpacity={.65}
      strokeWidth={style.strokeWidth + 5} strokeLinejoin="round" />}
    <polyline className="connection-line" data-edge-id={edge.item.id} data-route={edge.item.route}
      data-source={edge.item.source.nodeId} data-target={edge.item.target.nodeId}
      data-source-handle={edge.item.source.handleId} data-target-handle={edge.item.target.handleId}
      points={poly(edge.line)} fill="none" stroke={style.stroke} strokeWidth={style.strokeWidth}
      strokeDasharray={dashPattern(style)?.join(" ")} strokeLinejoin="round" strokeLinecap="round" data-selected={selected} />
    {edge.arrows.map((arrow, i) => <polygon key={i} data-edge-arrow={edge.item.id} points={poly(arrow)} fill={style.stroke} />)}
    {label && <EdgeLabelRenderer><svg className="diagram-edge-label" data-selected={selected} style={{
      left: label.box.x, top: label.box.y, width: label.box.width, height: label.box.height,
    }} viewBox={`0 0 ${label.box.width} ${label.box.height}`}>
      <g transform={label.transform(label.box.x, label.box.y)}>
        <rect width={label.width} height={label.height} fill={label.paint.fill} fillOpacity={label.paint.opacity} stroke={label.paint.stroke} />
        <DiagramLabel style={style.text} placements={label.placements} />
      </g>
    </svg></EdgeLabelRenderer>}
  </>;
}
const nodeTypes = { diagram: DiagramObject };
const edgeTypes = { connector: Connector };

// T-03-02 Render from canonical state. No renderer event is allowed to commit graph or selection changes.
export function Projection({ scene, viewport, selection }: { scene: Scene; viewport: Viewport; selection: readonly string[] }) {
  const active = new Set(selection);
  const nodes: SceneNode[] = [...scene.groups, ...scene.nodes].map((entry, index) => ({
    id: entry.item.id, parentId: entry.item.parentId ?? undefined, position: entry.item.position,
    type: "diagram", ...entry.item.size, measured: entry.item.size,
    data: { item: entry.item, selected: active.has(entry.item.id), label: entry.label, rect: entry.rect, layer: index },
    zIndex: "title" in entry ? index : 250 + index,
  }));
  const edges: SceneConnector[] = scene.edges.flatMap((edge) => edge.item.source.nodeId === null || edge.item.target.nodeId === null ? [] : [{
    id: edge.item.id, source: edge.item.source.nodeId, target: edge.item.target.nodeId,
    sourceHandle: edge.item.source.handleId, targetHandle: edge.item.target.handleId,
    type: "connector", zIndex: 200, data: { edge, selected: active.has(edge.item.id) },
  }]);
  const freeEdges = scene.edges.filter(({ item }) => item.source.nodeId === null || item.target.nodeId === null);
  return <div className="projection" aria-hidden="true">
    <ReactFlow<SceneNode, SceneConnector> nodes={nodes} edges={edges} viewport={viewport}
      nodeTypes={nodeTypes} edgeTypes={edgeTypes} connectionMode={ConnectionMode.Loose} zIndexMode="manual"
      nodesDraggable={false} nodesConnectable={false} edgesReconnectable={false} elementsSelectable={false}
      nodesFocusable={false} edgesFocusable={false} disableKeyboardA11y autoPanOnNodeFocus={false}
      panOnDrag={false} panOnScroll={false} zoomOnScroll={false} zoomOnPinch={false} zoomOnDoubleClick={false}
      selectionOnDrag={false} selectionKeyCode={null} multiSelectionKeyCode={null} deleteKeyCode={null}
      panActivationKeyCode={null} zoomActivationKeyCode={null} minZoom={.25} maxZoom={2} proOptions={{ hideAttribution: true }}
      preventScrolling={false}>
      {freeEdges.length > 0 && <ViewportPortal><svg className="free-connector-layer">
        {freeEdges.map((edge) => <Connector key={edge.item.id} data={{ edge, selected: active.has(edge.item.id) }} />)}
      </svg></ViewportPortal>}
    </ReactFlow>
  </div>;
}
