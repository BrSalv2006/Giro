// Garante que nenhuma cor hexadecimal fica hardcoded nos ficheiros JSX (devem usar tokens de index.css)
import { test } from "vitest";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

function collectJsxFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) results.push(...collectJsxFiles(full));
    else if (entry.endsWith(".jsx")) results.push(full);
  }
  return results;
}

test("Design Tokens — 0 cores hexadecimais hardcoded em src/client/**/*.jsx", () => {
  const clientDir = resolve(process.cwd(), "src/client");
  const violations = [];
  for (const file of collectJsxFiles(clientDir)) {
    const matches = readFileSync(file, "utf8").match(/#[0-9a-fA-F]{3,8}/g);
    if (matches?.length) {
      violations.push(`${file}: ${matches.join(", ")}`);
    }
  }
  assert.deepEqual(violations, []);
});
