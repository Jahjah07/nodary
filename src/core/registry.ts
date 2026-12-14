import { z } from "zod";
import definitions from "../../docs/03-design/references/DGS-06_Component_Registry_v1.json";
import {
  boundaryType, colorSchema, edgeSchema, groupStyleSchema, handles, nodeStyleSchema, nodeTypes, sizeSchema, statusSchema,
} from "./contracts";
import { freeze, type Immutable } from "./immutable";

// DGS-06 trusted definitions. No portable document can inject a registry entry.
const fields = ["fill", "stroke", "strokeWidth", "strokeStyle", "text.color", "text.fontSize", "text.align", "fillOpacity"] as const;
const shared = {
  displayName: z.string().min(1), defaultSize: sizeSchema, minSize: sizeSchema,
  allowedHandles: z.array(z.enum(handles)), supportsStatus: z.boolean(), resizable: z.boolean(),
  editableStyleFields: z.array(z.enum(fields)), primitiveKey: z.string().min(1), iconKey: z.string().nullable(),
  textRegionKey: z.string().min(1), aspectRatio: z.number().positive().nullable(),
};
const registrySchema = z.strictObject({
  registryVersion: z.literal(1), diagramSchemaVersion: z.literal(1), description: z.string(),
  components: z.array(z.discriminatedUnion("entity", [
    z.strictObject({ ...shared, entity: z.literal("node"), type: z.enum(nodeTypes), defaultLabel: z.string(), defaultStyle: nodeStyleSchema }),
    z.strictObject({ ...shared, entity: z.literal("group"), type: z.literal(boundaryType), defaultTitle: z.string(), defaultStyle: groupStyleSchema }),
  ])),
  edgeDefaults: edgeSchema.pick({ label: true, route: true, arrows: true, style: true }),
  statuses: z.record(statusSchema, z.strictObject({ label: z.string(), marker: colorSchema, text: colorSchema, visible: z.boolean() })),
});

export type Component = z.infer<typeof registrySchema>["components"][number];
const rectangle = definitions.components.find(({ type }) => type === "general.rectangle")!;
const extraShapes = [
  { type: "general.arrow", displayName: "Block Arrow", defaultLabel: "Arrow", width: 160, height: 96, minWidth: 96, minHeight: 64 },
  { type: "general.double_arrow", displayName: "Double Block Arrow", defaultLabel: "Both ways", width: 180, height: 96, minWidth: 112, minHeight: 64 },
  { type: "general.triangle", displayName: "Triangle", defaultLabel: "Triangle", width: 160, height: 112, minWidth: 96, minHeight: 88 },
  { type: "general.hexagon", displayName: "Hexagon", defaultLabel: "Hexagon", width: 144, height: 84, minWidth: 72, minHeight: 48 },
];
const shapes = extraShapes.map(({ type, displayName, defaultLabel, width, height, minWidth, minHeight }) => {
  const primitive = type.slice("general.".length);
  return { ...rectangle, type, displayName, defaultLabel, primitiveKey: primitive, textRegionKey: primitive,
    defaultSize: { width, height }, minSize: { width: minWidth, height: minHeight } };
});
// CR-09 and CR-11 amend the working registry and preserve the original DGS-06 reference.
const boundaryIndex = definitions.components.findIndex(({ entity }) => entity === "group");
const registry = registrySchema.parse({ ...definitions,
  components: [...definitions.components.slice(0, boundaryIndex), ...shapes,
    ...definitions.components.slice(boundaryIndex).map((component) => component.entity === "group" ? { ...component, allowedHandles: handles } : component)],
});
const expected = new Set<string>([...nodeTypes, boundaryType]);
for (const component of registry.components) {
  const { minSize: min, defaultSize: size, aspectRatio, allowedHandles } = component;
  const expectedHandles = component.type === "general.text" || component.type === "general.note" ? 0 : handles.length;
  if (!expected.delete(component.type) || size.width < min.width || size.height < min.height ||
    (aspectRatio !== null && Math.abs(size.width / size.height - aspectRatio) > 1e-6) ||
    allowedHandles.length !== expectedHandles || new Set(allowedHandles).size !== expectedHandles ||
    component.supportsStatus !== component.type.startsWith("arch.")) {
    throw Error(`Invalid trusted DGS-06 definition for ${component.type}`);
  }
}
if (expected.size) throw Error("Incomplete trusted DGS-06 registry");

export const componentRegistry = freeze(registry);
const components = new Map(componentRegistry.components.map((component) => [component.type, component]));
export function componentFor(type: Component["type"]): Immutable<Component> {
  return components.get(type)!;
}
