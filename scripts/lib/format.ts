// Run the project's formatter over generated files, so what the codegen
// commits is what the check expects and the check stays a pure check.
// The pinned oxfmt is run from this app's node_modules/.bin, so no package
// manager has to be on PATH.
//
// The generated files are in [tool.frappe-nix] `generated`, so .oxfmtrc.jsonc
// ignores them, and oxfmt skips an ignored path even when it is named on the
// command line. Each file goes through stdin instead, under its bare name: the
// root config's options apply and no ignore pattern matches.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const oxfmt = path.join(appRoot, "node_modules", ".bin", "oxfmt");

export function formatFiles(...paths: string[]): void {
	for (const file of paths) {
		const formatted = execFileSync(oxfmt, [`--stdin-filepath=${path.basename(file)}`], {
			input: readFileSync(file),
			stdio: ["pipe", "pipe", "inherit"],
		});
		writeFileSync(file, formatted);
	}
}
