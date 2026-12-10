export function downloadName(title: string, path: string): string {
  const extension = path.split("/").at(-1)?.match(/\.[a-zA-Z0-9]{1,10}$/)?.[0] ?? "";
  const name = title.replace(/[\\/\r\n"<>:|?*]/g, "_").trim() || "fiche";
  return name.toLowerCase().endsWith(extension.toLowerCase()) ? name : `${name}${extension}`;
}
