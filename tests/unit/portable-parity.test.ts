import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { describe, expect, test } from "vitest";
import reference from "../../docs/02-architecture/schemas/DGS-05_Portable_Diagram_Schema_v1_CR-01.json";
import { parseStructure } from "../../src/core/contracts";
import example from "../fixtures/schema/DGS-05_Example_Architecture_v1.json";
import basic from "../fixtures/templates/DGS-06_Template_Basic_Flowchart_v1.json";
import architecture from "../fixtures/templates/DGS-06_Template_IT_Architecture_v1.json";
import benchmark from "../fixtures/benchmark/DGS-10_Reference_Benchmark_100N_150E_v1.json";

const ajv = new Ajv2020({ strict: true, strictTypes: false });
addFormats(ajv);
const validate = ajv.compile(reference);
const copy = () => structuredClone(example);

function verify(input: unknown, accepted: boolean) {
  expect(validate(input), JSON.stringify(validate.errors)).toBe(accepted);
  expect(parseStructure(input).ok).toBe(accepted);
}

describe("DGS-05 DM-01–04/21, original fixtures and CR-01 reference parity", () => {
  test.each([example, basic, architecture, benchmark])("validates supplied fixture %# in both validators", (fixture) => {
    verify(fixture, true);
  });

  test("DGS-05 DM-03 preserves allowlisted V0.2 typography on all label types", () => {
    const fixture = copy();
    const { nodes, groups, edges } = fixture.document;
    const formatting = { fontFamily: "mono", fontWeight: "bold", fontStyle: "italic" };
    nodes[0].label = groups[0].title = edges[0].label = "Heading\nDetails";
    for (const item of [nodes[0], groups[0], edges[0]]) {
      Object.assign(item.style.text, formatting, { lineStyles: [null, { fontWeight: "normal", fontSize: 12.5 }] });
    }
    verify(fixture, true);
    expect(parseStructure(fixture)).toEqual({ ok: true, value: fixture });
  });

  test("DGS-05 CR-09 accepts the new shapes and explicitly bounded editor fields", () => {
    const fixture = copy();
    const { nodes, groups, edges } = fixture.document;
    ["general.arrow", "general.double_arrow", "general.triangle", "general.hexagon"].forEach((type, index) => {
      Object.assign(nodes[index], { type, status: "not_specified" });
      Object.assign(nodes[index].style.text, { verticalAlign: "bottom" });
    });
    Object.assign(groups[0].style.text, { verticalAlign: "middle" });
    Object.assign(edges[0], { bend: { x: -80.5, y: 32 } });
    Object.assign(edges[0].style, { labelBorder: "solid", labelBorderColor: "#112233", labelOrientation: "up",
      labelFill: "#F0F0F0", labelFillOpacity: .5 });
    verify(fixture, true);
    expect(parseStructure(fixture)).toEqual({ ok: true, value: fixture });
  });

  test("DGS-05 CR-10 reads free points and attached offsets in portable v1", () => {
    const fixture = copy();
    const edge = fixture.document.edges[0];
    Object.assign(edge, { manual: true, source: { nodeId: null, handleId: "right", point: { x: -10, y: 100 } },
      target: { ...edge.target, offset: 25.125 } });
    verify(fixture, true);
    expect(parseStructure(fixture)).toEqual({ ok: true, value: fixture });
    Object.assign(edge.source, { offset: 10 });
    verify(fixture, false);
  });

  const variants: [string, (value: ReturnType<typeof copy>) => void][] = [
    ["unknown graph field", (value) => Object.assign(value.document.nodes[0], { measured: {} })],
    ["unknown envelope field", (value) => Object.assign(value, { history: [] })],
    ["unknown nested style", (value) => Object.assign(value.document.nodes[0].style.text, { font: "custom" })],
    ["arbitrary font stack", (value) => Object.assign(value.document.nodes[0].style.text, { fontFamily: "url(https://example.test/font)" })],
    ["invalid font weight", (value) => Object.assign(value.document.groups[0].style.text, { fontWeight: 700 })],
    ["invalid font style", (value) => Object.assign(value.document.edges[0].style.text, { fontStyle: "oblique" })],
    ["arbitrary line font", (value) => Object.assign(value.document.nodes[0].style.text, { lineStyles: [{ fontFamily: "remote" }] })],
    ["out-of-range line font size", (value) => Object.assign(value.document.edges[0].style.text, { lineStyles: [{ fontSize: 73 }] })],
    ["wrong version", (value) => { value.document.schemaVersion = 2; }],
    ["invalid UUID variant", (value) => { value.document.id = "00000000-0000-4000-1000-000000000001"; }],
    ["UUID trailing newline", (value) => { value.document.id += "\n"; }],
    ["noncanonical color", (value) => { value.document.nodes[0].style.fill = "#abcdef"; }],
    ["zero width", (value) => { value.document.nodes[0].size.width = 0; }],
    ["infinite position", (value) => { value.document.nodes[0].position.x = Infinity; }],
    ["invalid date", (value) => { value.document.createdAt = "2026-02-29T00:00:00.000Z"; }],
    ["leap second", (value) => { value.document.createdAt = "2024-12-31T23:59:60.000Z"; }],
    ["padded title", (value) => { value.document.title = " Test"; }],
    ["text beyond code-point limit", (value) => { value.document.nodes[0].label = "🚀".repeat(1001); }],
    ["unknown handle", (value) => { value.document.edges[0].target.handleId = "north"; }],
    ["out-of-range outline offset", (value) => Object.assign(value.document.edges[0].target, { offset: 100.5 })],
    ["attached point with a world position", (value) => Object.assign(value.document.edges[0].target, { point: { x: 0, y: 0 } })],
    ["free point without coordinates", (value) => Object.assign(value.document.edges[0].target, { nodeId: null })],
    ["out-of-bounds bend", (value) => Object.assign(value.document.edges[0], { bend: { x: 2_000_001, y: 0 } })],
    ["unknown bend field", (value) => Object.assign(value.document.edges[0], { bend: { x: 0, y: 0, path: "M1 1" } })],
    ["unknown label orientation", (value) => Object.assign(value.document.edges[0].style, { labelOrientation: "diagonal" })],
    ["invalid label opacity", (value) => Object.assign(value.document.edges[0].style, { labelFillOpacity: 1.1 })],
    ["free-form label fill", (value) => Object.assign(value.document.edges[0].style, { labelFill: "url(https://example.test/paint)" })],
    ["connector vertical text alignment", (value) => Object.assign(value.document.edges[0].style.text, { verticalAlign: "bottom" })],
    ["unknown vertical alignment", (value) => Object.assign(value.document.nodes[0].style.text, { verticalAlign: "baseline" })],
    ["group in node collection", (value) => { value.document.nodes[0].type = "general.boundary"; }],
    ["disallowed status", (value) => { Object.assign(value.document.nodes[0], { type: "general.note", status: "pending" }); }],
    ["invalid viewport", (value) => { Object.assign(value, { viewport: { x: 0, y: 0, zoom: 0.249 } }); }],
  ];
  test.each(variants)("rejects %s", (_, apply) => {
    const fixture = copy();
    apply(fixture);
    verify(fixture, false);
  });

  const fields = [
    { path: ["document", "title"], apply: (f: ReturnType<typeof copy>, x: string) => { f.document.title = x; } },
    { path: ["document", "nodes", 0, "label"], apply: (f: ReturnType<typeof copy>, x: string) => { f.document.nodes[0].label = x; } },
    { path: ["document", "groups", 0, "title"], apply: (f: ReturnType<typeof copy>, x: string) => { f.document.groups[0].title = x; } },
    { path: ["document", "edges", 0, "label"], apply: (f: ReturnType<typeof copy>, x: string) => { f.document.edges[0].label = x; } },
  ];
  test.each(fields)("preserves text and identifies the prohibited character at $path", ({ path, apply }) => {
    const fixture = copy();
    apply(fixture, "🚀\t<mark>&\n\u{1FFFE}");
    verify(fixture, true);
    for (const [char, codePoint] of [["\uFFFE", "U+FFFE"], ["\uFFFF", "U+FFFF"], ["\uD800", "U+D800"], ["\r", "U+000D"], ["\u0085", "U+0085"]]) {
      apply(fixture, `a${char}b`);
      const original = JSON.stringify(fixture);
      verify(fixture, false);
      expect(parseStructure(fixture)).toMatchObject({ ok: false, issues: [{ code: "INVALID_TEXT", path, codePoint }] });
      expect(JSON.stringify(fixture)).toBe(original);
    }
  });

  test("counts supplementary characters as single code points and accepts leap day", () => {
    const fixture = copy();
    fixture.document.title = "🚀".repeat(120);
    fixture.document.nodes[0].label = "🚀".repeat(1000);
    fixture.document.createdAt = "2024-02-29T00:00:00.000Z";
    verify(fixture, true);
  });

  test("accepts a blank graph with canonical metadata and nullable viewport", () => {
    const fixture = copy();
    Object.assign(fixture.document, { title: "Untitled", nodes: [], groups: [], edges: [] });
    Object.assign(fixture, { viewport: null });
    verify(fixture, true);
    fixture.document.title = " ";
    verify(fixture, false);
  });
});

test("DGS-05 DM-03 rejects unsafe own keys before Zod or accessors", () => {
  const original = copy();
  const input = JSON.parse(JSON.stringify(original).replace('"viewport":', '"__proto__":{},"viewport":'));
  expect(parseStructure(input)).toMatchObject({ ok: false, issues: [{ code: "UNSUPPORTED_DATA" }] });
  const nested = copy();
  Object.defineProperty(nested.document.nodes[0].style, "constructor", { value: {}, enumerable: true });
  expect(parseStructure(nested)).toMatchObject({ ok: false, issues: [{ code: "UNSUPPORTED_DATA" }] });
  const getter = () => { throw Error("Accessor evaluated"); };
  expect(parseStructure({ get document() { return getter(); }, viewport: null })).toMatchObject({ ok: false });
});
