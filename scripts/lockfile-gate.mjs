// scripts/lockfile-gate.mjs — Node 20+, built-ins only.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";

export const LOCKS = {
  npm: "package-lock.json",
  yarn: "yarn.lock",
  pnpm: "pnpm-lock.yaml"
};
const ALL_LOCKS = new Set(["package-lock.json", "npm-shrinkwrap.json", "yarn.lock", "pnpm-lock.yaml", "bun.lock", "bun.lockb"]);
const SECTIONS = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];

export function report(title, lines) {
  const clean = s => String(s).replace(/[\r\n]+/g, " ").slice(0, 1000);
  const out = "### " + title + "\n\n" + lines.map(l => "- " + clean(l)).join("\n") + "\n";
  const stop = "stop-" + randomUUID();
  console.log("::stop-commands::" + stop + "\n" + out + "::" + stop + "::");
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, out);
}
export const json = file => JSON.parse(fs.readFileSync(file, "utf8"));
const join = (dir, file) => dir === "." ? file : path.posix.join(dir, file);
const unquote = s => {
  s = s.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    if (s[0] === '"') { try { return JSON.parse(s); } catch { return s.slice(1, -1); } }
    return s.slice(1, -1).replace(/''/g, "'");
  }
  return s;
};
function same(a = {}, b = {}) {
  const norm = o => JSON.stringify(Object.entries(o || {}).sort(([x], [y]) => x.localeCompare(y)));
  return norm(a) === norm(b);
}
function direct(pkg) {
  const out = [];
  for (const section of SECTIONS) {
    for (const [name, spec] of Object.entries(pkg[section] || {})) {
      if (section === "peerDependencies" && pkg.peerDependenciesMeta?.[name]?.optional &&
          !pkg.dependencies?.[name] && !pkg.devDependencies?.[name] && !pkg.optionalDependencies?.[name]) continue;
      out.push({ section, name, spec });
    }
  }
  return out;
}

export function npmPackages(lock) {
  if (![2, 3].includes(lock.lockfileVersion) || !lock.packages || !lock.packages[""])
    throw new Error("Expected npm lockfileVersion 2 or 3 with a packages map; regenerate the lockfile.");
  const result = [];
  for (const [key, e] of Object.entries(lock.packages)) {
    if (!key || e.link) continue;
    if (!key.includes("node_modules/")) continue;
    const name = e.name || key.slice(key.lastIndexOf("node_modules/") + "node_modules/".length);
    if (!e.version) throw new Error("Lockfile entry has no version: " + key);
    result.push({ key, name, version: String(e.version), license: e.license, dev: !!e.dev, resolved: e.resolved });
  }
  return result;
}

function splitDescriptor(d) {
  const i = d.indexOf("@", d.startsWith("@") ? 1 : 0);
  return i < 0 ? [d, ""] : [d.slice(0, i), d.slice(i + 1)];
}

export function parseYarn(content) {
  if (!/^# yarn lockfile v1\s*$/m.test(content) && !/^__metadata:\s*$/m.test(content))
    throw new Error("Unrecognized yarn.lock format.");
  const entries = [];
  let current = null;
  for (const line of content.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      if (!line.endsWith(":")) throw new Error("Malformed yarn.lock entry.");
      const header = line.slice(0, -1);
      current = { descriptors: header.split(/,\s*/).map(unquote), version: null, language: null };
      entries.push(current);
    } else if (current && /^  version:?\s+/.test(line)) {
      current.version = unquote(line.replace(/^  version:?\s+/, ""));
    } else if (current && /^  languageName:/.test(line)) {
      current.language = unquote(line.slice(line.indexOf(":") + 1));
    }
  }
  const map = new Map();
  const packages = [];
  for (const e of entries) {
    if (e.descriptors[0] === "__metadata") continue;
    if (!e.version) throw new Error("yarn.lock entry has no version: " + e.descriptors.join(", "));
    for (const d of e.descriptors) map.set(d, e);
    const [name, spec] = splitDescriptor(e.descriptors[0]);
    if (spec.startsWith("workspace:")) continue;
    if (/^(file:|link:|portal:)/.test(spec)) throw new Error("Local Yarn dependency needs explicit review: " + e.descriptors[0]);
    let actual = name;
    const alias = spec.match(/^(?:npm:)?(@?[^@]+)@/);
    if (spec.startsWith("npm:") && alias) actual = alias[1];
    else if (!spec.startsWith("npm:") && alias && !/^(https?|git|github):/.test(spec)) actual = alias[1];
    packages.push({ key: e.descriptors[0], name: actual, version: e.version });
  }
  return { map, packages };
}

export function parsePnpm(content) {
  const lines = content.split(/\r?\n/);
  const version = lines.find(l => /^lockfileVersion:/.test(l));
  if (!version || !/^lockfileVersion:\s*['"]?9(?:\.0)?['"]?\s*$/.test(version))
    throw new Error("Expected pnpm lockfileVersion 9; review support before using another pnpm format.");
  const importers = {};
  const packages = [];
  let top = "", importer = "", section = "", dep = "";
  for (const line of lines) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    if (line.includes("\t")) throw new Error("Unexpected tab in pnpm-lock.yaml.");
    const indent = line.length - line.trimStart().length;
    const t = line.trim();
    if (indent === 0) { top = t.replace(/:\s*(\{\})?$/, ""); continue; }
    if (top === "importers") {
      const c = splitYaml(t);
      if (indent === 2) { importer = c[0]; importers[importer] = {}; }
      else if (indent === 4) { section = c[0]; importers[importer][section] = {}; }
      else if (indent === 6) { dep = c[0]; importers[importer][section][dep] = {}; }
      else if (indent === 8) { importers[importer][section][dep][c[0]] = c[1]; }
    } else if (top === "packages" && indent === 2) {
      const [key] = splitYaml(t);
      const clean = key.replace(/\(.*$/, "");
      const [name, ver] = splitDescriptor(clean);
      if (!name || !ver) throw new Error("Unsupported pnpm package key: " + key);
      packages.push({ key, name, version: ver });
    }
  }
  if (!importers["."]) throw new Error("pnpm-lock.yaml has no root importer.");
  return { importers, packages };
}
function splitYaml(t) {
  if (t[0] === '"' || t[0] === "'") {
    let end = 1;
    for (; end < t.length; end++) {
      if (t[end] === t[0]) {
        if (t[0] === "'" && t[end + 1] === "'") { end++; continue; }
        if (t[0] === '"' && t[end - 1] === "\\") continue;
        break;
      }
    }
    if (t[end + 1] !== ":") throw new Error("Malformed YAML line: " + t);
    return [unquote(t.slice(0, end + 1)), unquote(t.slice(end + 2))];
  }
  const i = t.indexOf(":");
  if (i < 0) throw new Error("Malformed YAML line: " + t);
  return [t.slice(0, i), unquote(t.slice(i + 1))];
}

function resolveNpm(packages, from, name) {
  let dir = from;
  while (true) {
    const key = (dir ? dir + "/" : "") + "node_modules/" + name;
    if (packages[key]) return packages[key];
    if (!dir) return null;
    const i = dir.lastIndexOf("/");
    dir = i < 0 ? "" : dir.slice(0, i);
  }
}

export function inspect(dir, manager) {
  const pkgFile = join(dir, "package.json");
  const lockFile = join(dir, LOCKS[manager]);
  const pkg = json(pkgFile);
  const content = fs.readFileSync(lockFile, "utf8");
  if (!content.trim()) throw new Error(lockFile + " is empty.");
  const errors = [];
  let packages = [];

  if (manager === "npm") {
    const lock = JSON.parse(content);
    packages = npmPackages(lock);
    const root = lock.packages[""];
    for (const section of SECTIONS) {
      if (!same(pkg[section], root[section])) errors.push(section + " differs between " + pkgFile + " and " + lockFile + ".");
    }
    if (!same({ w: JSON.stringify(pkg.workspaces || []) }, { w: JSON.stringify(root.workspaces || []) }))
      errors.push("workspaces differ between " + pkgFile + " and " + lockFile + ".");
    for (const d of direct(pkg)) {
      if (!resolveNpm(lock.packages, "", d.name)) errors.push("Missing locked dependency: " + d.name + "@" + d.spec);
    }
    for (const [key, e] of Object.entries(lock.packages)) {
      if (!key || key.includes("node_modules/") || e.link) continue;
      const workspaceFile = join(dir, key + "/package.json");
      if (!fs.existsSync(workspaceFile)) { errors.push("Missing workspace manifest: " + workspaceFile); continue; }
      const wp = json(workspaceFile);
      for (const section of SECTIONS)
        if (!same(wp[section], e[section])) errors.push(section + " differs in workspace " + workspaceFile + ".");
    }
  } else if (manager === "yarn") {
    if (pkg.workspaces) throw new Error("Yarn workspaces require an approved extension to this gate.");
    const parsed = parseYarn(content);
    packages = parsed.packages;
    for (const d of direct(pkg)) {
      const candidates = [d.name + "@" + d.spec, d.name + "@npm:" + d.spec];
      if (!candidates.some(c => parsed.map.has(c))) errors.push("Missing or drifted Yarn dependency: " + d.name + "@" + d.spec);
    }
  } else if (manager === "pnpm") {
    if (pkg.workspaces || fs.existsSync(join(dir, "pnpm-workspace.yaml")))
      throw new Error("pnpm workspaces require an approved extension to this gate.");
    const parsed = parsePnpm(content);
    packages = parsed.packages;
    const root = parsed.importers["."];
    for (const section of SECTIONS) {
      const locked = Object.fromEntries(Object.entries(root[section] || {}).map(([n, v]) => [n, v.specifier]));
      const declared = { ...(pkg[section] || {}) };
      if (section === "peerDependencies") {
        for (const n of Object.keys(declared)) if (!locked[n] && pkg.peerDependenciesMeta?.[n]?.optional) delete declared[n];
      }
      if (!same(declared, locked)) errors.push(section + " differs between " + pkgFile + " and " + lockFile + ".");
    }
  } else throw new Error("Unsupported package manager: " + manager);

  return { pkg, packages, errors, pkgFile, lockFile };
}

export function loadConfig() {
  const c = json("security/supply-chain.json");
  if (c.version !== 1 || !Array.isArray(c.packages) || !c.packages.length)
    throw new Error("Invalid security/supply-chain.json");
  const seen = new Set();
  for (const p of c.packages) {
    if (!p || typeof p.path !== "string" || !LOCKS[p.manager] ||
        path.posix.isAbsolute(p.path) || p.path.split("/").includes("..") ||
        path.posix.normalize(p.path) !== p.path || seen.has(p.path))
      throw new Error("Invalid or duplicate package configuration.");
    seen.add(p.path);
  }
  return c;
}

function git(args) {
  const r = spawnSync("git", args, { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
  if (r.status !== 0) throw new Error("git " + args[0] + " failed: " + (r.stderr || r.error || ""));
  return r.stdout;
}

export function checkAll() {
  const config = loadConfig();
  const tracked = new Map();
  for (const row of git(["ls-tree", "-r", "-z", "HEAD"]).split("\0").filter(Boolean)) {
    const tab = row.indexOf("\t");
    const [mode] = row.slice(0, tab).split(" ");
    tracked.set(row.slice(tab + 1), mode);
  }
  const errors = [];
  const covered = new Set();

  for (const p of config.packages) {
    const dir = p.path;
    const manifest = join(dir, "package.json");
    const lock = join(dir, LOCKS[p.manager]);
    covered.add(manifest);
    try {
      const present = [...ALL_LOCKS].map(n => join(dir, n)).filter(f => tracked.has(f) || fs.existsSync(f));
      if (present.length > 1) errors.push("Multiple lockfiles in " + dir + ": " + present.join(", ") + ". Keep only " + lock + ".");
      for (const f of [manifest, lock]) {
        if (!tracked.has(f)) throw new Error(f + " is not committed in HEAD.");
        if (!["100644", "100755"].includes(tracked.get(f)) || !fs.lstatSync(f).isFile())
          throw new Error(f + " must be a regular committed file.");
      }
      const changed = git(["diff", "--name-only", "HEAD", "--", manifest, lock]).trim();
      if (changed) throw new Error("Working files differ from HEAD: " + changed);
      const result = inspect(dir, p.manager);
      errors.push(...result.errors);
      const declared = result.pkg.packageManager;
      if (declared && declared.split("@")[0] !== p.manager)
        errors.push(manifest + " declares " + declared + ", expected " + p.manager + ".");
      if (p.manager === "npm") {
        const l = json(lock);
        for (const key of Object.keys(l.packages || {})) {
          if (key && !key.includes("node_modules/") && !l.packages[key].link) {
            const f = join(dir, key + "/package.json");
            covered.add(f);
            if (!tracked.has(f)) errors.push(f + " is not committed in HEAD.");
          }
        }
        if (!result.errors.length) {
          // Omit --offline: GitHub-hosted runners have no npm cache on a lockfile-only job.
          const r = spawnSync("npm", ["ci", "--dry-run", "--ignore-scripts", "--no-audit", "--no-fund"], {
            cwd: dir, encoding: "utf8", timeout: 12000, maxBuffer: 10 * 1024 * 1024,
            env: { ...process.env, npm_config_update_notifier: "false" }
          });
          if (r.status !== 0) {
            const detail = ((r.stderr || "") + "\n" + (r.stdout || "")).split("\n")
              .filter(l => /npm (error|ERR!)/i.test(l) && !/complete log/i.test(l)).slice(0, 8).join(" ");
            errors.push(dir + ": npm ci --dry-run failed. " + (detail || r.error?.message || "See npm output."));
          }
        }
      }
      if (git(["diff", "--name-only", "HEAD", "--", manifest, lock]).trim())
        errors.push(dir + ": validation changed the manifest or lockfile.");
    } catch (e) { errors.push(dir + ": " + e.message); }
  }

  for (const f of tracked.keys()) {
    if (f.split("/").includes("node_modules")) continue;
    const base = path.posix.basename(f), dir = path.posix.dirname(f);
    if (base === "package.json" && !covered.has(f))
      errors.push(f + " is not covered by security/supply-chain.json.");
    if (ALL_LOCKS.has(base) && !config.packages.some(p => p.path === dir))
      errors.push(f + " is an unexpected lockfile; declare its package or remove the unused lockfile.");
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const mode = process.env.SUPPLY_CHAIN_GATE_MODE || "enforce";
    if (!["enforce", "report"].includes(mode)) throw new Error("Invalid SUPPLY_CHAIN_GATE_MODE.");
    const errors = checkAll();
    report("lockfile-gate", errors.length ? errors : ["All configured lockfiles are committed, unique, and synchronized."]);
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "valid=" + (errors.length ? "false" : "true") + "\n");
    if (errors.length && mode === "enforce") process.exitCode = 1;
  } catch (e) {
    report("lockfile-gate", ["Gate error: " + e.message]);
    process.exitCode = 1;
  }
}