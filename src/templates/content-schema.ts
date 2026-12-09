import { z, type ZodTypeAny } from "zod";

import type { EventContent, TemplateField, TemplateManifest } from "./types";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const colorRegex = /^#[0-9a-fA-F]{6}$/;

function fieldSchema(field: TemplateField): ZodTypeAny {
  let schema: ZodTypeAny = z.string();
  switch (field.type) {
    case "date":
      schema = z.string().regex(dateRegex, "expected YYYY-MM-DD");
      break;
    case "time":
      schema = z.string().regex(timeRegex, "expected HH:MM");
      break;
    case "color":
      schema = z.string().regex(colorRegex, "expected #RRGGBB");
      break;
    case "image":
      schema = z.string().url();
      break;
    case "select":
      schema = z.enum(
        (field.constraints?.values ?? [""]) as [string, ...string[]],
      );
      break;
    default:
      break;
  }
  // Select fields are enums: no string length bounds apply.
  if (field.type === "select") {
    return field.required ? schema : schema.or(z.literal("")).optional();
  }
  const maxLength =
    field.constraints?.maxLength ?? (field.type === "longtext" ? 2000 : 300);
  schema = (schema as z.ZodString).max(maxLength);
  return field.required
    ? (schema as z.ZodString).min(1, "required")
    : schema.or(z.literal("")).optional();
}

/**
 * Generates the Zod schema for a template's content from its manifest
 * (plan section 5). Runs on every save and on public render.
 */
export function contentSchemaFor(manifest: TemplateManifest) {
  const shape: Record<string, ZodTypeAny> = {};
  for (const field of manifest.fields) {
    shape[field.id] = fieldSchema(field);
  }
  // Unknown keys are stripped, never kept.
  return z.object(shape).strip();
}

export function validateContent(
  manifest: TemplateManifest,
  content: unknown,
): EventContent {
  return contentSchemaFor(manifest).parse(content) as EventContent;
}
