/** CSV cell sanitization: strips spreadsheet formula triggers on import. */
export function sanitizeCell(value: string): string {
  return value.trim().replace(/^[=+\-@]+/, "");
}

/**
 * Makes one value safe to put in an exported CSV cell. Spreadsheet apps run
 * cells that start with = + - @ tab or CR as formulas, so those get a
 * leading quote. The result is always wrapped in double quotes.
 */
export function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export type GuestRow = { name: string; group?: string; notes?: string; phone?: string; email?: string; remindOptIn?: boolean };

/** Keeps digits only; a usable WhatsApp number has 7 to 15 of them. */
export function normalizePhone(value: string | null | undefined): string | undefined {
  const digits = (value ?? "").replace(/\D/g, "").replace(/^00/, "");
  return digits.length >= 7 && digits.length <= 15 ? digits : undefined;
}

export const CSV_MAX_ROWS = 500;

/**
 * Parses a guest CSV: header optional; columns name[,group][,notes][,phone].
 * Handles UTF-8 (Arabic names), quoted fields and commas inside quotes.
 */
export function parseGuestCsv(text: string): {
  rows: GuestRow[];
  errors: string[];
} {
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/);
  const rows: GuestRow[] = [];
  const errors: string[] = [];
  let start = 0;
  const firstCells = splitCsvLine(lines[0] ?? "");
  const headerLike =
    firstCells.length > 0 &&
    ["name", "الاسم"].includes(firstCells[0].trim().toLowerCase());
  if (headerLike) start = 1;
  for (let i = start; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    if (rows.length >= CSV_MAX_ROWS) {
      errors.push(`Stopped at ${CSV_MAX_ROWS} rows (line ${i + 1}).`);
      break;
    }
    const cells = splitCsvLine(line).map(sanitizeCell);
    if (!cells[0]) {
      errors.push(`Line ${i + 1}: missing name.`);
      continue;
    }
    rows.push({ name: cells[0], group: cells[1] || undefined, notes: cells[2] || undefined, phone: normalizePhone(cells[3]) });
  }
  return { rows, errors };
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      cells.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

/** Also accepts one name per line (paste list). */
export function parseGuestList(text: string): GuestRow[] {
  return text
    .split(/\r\n|\r|\n/)
    .map(sanitizeCell)
    .filter(Boolean)
    .map((name) => ({ name }));
}
