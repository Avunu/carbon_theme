#!/usr/bin/env node
/**
 * Standalone bundle compiler for development outside a bench.
 *
 * Replicates frappe's sass setup (esbuild/sass_compiler.js: loadPaths = every
 * app's node_modules + every app root, `~` importer) so bundles can be
 * smoke-tested against a frappe checkout without `bench build`.
 *
 *   node scripts/dev-compile.ts [bundle ...]        # default: all bundles
 *   FRAPPE_PATH=/path/to/frappe node scripts/dev-compile.ts desk
 *
 * Output goes to .dev-dist/ (gitignored).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

// ---------------------------------------------------------------------------
// sass, as this script uses it. The package ships its own declarations, but
// they are unreachable from here: `createRequire` loads it as CommonJS and
// `NodeRequire` answers `any`, so without naming the surface nothing below
// would be checked at all.
// ---------------------------------------------------------------------------

/** The options that are the same for every bundle. */
interface SassOptions {
	loadPaths: string[];
	importers: { findFileUrl: (url: string) => URL | null }[];
	quietDeps: boolean;
	silenceDeprecations: string[];
}

interface SassModule {
	compile(file: string, options: SassOptions): { css: string };
}

const require = createRequire(import.meta.url);
// The annotation is where `NodeRequire`'s `any` stops.
const sass: SassModule = require("sass");

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const frappeRoot = process.env.FRAPPE_PATH || path.resolve(appRoot, "..", "frappe");
const scssDir = path.join(appRoot, "carbon_theme", "public", "scss");
const outDir = path.join(appRoot, ".dev-dist");

if (!fs.existsSync(path.join(frappeRoot, "frappe", "public", "scss"))) {
	console.error(`frappe checkout not found at ${frappeRoot} (set FRAPPE_PATH)`);
	process.exit(1);
}

const requested = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const bundles = fs
	.readdirSync(scssDir)
	.filter((f) => f.endsWith(".bundle.scss"))
	.filter((f) => !requested.length || requested.includes(f.replace(".bundle.scss", "")));

fs.mkdirSync(outDir, { recursive: true });

// mirror of frappe/esbuild/sass_compiler.js
const nodeModules = [path.join(frappeRoot, "node_modules"), path.join(appRoot, "node_modules")];

/** Whether sass would find a stylesheet at this extension-less path. */
function sassTargetExists(base: string): boolean {
	const stat = fs.statSync(base, { throwIfNoEntry: false });
	if (stat?.isFile()) return true;
	const dir = path.dirname(base);
	const name = path.basename(base);
	const files = ["", "_"].flatMap((prefix) =>
		[".scss", ".sass", ".css"].map((ext) => path.join(dir, prefix + name + ext)),
	);
	if (stat?.isDirectory()) {
		files.push(...["_index.scss", "_index.sass", "index.scss", "index.sass"].map((f) => path.join(base, f)));
	}
	return files.some((f) => fs.existsSync(f));
}

const sassOptions: SassOptions = {
	loadPaths: [...nodeModules, frappeRoot, appRoot],
	importers: [
		{
			findFileUrl(url) {
				if (!url.startsWith("~")) return null;
				const found = nodeModules.map((dir) => path.join(dir, url.slice(1))).find(sassTargetExists);
				return found ? pathToFileURL(found) : null;
			},
		},
	],
	quietDeps: true,
	silenceDeprecations: ["import", "global-builtin", "color-functions", "if-function"],
};

/** Anything with readable properties — what `catch` binds before narrowing. */
function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

/**
 * The text the failure line reports: a sass exception's `message` is the error
 * with the offending source lines under it. `catch` binds `unknown`, so the
 * read is proven here rather than assumed.
 */
function sassErrorText(error: unknown): string {
	return String(isRecord(error) ? error["message"] : error);
}

let failed = false;
for (const bundle of bundles) {
	const file = path.join(scssDir, bundle);
	const outFile = path.join(outDir, bundle.replace(".scss", ".css"));
	const started = Date.now();
	try {
		const result = sass.compile(file, sassOptions);
		fs.writeFileSync(outFile, result.css);
		const kb = (Buffer.byteLength(result.css) / 1024).toFixed(0);
		console.log(`✓ ${bundle} → ${path.relative(appRoot, outFile)} (${kb} KB, ${Date.now() - started}ms)`);
	} catch (e) {
		failed = true;
		console.error(`✗ ${bundle}: ${sassErrorText(e)}`);
	}
}
process.exit(failed ? 1 : 0);
