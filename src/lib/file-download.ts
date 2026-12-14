export function downloadName(title: string, path: string): string {
  const extension = path.split("/").at(-1)?.match(/\.[a-zA-Z0-9]{1,10}$/)?.[0] ?? "";
  const name = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 ._-]/g, "_")
    .replace(/[\\/:"<>|?*]/g, "_")
    .trim() || "fiche";
  return name.toLowerCase().endsWith(extension.toLowerCase()) ? name : `${name}${extension}`;
}
