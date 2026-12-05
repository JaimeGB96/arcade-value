// Hook PostToolUse: formatea con Prettier el archivo que Claude acaba de escribir o editar.
import { readFile, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as prettier from "prettier";

const root = fileURLToPath(new URL("../..", import.meta.url));

let input = "";
for await (const chunk of process.stdin) input += chunk;

const filePath = JSON.parse(input).tool_input?.file_path;
if (!filePath) process.exit(0);

const file = resolve(root, filePath);
const fromRoot = relative(root, file);
// Archivos fuera del proyecto no se tocan.
if (fromRoot.startsWith("..") || isAbsolute(fromRoot)) process.exit(0);

// Omite lo ignorado (node_modules, .gitignore, .prettierignore) y los tipos no soportados.
const { ignored, inferredParser } = await prettier.getFileInfo(file, {
  ignorePath: [join(root, ".gitignore"), join(root, ".prettierignore")],
  resolveConfig: true,
});
if (ignored || !inferredParser) process.exit(0);

const source = await readFile(file, "utf8");
const options = await prettier.resolveConfig(file, { editorconfig: true });
const formatted = await prettier.format(source, { ...options, filepath: file });
if (formatted !== source) await writeFile(file, formatted);
