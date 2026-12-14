import { expect, test } from "vitest";
import { parsePortable } from "../../src/core/graph";
import { clientToWorld } from "../../src/core/geometry";
import { sampleDiagram } from "../../src/workspace/sample";
import { buildScene, connectionAnchor, fitScene, hitTest, movementGuides, objectsIn, originView, outlineTarget, resizeGuides, snapStraightTarget, spacingGuides, zoomAt } from "../../src/workspace/scene";

test("T-03-02 projects the validated synthetic graph in world space without rewriting IDs or coordinates", () => {
  const source = sampleDiagram();
  const before = JSON.stringify(source);
  const parsed = parsePortable(source);
  expect(parsed.ok, JSON.stringify(parsed.ok ? [] : parsed.issues)).toBe(true);
  if (!parsed.ok) return;
  parsed.value.document.groups.reverse();
  const scene = buildScene(parsed.value.document);
  expect(scene.groups.map(({ item }) => item.title)).toEqual(["Production environment", "Application services"]);
  const node = scene.nodes.find(({ item }) => item.label === "Sample service")!;
  expect(node.item.position).toEqual({ x: 34, y: 60 });
  expect(node.rect).toMatchObject({ x: 279, y: 124, width: 176, height: 76 });
  expect(scene.edges.map(({ item }) => item.id)).toEqual(source.document.edges.map(({ id }) => id));
  expect(JSON.stringify(source)).toBe(before);
});

test("CR-10 snaps to fractional outline positions and handles shifted center ports", () => {
  const [sample] = buildScene(sampleDiagram().document).nodes;
  const rect = { x: 100, y: 100, width: 100_000, height: 100 };
  const wide = { groups: [], nodes: [{ ...sample, rect, item: { ...sample.item, type: "general.rectangle" as const, size: rect } }] };
  const point = { x: 2111.1, y: 100 };
  const near = outlineTarget(wide, point, 2)!;
  expect(near).toMatchObject({ handleId: "top", offset: 2.011 });
  expect(connectionAnchor(wide, near)?.point.x).toBeCloseTo(point.x, 0);

  const arrow = { groups: [], nodes: [{ ...sample, rect: { ...rect, width: 200 },
    item: { ...sample.item, type: "general.arrow" as const, size: { width: 200, height: 100 } } }] };
  const shaft = outlineTarget(arrow, { x: 200, y: 122 }, 2)!;
  const anchor = connectionAnchor(arrow, shaft)!;
  expect(shaft.handleId).toBe("top");
  expect(anchor.point.x).toBeCloseTo(200, 1);
  expect(anchor.point.y).toBe(122);
});

test("CR-12 slides an endpoint along its own outline only within the axis snap limits", () => {
  const [sample] = buildScene(sampleDiagram().document).nodes;
  const rect = { x: 100, y: 300, width: 160, height: 80 };
  const scene = { groups: [], nodes: [{ ...sample, rect, item: { ...sample.item, type: "general.rectangle" as const, size: rect } }] };
  const top = { nodeId: sample.item.id, handleId: "top" } as const;
  const left = { ...top, handleId: "left" } as const;
  const vertical = snapStraightTarget(scene, top, { x: 167, y: 100 }, 1)!;
  expect(vertical.direction).toBe("vertically");
  expect(connectionAnchor(scene, vertical.endpoint)?.point).toEqual({ x: 167, y: 300 });
  const horizontal = snapStraightTarget(scene, left, { x: -40, y: 351 }, 2)!;
  expect(horizontal.direction).toBe("horizontally");
  expect(connectionAnchor(scene, horizontal.endpoint)?.point).toEqual({ x: 100, y: 351 });
  expect(snapStraightTarget(scene, top, { x: 167, y: 100 }, 2)).toBeUndefined();
  expect(snapStraightTarget(scene, top, { x: 167, y: 275 }, 1)).toBeUndefined();
  expect(snapStraightTarget(scene, { ...top, offset: 0 }, { x: 99, y: 100 }, 1)).toBeUndefined();
});

test("CI-02/04 clamps zoom and fits the supported scene without changing pointer world position", () => {
  const scene = buildScene(sampleDiagram().document);
  const pivot = { x: 280.625, y: 160.25 };
  const start = { x: 120.5, y: 13, zoom: .75 };
  const world = clientToWorld(pivot, start, originView);
  for (const requested of [.1, 1.4, 10]) {
    const next = zoomAt(start, requested, pivot);
    const atPointer = clientToWorld(pivot, next, originView);
    expect(atPointer.x).toBeCloseTo(world.x, 10);
    expect(atPointer.y).toBeCloseTo(world.y, 10);
    expect(next.zoom).toBe(Math.max(.25, Math.min(2, requested)));
  }
  expect(fitScene(null, 1000, 690)).toEqual({ view: originView, cropped: false });
  expect(fitScene(scene.bounds, 104, 104)).toMatchObject({ view: { zoom: .25 }, cropped: true });
  const fit = fitScene(scene.bounds, 936, 620);
  expect(fit.cropped).toBe(false);
  expect(scene.bounds!.x * fit.view.zoom + fit.view.x).toBeGreaterThanOrEqual(48 - 1e-6);
});

test("CI-07/08 resolves label, title, object and border targets and requires full marquee containment", () => {
  const scene = buildScene(sampleDiagram().document);
  const [outer, inner] = scene.groups;
  const client = scene.nodes[0];
  const label = scene.edges[0].label!.box;
  expect(hitTest(scene, { x: label.x + 2, y: label.y + 2 }, 1)).toBe(scene.edges[0].item.id);
  expect(hitTest(scene, { x: inner.title!.x + 3, y: inner.title!.y + 3 }, 1)).toBe(inner.item.id);
  expect(hitTest(scene, { x: outer.rect.x + 1, y: outer.rect.y + 300 }, 1)).toBe(outer.item.id);
  expect(hitTest(scene, { x: outer.rect.x + 30, y: outer.rect.y + 300 }, 1)).toBeNull();
  const overlapped = { ...scene, nodes: [client, { ...client, item: scene.nodes[1].item }] };
  const middle = { x: client.rect.x + client.rect.width / 2, y: client.rect.y + client.rect.height / 2 };
  expect(hitTest(overlapped, middle, 1)).toBe(scene.nodes[1].item.id);
  const coveringEdge = { ...scene.edges[0], label: { ...scene.edges[0].label!, box: { ...middle, width: 20, height: 15 } } };
  expect(hitTest({ ...overlapped, edges: [coveringEdge] }, middle, 1)).toBe(coveringEdge.item.id);
  const box = client.bounds;
  expect(objectsIn(scene, { ...box, width: box.width - 1 })).toEqual([]);
  expect(objectsIn(scene, box)).toEqual([client.item.id]);
});

test("CI-10 movement guides match sibling edges and scope centers with a screen-space tolerance", () => {
  const geometry = buildScene(sampleDiagram().document);
  const [root, parent] = geometry.groups;
  const child = geometry.nodes.find(({ item }) => item.parentId === parent.item.id)!;
  const sibling = { ...geometry.nodes.find(({ item }) => item.parentId !== parent.item.id)!, rect: { x: 490, y: 215, width: 100, height: 80 } };
  const scene = { nodes: [child, sibling], groups: [root, parent] };
  const visible = { x: -200, y: -100, width: 1000, height: 800 };
  const xOffset = sibling.rect.x - child.rect.x;
  const edgeDelta = { x: xOffset - 4, y: 30 };
  expect(movementGuides(scene, child, edgeDelta, visible, 1)).toEqual([]);
  const sameParent = { ...sibling, item: { ...sibling.item, parentId: child.item.parentId } };
  const scoped = { ...scene, nodes: [child, sameParent] };
  expect(movementGuides(scoped, child, edgeDelta, visible, 1)).toMatchObject([{ axis: "x", coordinate: 490, offset: xOffset }]);
  expect(movementGuides(scoped, child, edgeDelta, visible, 2)).toEqual([]);
  const middle = { x: parent.rect.x + parent.rect.width / 2, y: parent.rect.y + parent.rect.height / 2 };
  const delta = { x: middle.x - child.rect.x - child.rect.width / 2 - 2, y: middle.y - child.rect.y - child.rect.height / 2 - 2 };
  expect(movementGuides(scene, child, delta, visible, 1)).toMatchObject([
    { axis: "x", coordinate: middle.x, center: true }, { axis: "y", coordinate: middle.y, center: true },
  ]);
  const rootChild = { ...child, item: { ...child.item, parentId: null } };
  const canvasCenter = { x: 300, y: 300 };
  const rootDelta = { x: canvasCenter.x - child.rect.x - child.rect.width / 2, y: canvasCenter.y - child.rect.y - child.rect.height / 2 };
  expect(movementGuides({ nodes: [rootChild], groups: [] }, rootChild, rootDelta, visible, 1)).toMatchObject([
    { axis: "x", coordinate: 300, center: true }, { axis: "y", coordinate: 300, center: true },
  ]);
});

test("CI-10 spacing markers compare actual horizontal and vertical sibling gaps", () => {
  const scene = buildScene(sampleDiagram().document);
  const [a, b, c, d] = scene.nodes;
  const parentId = scene.groups[0].item.id;
  const box = (node: typeof a, x: number, y: number, width: number, parent: string | null = parentId) =>
    ({ ...node, item: { ...node.item, parentId: parent }, rect: { x, y, width, height: 30 } });
  const left = box(a, 0, 0, 40);
  const middle = box(b, 60, 5, 60);
  const right = box(c, 140, 1, 80);
  const outside = box(d, 55, 0, 4, null);
  const row = { nodes: [left, middle, right, outside], groups: [] };
  const marks = (scene: Parameters<typeof spacingGuides>[0], moving: typeof a, axis = "x") =>
    spacingGuides(scene, moving).filter((gap) => gap.axis === axis)
      .map(({ start, end, matched }) => [end - start, matched]);
  expect(marks(row, middle)).toEqual([[20, true], [20, true]]);
  expect(marks(row, right)).toEqual([[20, true], [20, true]]);
  const uneven = box(b, 65, 5, 60);
  expect(marks({ ...row, nodes: [left, uneven, right] }, uneven)).toEqual([[25, false], [15, false]]);
  const below = box(c, 0, 100, 50);
  const between = box(b, 3, 50, 52);
  expect(marks({ nodes: [left, between, below], groups: [] }, left, "y")).toEqual([[20, true], [20, true]]);
  const overlap = box(c, 110, 0, 80);
  expect(marks({ nodes: [middle, overlap, outside], groups: [] }, middle)).toEqual([]);
  const otherRow = box(c, 140, 40, 80);
  expect(marks({ nodes: [left, middle, otherRow], groups: [] }, middle)).toEqual([[20, false]]);
});

test("CI-12 resize guides match changed sides to sibling sides within the object's scope", () => {
  const scene = buildScene(sampleDiagram().document);
  const [first, second, third] = scene.nodes;
  const parent = scene.groups[0];
  const previous = { x: 10, y: 35, width: 60, height: 30 };
  const moving = { ...first, item: { ...first.item, parentId: parent.item.id }, rect: { ...previous, width: 85 } };
  const peer = { ...second, item: { ...second.item, parentId: parent.item.id }, rect: { x: 100, y: 35, width: 60, height: 40 } };
  const outsider = { ...third, item: { ...third.item, parentId: null }, rect: { ...peer.rect, x: 95 } };
  const scoped = { nodes: [moving, peer, outsider], groups: [parent] };
  expect(resizeGuides(scoped, moving, previous, 1)).toMatchObject([
    { axis: "x", coordinate: 100, offset: 5, target: peer.rect },
  ]);
  expect(resizeGuides(scoped, moving, previous, 2)).toEqual([]);
  expect(resizeGuides(scoped, moving, moving.rect, 1)).toEqual([]);
  const centered = { ...moving, rect: { ...previous, width: 240 } };
  expect(resizeGuides(scoped, centered, previous, 1)).toEqual([]);
  const scope = { ...parent, rect: { x: 0, y: 0, width: 70, height: 200 } };
  expect(resizeGuides({ nodes: [moving], groups: [scope] }, { ...moving, rect: { ...previous, width: 50 } }, previous, 1))
    .toEqual([]);
  const vertical = { ...moving, rect: { ...previous, height: 70 } };
  const above = { ...peer, rect: { ...peer.rect, y: 65, height: 40 } };
  expect(resizeGuides({ ...scoped, nodes: [vertical, above] }, vertical, previous, 1)).toMatchObject([
    { axis: "y", coordinate: 105, offset: 0, target: above.rect },
  ]);
});
