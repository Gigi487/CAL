/**
 * Extracts the JSON value from a model reply. Handles code fences, leading prose and
 * trailing commentary; returns null when nothing parseable is found.
 */
export function extractJson(text: string): unknown | null {
  const trimmed = text.trim();
  const candidates: string[] = [trimmed];
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fence) candidates.push(fence[1].trim());
  const firstObj = trimmed.indexOf('{');
  const lastObj = trimmed.lastIndexOf('}');
  if (firstObj >= 0 && lastObj > firstObj) candidates.push(trimmed.slice(firstObj, lastObj + 1));
  const firstArr = trimmed.indexOf('[');
  const lastArr = trimmed.lastIndexOf(']');
  if (firstArr >= 0 && lastArr > firstArr) candidates.push(trimmed.slice(firstArr, lastArr + 1));

  for (const c of candidates) {
    try {
      return JSON.parse(c);
    } catch {
      try {
        // Common slip: trailing commas.
        return JSON.parse(c.replace(/,\s*([}\]])/g, '$1'));
      } catch {
        // try next
      }
    }
  }
  return null;
}

/**
 * Normalises a JSON Schema produced by zod for providers with partial JSON Schema
 * support: drops $schema / $ref machinery and turns `anyOf: [X, null]` into a
 * nullable type array.
 */
export function sanitizeSchema(schema: unknown): Record<string, unknown> {
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== 'object') return node;
    const obj = { ...(node as Record<string, unknown>) };
    delete obj.$schema;
    delete obj.$id;
    delete obj.default;
    if (Array.isArray(obj.anyOf)) {
      const variants = obj.anyOf as Record<string, unknown>[];
      const nonNull = variants.filter((v) => v.type !== 'null');
      if (nonNull.length === 1 && variants.length === 2 && typeof nonNull[0].type === 'string') {
        const inner = walk(nonNull[0]) as Record<string, unknown>;
        delete obj.anyOf;
        return { ...obj, ...inner, type: [inner.type as string, 'null'] };
      }
    }
    for (const [k, v] of Object.entries(obj)) obj[k] = walk(v);
    return obj;
  };
  return walk(schema) as Record<string, unknown>;
}
