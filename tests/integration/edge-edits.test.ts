import { expect, test } from "vitest";
import architecture from "../fixtures/schema/DGS-05_Example_Architecture_v1.json";
import { openCommandState, type CommandState } from "../../src/core/commands";
import { componentDispatcher, makeComponent } from "../../src/core/component-edits";
import type { DiagramDocument, Edge } from "../../src/core/contracts";
import { type EdgeEdit, type Endpoint } from "../../src/core/edge-edits";
import { parsePortable } from "../../src/core/graph";
import { componentRegistry } from "../../src/core/registry";
import { anchorMidpoint } from "../../src/core/routes";
import { serializeSvg } from "../../src/core/svg-export";
import { buildScene } from "../../src/workspace/scene";
import { sampleDiagram } from "../../src/workspace/sample";
import { remapDiagram } from "../../src/application/document-lifecycle";

const id = (n: number) => `ad59fdda-0186-45c3-a0e6-${String(n).padStart(12, "0")}`;
const dispatcher = componentDispatcher();
function open(input: unknown) {
  const result = openCommandState(input);
  if (!result.ok) throw Error(JSON.stringify(result.issues));
  return result.value;
}
const run = (state: CommandState, payload: EdgeEdit) => dispatcher.dispatch(state, { type: "edge", payload, expectedGeneration: state.generation });
function applied(state: CommandState, payload: EdgeEdit) {
  const result = run(state, payload);
  if (result.status !== "committed") throw Error(JSON.stringify(result));
  return result.state;
}
function rejects(state: CommandState, payload: EdgeEdit, code: string) {
  const result = run(state, payload);
  expect(result).toMatchObject({ status: "rejected", issues: [{ code }] });
  expect(result.state).toBe(state);
}
const endpoint = (nodeId: string, handleId: Endpoint["handleId"] = "right") => ({ nodeId, handleId });

test("CR-10 / DM-09–11 preserves manual arrow endpoints, history and independent copies", () => {
  const document = sampleDiagram().document;
  document.edges = [];
  const state = open({ document, viewport: null });
  const source = { nodeId: null, handleId: "right", point: { x: -300, y: -150 } } as const;
  const target = { nodeId: null, handleId: "left", point: { x: -160, y: -100 } } as const;
  const place = { kind: "connect", id: id(21), source, target, route: "straight", arrows: "both" } as const;
  rejects(state, { ...place, source: endpoint(document.nodes[0].id) }, "INVALID_ENDPOINT");
  const inserted = applied(state, { ...place, manual: true });
  expect(buildScene(inserted.document).edges[0].points).toEqual([source.point, target.point]);
  const moved = applied(inserted, { kind: "move-free", id: place.id, delta: { x: 20, y: 10 } });
  expect(buildScene(moved.document).edges[0].points).toEqual([{ x: -280, y: -140 }, { x: -140, y: -90 }]);
  expect(dispatcher.undo(moved).state.document.edges).toEqual(inserted.document.edges);
  const node = document.nodes[0];
  const attached = applied(moved, { kind: "reconnect", id: place.id, side: "target", endpoint: { ...endpoint(node.id, "left"), offset: 25 } });
  const shape = buildScene(attached.document).nodes.find(({ item }) => item.id === node.id)!;
  const anchor = buildScene(attached.document).edges[0].target.point;
  expect(anchor.y).toBeCloseTo(shape.rect.y + shape.rect.height / 4);
  expect(anchor.x).toBeCloseTo(shape.rect.x);
  rejects(attached, { kind: "move-free", id: place.id, delta: { x: 1, y: 0 } }, "INVALID_ENDPOINT");
  rejects(attached, { kind: "reconnect", id: place.id, side: "target", endpoint: { ...endpoint(node.id), offset: 101 } }, "INVALID_ENDPOINT");
  let serial = 100;
  const copy = remapDiagram(attached.document, null, attached.document.updatedAt, () => id(serial++));
  expect(copy.ok).toBe(true);
  if (!copy.ok) throw Error("Expected a valid remapped diagram");
  expect(copy.value.document.edges[0].source).toEqual(attached.document.edges[0].source);
  expect(copy.value.document.edges[0].target).toEqual({ ...attached.document.edges[0].target, nodeId: copy.value.document.nodes[0].id });
});

test("CR-09 / DM-11 preserves relative route adjustments across reconnection and history", () => {
  const start = open(sampleDiagram());
  const original = buildScene(start.document).edges[0];
  const id = original.item.id;
  const bend = { x: 130, y: -95 };
  const adjusted = applied(start, { kind: "bend", id, bend });
  const reconnect = applied(adjusted, { kind: "reconnect", id, side: "target", endpoint: endpoint(start.document.nodes[3].id, "bottom") });
  for (const state of [adjusted, reconnect]) {
    const edge = buildScene(state.document).edges[0];
    const midpoint = anchorMidpoint(edge.source, edge.target);
    expect(edge.item.bend).toEqual(bend);
    expect(edge.routeControl).toEqual({ x: midpoint.x + bend.x, y: midpoint.y + bend.y });
    expect(edge.points[0]).toEqual(edge.source.point);
    expect(edge.points.at(-1)).toEqual(edge.target.point);
    expect(edge.points.slice(1).every((p, i) => p.x === edge.points[i].x || p.y === edge.points[i].y)).toBe(true);
    expect(edge.points.slice(1).some((p, i) => {
      const q = edge.points[i], control = edge.routeControl;
      return (p.x === q.x && control.x === p.x && (control.y - p.y) * (control.y - q.y) <= 0) ||
        (p.y === q.y && control.y === p.y && (control.x - p.x) * (control.x - q.x) <= 0);
    })).toBe(true);
  }
  const straight = applied(adjusted, { kind: "route", id, route: "straight" });
  const straightEdge = buildScene(straight.document).edges[0];
  expect(straightEdge.points).toEqual([straightEdge.source.point, straightEdge.routeControl, straightEdge.target.point]);
  rejects(adjusted, { kind: "bend", id, bend: { x: Infinity, y: 0 } }, "INVALID_FIELD");
  const reset = applied(adjusted, { kind: "bend", id, bend: null });
  expect(buildScene(reset.document).edges[0].points).toEqual(original.points);
  const restored = dispatcher.undo(reset).state;
  expect(restored.document.edges).toEqual(adjusted.document.edges);
  expect(dispatcher.redo(restored).state.document.edges).toEqual(reset.document.edges);
});

test("DM-09/10 and CI-19 validate canonical direction, capabilities and history", () => {
  const { document } = sampleDiagram();
  document.edges = [];
  const text = makeComponent("general.text", id(1), { x: 0, y: -400 }) as DiagramDocument["nodes"][number];
  const note = makeComponent("general.note", id(2), { x: 0, y: -600 }) as DiagramDocument["nodes"][number];
  document.nodes.push(text, note);
  const [a, b, c] = document.nodes.map(({ id }) => id);
  const start = open({ document, viewport: null });
  const first = { kind: "connect", id: id(10), source: endpoint(a), target: endpoint(b, "left") } as const;
  const second = { ...first, id: id(11), target: endpoint(c, "top") };
  const branch = applied(applied(start, first), second);
  expect(branch.document.edges[0]).toEqual({ ...componentRegistry.edgeDefaults, id: first.id, source: first.source, target: first.target });
  rejects(branch, { ...first, id: id(12) }, "DUPLICATE_EDGE");
  rejects(branch, { ...first, id: id(12), target: endpoint(a, "top") }, "SELF_LOOP");
  for (const invalid of [text.id, note.id, id(999)]) {
    rejects(branch, { ...first, id: id(12), target: endpoint(invalid) }, "INVALID_ENDPOINT");
    rejects(branch, { ...first, id: id(12), source: endpoint(invalid) }, "INVALID_ENDPOINT");
  }
  rejects(branch, { ...first, id: id(12), target: endpoint(b, "diagonal" as Endpoint["handleId"]) }, "INVALID_ENDPOINT");
  const bothDirections = applied(branch, { ...first, id: id(13), source: first.target, target: first.source });
  const distinct = applied(bothDirections, { ...first, id: id(14), source: endpoint(a, "top") });
  const cycle = applied(distinct, { ...first, id: id(15), source: endpoint(c, "bottom"), target: endpoint(a, "left") });
  expect(cycle.document.edges).toHaveLength(5);
  expect(cycle.history.past).toHaveLength(5);
  const deleted = applied(cycle, { kind: "delete", id: first.id });
  expect(deleted.document.nodes).toEqual(cycle.document.nodes);
  expect(deleted.document.edges).toEqual(cycle.document.edges.slice(1));
  expect(dispatcher.undo(deleted).state.document.edges).toEqual(cycle.document.edges);
  const invalidImport = structuredClone(document);
  const original = branch.document.edges[0];
  invalidImport.edges = [{ ...structuredClone(original), target: endpoint(text.id) }];
  expect(parsePortable({ document: invalidImport, viewport: null })).toMatchObject({ ok: false, issues: [{ code: "INVALID_ENDPOINT" }] });
});

test("DM-11 changes either endpoint, preserves labeled styling, and keeps invalid/no-op snapshots", () => {
  const fixture = sampleDiagram();
  const old = fixture.document.edges[0];
  old.arrows = "both";
  old.style.strokeStyle = "dashed";
  old.style.strokeWidth = 3.5;
  const [client, gateway, service, worker, database] = fixture.document.nodes.map(({ id }) => id);
  const start = open(fixture);
  const newTarget = endpoint(database, "right");
  const targetEdit = { kind: "reconnect", id: old.id, side: "target", endpoint: newTarget } as const;
  const targetChanged = applied(start, targetEdit);
  expect(targetChanged.document.edges[0]).toEqual({ ...old, target: newTarget });
  const sourceEdit = { kind: "reconnect", id: old.id, side: "source", endpoint: endpoint(worker, "top") } as const;
  const sourceChanged = applied(targetChanged, sourceEdit);
  expect(sourceChanged.document.edges[0]).toEqual({ ...old, target: newTarget, source: sourceEdit.endpoint });
  rejects(sourceChanged, { ...sourceEdit, endpoint: endpoint(database) }, "SELF_LOOP");
  expect(run(sourceChanged, sourceEdit)).toEqual({ status: "noop", state: sourceChanged });
  expect(dispatcher.dispatch(sourceChanged, { type: "edge", payload: sourceEdit, expectedGeneration: 0 }).state).toBe(sourceChanged);
  expect(sourceChanged.history.past).toHaveLength(2);
  const withConflict = applied(start, { kind: "connect", id: id(20), source: endpoint(client), target: endpoint(service, "bottom") });
  rejects(withConflict, { ...targetEdit, endpoint: endpoint(service, "bottom") }, "DUPLICATE_EDGE");
  expect(withConflict.document.edges[0].target.nodeId).toBe(gateway);
  const straight = applied(sourceChanged, { kind: "route", id: old.id, route: "straight" });
  expect(straight.document.edges[0]).toEqual({ ...sourceChanged.document.edges[0], route: "straight" });
  expect(buildScene(straight.document).edges[0].points).toHaveLength(2);
});

test("cross-boundary connections resolve after canonical move and resize without changing references", () => {
  const start = open(architecture);
  const child = start.document.nodes.find((node) => node.parentId && node.type.startsWith("arch."))!;
  const outside = start.document.nodes.find((node) => !node.parentId && node.type.startsWith("arch."))!;
  const payload = { kind: "connect", id: id(91), source: endpoint(child.id, "bottom"), target: endpoint(outside.id, "top") } as const;
  const linked = applied(start, payload);
  const initial = buildScene(linked.document);
  const moved = dispatcher.dispatch(linked, { type: "component",
    payload: { kind: "move", ids: [outside.id], reference: outside.id, delta: { x: -81, y: -63 } } });
  expect(moved.status).toBe("committed");
  const movedScene = buildScene(moved.state.document);
  const edge = movedScene.edges.at(-1)!;
  expect(edge.item).toEqual(linked.document.edges.at(-1));
  expect(edge.source.point).toEqual(initial.edges.at(-1)!.source.point);
  expect(edge.target.point).toEqual({ x: initial.edges.at(-1)!.target.point.x - 80, y: initial.edges.at(-1)!.target.point.y - 60 });
  const box = movedScene.nodes.find(({ item }) => item.id === outside.id)!.rect;
  const resized = dispatcher.dispatch(moved.state, { type: "component",
    payload: { kind: "resize", id: outside.id, rect: { ...box, width: box.width + 48 } } });
  expect(resized.status).toBe("committed");
  const resizedEdge = buildScene(resized.state.document).edges.at(-1)!;
  expect(resizedEdge.item as Edge).toEqual(edge.item);
  expect(resizedEdge.target.point).toEqual({ x: edge.target.point.x + 24, y: edge.target.point.y });
});

test("CR-11 / DM-09–11 and CI-27/28 keeps frame endpoints valid through move, resize, duplicate and ungroup", () => {
  const { document } = sampleDiagram();
  const boundary = makeComponent("general.boundary", id(31), { x: 200, y: 100 });
  const child = makeComponent("general.rectangle", id(32), { x: 80, y: 72 });
  if (boundary.type !== "general.boundary" || child.type === "general.boundary") throw Error("Invalid synthetic components");
  child.parentId = boundary.id;
  document.groups = [boundary];
  document.nodes = [child];
  document.edges = [];
  const start = open({ document, viewport: null });
  const link = { kind: "connect", id: id(33), source: { ...endpoint(boundary.id, "left"), offset: 25 }, target: endpoint(child.id, "left") } as const;
  const linked = applied(start, link);
  rejects(linked, { ...link, id: id(34), target: endpoint(boundary.id, "right") }, "SELF_LOOP");
  const initial = buildScene(linked.document).edges[0];
  expect(initial.source.point).toEqual({ x: 200, y: 155 });
  expect(initial.points[1].x).toBeGreaterThan(initial.source.point.x);
  const moved = dispatcher.dispatch(linked, { type: "component",
    payload: { kind: "move", ids: [boundary.id], reference: boundary.id, delta: { x: 20, y: 40 } } });
  expect(moved.status).toBe("committed");
  const scene = buildScene(moved.state.document);
  expect(scene.edges[0].source.point).toEqual({ x: 220, y: 195 });
  const resized = dispatcher.dispatch(moved.state, { type: "component",
    payload: { kind: "resize", id: boundary.id, rect: { ...scene.groups[0].rect, height: 300 } } });
  expect(resized.status).toBe("committed");
  const resizedScene = buildScene(resized.state.document);
  expect(resizedScene.edges[0].source.point).toEqual({ x: 220, y: 215 });
  const svg = serializeSvg(resizedScene, document.title);
  expect(svg.ok).toBe(true);
  if (!svg.ok) throw Error("Expected a valid boundary connection export");
  const points = resizedScene.edges[0].line.map(({ x, y }) => `${x},${y}`).join(" ");
  expect(svg.value.text).toContain(`<polyline points="${points}"`);

  const duplicate = dispatcher.dispatch(resized.state, { type: "hierarchy", payload: { kind: "duplicate", ids: [boundary.id],
    copies: { [boundary.id]: id(35), [child.id]: id(36), [link.id]: id(37) } } });
  expect(duplicate.status).toBe("committed");
  expect(duplicate.state.document.edges[1]).toMatchObject({ source: { nodeId: id(35), offset: 25 }, target: { nodeId: id(36) } });
  const ungrouped = dispatcher.dispatch(duplicate.state, { type: "hierarchy", payload: { kind: "ungroup", ids: [boundary.id] } });
  expect(ungrouped.status).toBe("committed");
  expect(ungrouped.state.document.nodes[0]).toMatchObject({ id: child.id, parentId: null });
  expect(ungrouped.state.document.edges.map(({ id: edgeId }) => edgeId)).toEqual([id(37)]);
  expect(dispatcher.undo(ungrouped.state).state.document.edges).toEqual(duplicate.state.document.edges);
});
