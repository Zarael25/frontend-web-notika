import type { CellValue, Worksheet } from "exceljs";
import { cleanFields, type Fields } from "./account-api.ts";
import type { Course } from "../courses/catalog";

type Destination = Pick<Course, "grade" | "group">;
export type Entry = Fields & { row: number; active: boolean };
export type StudentSheet = {
  invalid: { row: number; identityNumber: string; message: string }[];
  name: string; title: string; rows: Entry[]; problems: string[]; numericIdentities: number;
};
const headers = ["Nº", "Nombre", "Carnet", "Correo", "Celular", "Apellido Unico", "Estado de cuenta"];
const suffix = ["", "ro", "do", "ro", "to", "to", "to"];
const normalize = (text: string) => text.trim().normalize("NFD").replace(/\p{M}/gu, "")
  .toLowerCase().replace(/\s+/g, " ");

export function matchesCourse(title: string, course: Destination) {
  const match = /^curso\s*:\s*([1-6])\s*(?:\.?(?:º|°|ro|er|do|to|o))?\s+([^\s]+)(?:\s+.*)?$/u.exec(normalize(title));
  return !!match && Number(match[1]) === course.grade && match[2] === normalize(course.group);
}

export async function template(course: Destination): Promise<ArrayBuffer> {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Estudiantes", { views: [{ state: "frozen", ySplit: 2 }] });
  sheet.mergeCells("A1:G1");
  sheet.getCell("A1").value = "Curso: " + course.grade + suffix[course.grade] + " " + course.group;
  sheet.getRow(2).values = headers;
  for (const n of [1, 2]) {
    const row = sheet.getRow(n);
    row.height = n === 1 ? 32 : 26;
    row.eachCell(cell => {
      cell.font = { name: "Calibri", size: n === 1 ? 15 : 11, bold: true, color: { argb: n === 1 ? "FFFFFFFF" : "FF10182A" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: n === 1 ? "FF10182A" : "FFC6FF00" } };
      cell.alignment = { vertical: "middle", indent: 1 };
    });
  }
  [9, 44, 21, 37, 21, 21, 23].forEach((width, i) => { sheet.getColumn(i + 1).width = width; });
  for (const key of ["C", "E"]) sheet.getColumn(key).numFmt = "@";
  for (const key of ["F", "G"]) {
    const column = sheet.getColumn(key);
    const prompt = key === "F" ? "True si tiene un solo apellido. Vacío equivale a False." :
      "False desactiva la cuenta. Vacío equivale a True.";
    for (let i = 3; i <= 1000; i++) {
      sheet.getCell(i, column.number).dataValidation = {
        type: "list", allowBlank: true, formulae: ['"True,False"'],
        showInputMessage: true, promptTitle: headers[column.number - 1], prompt,
        showErrorMessage: true, error: "Usa True, False o deja la celda vacía.",
      };
    }
  }
  return new Uint8Array(await book.xlsx.writeBuffer()).buffer;
}

function value(cell: CellValue, field: string, numeric = false): string {
  if (cell == null) return "";
  if (typeof cell === "string") return cell.trim();
  if (numeric && typeof cell === "number" && Number.isSafeInteger(cell) && cell >= 0 && cell < 1e15)
    return String(cell);
  if (typeof cell === "object" && "richText" in cell) return cell.richText.map(t => t.text).join("").trim();
  if (typeof cell === "object" && "hyperlink" in cell && field === "Correo") return cell.text.trim();
  throw new Error(field + " debe contener un valor directo válido, sin fórmulas.");
}

function flag(cell: CellValue, field: string, fallback: boolean) {
  if (typeof cell === "boolean") return cell;
  const mark = value(cell, field).toLowerCase();
  if (!mark) return fallback;
  if (mark === "true" || mark === "false") return mark === "true";
  throw new Error(field + " admite True, False o una celda vacía.");
}

function parseSheet(sheet: Worksheet): StudentSheet {
  const result: StudentSheet = { invalid: [], name: sheet.name, title: "", rows: [], problems: [], numericIdentities: 0 };
  try {
    result.title = value(sheet.getCell("A1").value, "Curso");
    if (!/^curso\s*:\s*\S/i.test(result.title)) result.problems.push("Fila 1 · Falta el título del curso en A1.");
    const second = sheet.getRow(2);
    headers.forEach((expected, i) => {
      const name = normalize(value(second.getCell(i + 1).value, expected));
      if (i === 0 ? !["nº", "n°", "no", "n.º", ""].includes(name) : name !== normalize(expected))
        result.problems.push("Fila 2 · Se esperaba «" + expected + "» en " + String.fromCharCode(65 + i) + "2.");
    });
    second.eachCell((_, column) => {
      if (column > 7) result.problems.push("Fila 2 · Usa solo las columnas A a G.");
    });
  } catch (e) { result.problems.push(e instanceof Error ? e.message : "Revisa los encabezados."); }
  if (result.problems.length) return result;
  sheet.eachRow((row, index) => {
    if (index < 3) return;
    const cells = headers.map((_, i) => row.getCell(i + 1).value);
    if (cells.every(v => v == null || (typeof v === "string" && !v.trim()))) return;
    const [, name, identity, email, phone, single, active] = cells;
    let identityNumber = "";
    try {
      identityNumber = value(identity, "Carnet", true);
      const displayName = value(name, "Nombre");
      if (!displayName) throw new Error("Falta el nombre.");
      if (!identityNumber) throw new Error("Falta el carnet.");
      const fields = cleanFields({
        displayName, identityNumber, email: value(email, "Correo"), mobilePhone: value(phone, "Celular", true),
        hasSingleSurname: flag(single, "Apellido único", false),
      });
      result.rows.push({ ...fields, row: index, active: flag(active, "Estado de cuenta", true) });
      if (typeof identity === "number") result.numericIdentities++;
    } catch (e) {
      const message = e instanceof Error ? e.message : "Datos inválidos.";
      result.invalid.push({ row: index, identityNumber, message });
      result.problems.push("Fila " + index + " · " + message);
    }
  });
  if (!result.rows.length && !result.problems.length) result.problems.push("La hoja no contiene estudiantes.");
  return result;
}

export async function readStudentFile(file: Pick<File, "name" | "size" | "arrayBuffer">) {
  if (!/\.xlsx$/i.test(file.name)) throw new Error("Selecciona un archivo .xlsx.");
  if (file.size > 5 * 1024 * 1024) throw new Error("El archivo supera los 5 MB.");
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  try {
    await book.xlsx.load(await file.arrayBuffer(), { ignoreNodes: ["dataValidations", "conditionalFormatting", "drawing"] });
  } catch {
    throw new Error("No se pudo leer el libro. Comprueba que sea un .xlsx válido sin contraseña.");
  }
  const visible = book.worksheets.filter(sheet => sheet.state === "visible");
  if (!visible.length) throw new Error("No hay hojas visibles en el archivo.");
  return visible.map(parseSheet);
}
