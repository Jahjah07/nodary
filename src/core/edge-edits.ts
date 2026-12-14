import { bendSchema, endpointSchema, type DiagramDocument, type Edge, type Position } from "./contracts";
import { directedKey, endpointIssues } from "./graph";
import { add, indexHierarchy } from "./hierarchy";
import type { Immutable } from "./immutable";
import { componentRegistry } from "./registry";
import { freeAnchor, routeInk, worldAnchor } from "./routes";
import { fail, ok, type Result } from "./validation";

export type Endpoint = Edge["source"];
export type AttachedEndpoint = Extract<Endpoint, { nodeId: string }>;
export type End = "source" | "target";
export type EdgeEdit =
  | { kind: "connect"; id: string; source: Endpoint; target: Endpoint; route?: Edge["route"]; manual?: true; arrows?: Edge["arrows"] }
  | { kind: "reconnect"; id: string; side: End; endpoint: Endpoint; route?: Edge["route"]; resetBend?: true }
  | { kind: "route"; id: string; route: Edge["route"] }
  | { kind: "bend"; id: string; bend: Position | null }
  | { kind: "move-free"; id: string; delta: Position }
  | { kind: "delete"; id: string };

type Graph = Immutable<Pick<DiagramDocument, "nodes" | "groups" | "edges">>;

export function candidateEdge(graph: Graph, edit: Exclude<EdgeEdit, { kind: "delete" }>): Result<Immutable<Edge>> {
  const original = graph.edges.find(({ id }) => id === edit.id);
  if (edit.kind === "connect" ? original : !original) {
    return fail({ code: "INVALID_ENDPOINT", path: ["edges"], message: "This connection has changed." });
  }
  const edge = edit.kind === "connect" ? { ...componentRegistry.edgeDefaults, id: edit.id, source: edit.source, target: edit.target } : { ...original! };
  if (edit.kind === "connect") {
    if (edit.manual) edge.manual = true;
    if (edit.arrows) edge.arrows = edit.arrows;
  }
  if (edit.kind === "reconnect") {
    edge[edit.side] = edit.endpoint;
    if (edit.resetBend) delete edge.bend;
  }
  if (edit.kind === "move-free") {
    if (edge.source.nodeId !== null || edge.target.nodeId !== null) {
      return fail({ code: "INVALID_ENDPOINT", path: ["edges"], message: "Move each unattached end or move its attached component." });
    }
    edge.source = { ...edge.source, point: add(edge.source.point, edit.delta) };
    edge.target = { ...edge.target, point: add(edge.target.point, edit.delta) };
  }
  if (edit.kind === "connect" || edit.kind === "reconnect" || edit.kind === "move-free") {
    if (!endpointSchema.safeParse(edge.source).success || !endpointSchema.safeParse(edge.target).success) {
      return fail({ code: "INVALID_ENDPOINT", path: ["edges"], message: "Choose a connection point within the supported limits." });
    }
  }
  if (edit.kind === "bend") {
    if (edit.bend === null) delete edge.bend;
    else {
      const parsed = bendSchema.safeParse(edit.bend);
      if (!parsed.success) return fail({ code: "INVALID_FIELD", path: ["edges", "bend"], message: "The route adjustment exceeds the supported coordinate limits." });
      edge.bend = parsed.data;
    }
  } else if ("route" in edit && edit.route) edge.route = edit.route;
  const issues = endpointIssues(edge, new Map([...graph.nodes, ...graph.groups].map((item) => [item.id, item])));
  if (issues.length) return fail(...issues);
  const key = directedKey(edge);
  if (graph.edges.some((other) => other.id !== edge.id && directedKey(other) === key)) {
    return fail({ code: "DUPLICATE_EDGE", path: ["edges"], message: "This directed connection already exists." });
  }
  return ok(edge);
}

export function applyEdgeEdit(draft: DiagramDocument, edit: EdgeEdit): Result<void> {
  if (edit.kind === "delete") {
    const index = draft.edges.findIndex(({ id }) => id === edit.id);
    if (index >= 0) draft.edges.splice(index, 1);
    return ok(undefined);
  }
  const candidate = candidateEdge(draft, edit);
  if (!candidate.ok) return candidate;
  const edge = structuredClone(candidate.value);
  const hierarchy = indexHierarchy(draft);
  if (!hierarchy.ok) return hierarchy;
  const anchor = (endpoint: Endpoint) => {
    if (endpoint.nodeId === null) return freeAnchor(endpoint);
    const { item, world } = hierarchy.value.get(endpoint.nodeId)!;
    return worldAnchor(item, { ...world, ...item.size }, endpoint.handleId, endpoint.offset)!;
  };
  const route = routeInk(anchor(edge.source), anchor(edge.target), edge);
  if (!route.ok) return route;
  if (edit.kind === "connect") draft.edges.push(edge);
  else draft.edges[draft.edges.findIndex(({ id }) => id === edit.id)] = edge;
  return ok(undefined);
}
