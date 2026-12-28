// scripts/sbom-license-gate.mjs — Node 20+, built-ins only.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { inspect, loadConfig, report, json } from "./lockfile-gate.mjs";

const COMMERCIAL = new Set(["tairrque12/riqmind", "tairrque12/built-by-riq"]);
const REPORT_ONLY = new Set(["tairrque12/higher-ceiling", "tairrque12/tejah-links"]);

export function licenseMode(repo, policy) {
  const r = String(repo || "").toLowerCase();
  if (COMMERCIAL.has(r)) return "enforce";
  if (policy.licenseMode !== undefined && !["enforce", "report"].includes(policy.licenseMode))
    throw new Error("Invalid licenseMode.");
  if (policy.licenseMode === "enforce") return "enforce";
  if (policy.licenseMode === "report") {
    if (!REPORT_ONLY.has(r) && policy.classification !== "personal" && policy.classification !== "nonprofit")
      throw new Error("Report-only licensing requires a reviewed personal or nonprofit classification.");
    return "report";
  }
  return "enforce";
}

function blocked(id, patterns) {
  return patterns.some(p => {
    const x = id.toUpperCase(), y = p.toUpperCase();
    return x === y || x.startsWith(y + "-") || x.startsWith(y + "+");
  });
}

export function allowedExpression(expression, policy) {
  if (typeof expression !== "string" || !expression.trim()) return false;
  const tokens = expression.match(/\(|\)|[^\s()]+/g) || [];
  let i = 0;
  const allowed = new Set(policy.allowed);
  function atom() {
    const t = tokens[i++];
    if (!t) throw new Error("Missing license");
    if (t === "(") {
      const v = or();
      if (tokens[i++] !== ")") throw new Error("Missing parenthesis");
      return v;
    }
    if ([")", "AND", "OR", "WITH"].includes(t)) throw new Error("Unexpected license token");
    let id = t;
    if (tokens[i] === "WITH") {
      i++;
      const ex = tokens[i++];
      if (!ex || ["(", ")", "AND", "OR", "WITH"].includes(ex)) throw new Error("Missing exception");
      id += " WITH " + ex;
    }
    return allowed.has(id) && !blocked(t, policy.blockedPatterns);
  }
  function and() {
    let v = atom();
    while (tokens[i] === "AND") { i++; const right = atom(); v = v && right; }
    return v;
  }
  function or() {
    let v = and();
    while (tokens[i] === "OR") { i++; const right = and(); v = v || right; }
    return v;
  }
  try {
    const v = or();
    return i === tokens.length && v;
  } catch { return false; }
}

function lockLicense(v) {
  if (typeof v === "string" && v.trim()) return v.trim();
  if (v && typeof v === "object" && !Array.isArray(v) && typeof v.type === "string") return v.type;
  if (Array.isArray(v) && v.length) {
    const parts = v.map(lockLicense);
    if (parts.every(Boolean)) return parts.map(p => "(" + p + ")").join(" OR ");
  }
  return null;
}
function sbomLicense(c) {
  if (!Array.isArray(c.licenses) || !c.licenses.length) return null;
  const parts = c.licenses.map(l => l.expression || l.license?.id || l.license?.name || null);
  if (parts.some(p => !p)) return null;
  return parts.length === 1 ? parts[0] : parts.map(p => "(" + p + ")").join(" AND ");
}
function flatten(components = []) {
  if (!Array.isArray(components)) throw new Error("Invalid SBOM components.");
  return components.flatMap(c => [c, ...flatten(c.components || [])]);
}
function purl(name, version) {
  const n = name.startsWith("@") && name.includes("/")
    ? "%40" + name.slice(1).split("/").map(encodeURIComponent).join("/")
    : encodeURIComponent(name);
  return "pkg:npm/" + n + "@" + encodeURIComponent(version);
}
function component(p) {
  const id = purl(p.name, p.version);
  const c = { type: "library", "bom-ref": id, name: p.name, version: p.version, purl: id };
  const l = lockLicense(p.license);
  if (l) c.licenses = [{ expression: l }];
  if (p.dev) c.properties = [{ name: "cdx:npm:package:development", value: "true" }];
  return c;
}

export function generate(p) {
  const data = inspect(p.path, p.manager);
  if (data.errors.length) throw new Error(p.path + ": lockfile is invalid; SBOM was not generated.");
  let bom = null;
  let note = "";
  if (p.manager === "npm") {
    const v = spawnSync("npm", ["--version"], { encoding: "utf8", timeout: 5000 });
    const [major, minor] = String(v.stdout || "").trim().split(".").map(Number);
    if (v.status === 0 && (major > 10 || (major === 10 && minor >= 2))) {
      const r = spawnSync("npm", ["sbom", "--sbom-format", "cyclonedx", "--package-lock-only", "--offline"], {
        cwd: p.path, encoding: "utf8", timeout: 10000, maxBuffer: 30 * 1024 * 1024
      });
      if (r.status === 0) {
        bom = JSON.parse(r.stdout);
        if (bom.bomFormat !== "CycloneDX" || !Array.isArray(bom.components ?? []))
          throw new Error("npm returned an invalid CycloneDX SBOM.");
        bom.components ??= [];
      } else {
        note = "npm sbom failed; generated CycloneDX directly from the validated lockfile. " +
          String(r.stderr || r.error?.message || "").split("\n").filter(l => /npm error/.test(l) && !/complete log/.test(l)).slice(0, 4).join(" ");
      }
    } else note = "npm 10.2+ unavailable; generated CycloneDX directly from the validated lockfile.";
  } else note = "Generated CycloneDX directly from the validated " + p.manager + " lockfile.";

  if (!bom) {
    bom = {
      bomFormat: "CycloneDX", specVersion: "1.5", serialNumber: "urn:uuid:" + randomUUID(), version: 1,
      metadata: {
        timestamp: new Date().toISOString(),
        component: { type: "application", name: data.pkg.name || path.basename(path.resolve(p.path)),
          ...(data.pkg.version ? { version: data.pkg.version } : {}) }
      },
      components: []
    };
  }

  const byId = new Map();
  for (const c of flatten(bom.components)) {
    const id = c.name + "@" + c.version;
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(c);
  }
  const inventory = [];
  let added = 0;
  for (const l of data.packages) {
    const id = l.name + "@" + l.version;
    const matches = byId.get(id) || [];
    const ll = lockLicense(l.license);
    if (!matches.length) {
      const c = component(l);
      bom.components.push(c);
      byId.set(id, [c]);
      added++;
    }
    const cs = byId.get(id);
    for (const c of cs) {
      const sl = sbomLicense(c);
      if (!sl && ll) c.licenses = [{ expression: ll }];
      const licenses = [...new Set([sl, ll].filter(Boolean))];
      inventory.push({ project: p.path, name: l.name, version: l.version,
        licenses: licenses.length ? licenses : ["UNKNOWN"] });
    }
  }
  const locked = new Set(data.packages.map(l => l.name + "@" + l.version));
  for (const c of flatten(bom.components)) {
    if (!locked.has(c.name + "@" + c.version))
      inventory.push({ project: p.path, name: c.name, version: c.version || "UNKNOWN",
        licenses: [sbomLicense(c) || "UNKNOWN"] });
  }
  bom.metadata ??= {};
  bom.metadata.properties ??= [];
  bom.metadata.properties.push(
    { name: "rule36:project-path", value: p.path },
    { name: "rule36:commit", value: process.env.GITHUB_SHA || "local" }
  );
  if (note) bom.metadata.properties.push({ name: "rule36:generation-note", value: note });
  return { bom, inventory, note, added };
}

function timestamp(v) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(v)) return NaN;
  return Date.parse(v);
}

export function checkLicenses(inventory, policy, waivers, now = Date.now()) {
  if (policy.version !== 1 || !Array.isArray(policy.allowed) || !Array.isArray(policy.blockedPatterns) ||
      !Array.isArray(waivers)) throw new Error("Invalid license policy or waivers.");
  for (const w of waivers) {
    if (!w || !["project", "name", "version", "license", "reason", "approved_by", "expires_at"].every(k => typeof w[k] === "string" && w[k].trim()) ||
        w.approved_by !== "tairrque12" || !Number.isFinite(timestamp(w.expires_at)))
      throw new Error("Invalid license waiver; each waiver must identify an exact package, version, license, project, approval, reason, and expiration.");
  }
  const findings = [];
  const seen = new Set();
  for (const p of inventory) {
    for (const license of p.licenses) {
      const id = JSON.stringify([p.project, p.name, p.version, license]);
      if (seen.has(id)) continue;
      seen.add(id);
      if (allowedExpression(license, policy)) continue;
      if (Array.isArray(policy.notice) && allowedExpression(license, { ...policy, allowed: [...policy.allowed, ...policy.notice] })) {
        findings.push({ ...p, license, notice: true });
        continue;
      }
      const waived = waivers.some(w => w.project === p.project && w.name === p.name &&
        w.version === p.version && w.license === license && timestamp(w.expires_at) > now);
      if (!waived) findings.push({ ...p, license });
    }
  }
  return findings;
}

export function main() {
  try {
    const rollout = process.env.SUPPLY_CHAIN_GATE_MODE || "enforce";
    if (!["enforce", "report"].includes(rollout)) throw new Error("Invalid SUPPLY_CHAIN_GATE_MODE.");
    const config = loadConfig();
    const policy = json("security/license-allowlist.json");
    const ledger = json("security/vulnerability-triage.json");
    if (policy.waivers !== undefined && !Array.isArray(policy.waivers)) throw new Error("Invalid policy waivers.");
    if (ledger.license_waivers !== undefined && !Array.isArray(ledger.license_waivers)) throw new Error("Invalid ledger license_waivers.");
    const mode = licenseMode(process.env.GITHUB_REPOSITORY, policy);
    const out = process.env.SBOM_DIR;
    if (!out) throw new Error("SBOM_DIR is required.");
    fs.mkdirSync(out, { recursive: true });
    const lines = [];
    let inventory = [];
    config.packages.forEach((p, i) => {
      const g = generate(p);
      const slug = p.path === "." ? "root" : p.path.replace(/[^a-zA-Z0-9._-]/g, "_");
      fs.writeFileSync(path.join(out, (i + 1) + "-" + slug + ".cdx.json"), JSON.stringify(g.bom, null, 2) + "\n");
      inventory.push(...g.inventory);
      if (g.note) lines.push(p.path + ": " + g.note);
    });
    const findings = checkLicenses(inventory, policy, [...(policy.waivers || []), ...(ledger.license_waivers || [])]);
    lines.unshift("Generated " + config.packages.length + " CycloneDX SBOM(s); " + findings.length +
      " license finding(s). License mode: " + mode + "; rollout mode: " + rollout + ".");
    for (const f of findings)
      lines.push((f.notice ? "Notice: " : "") + f.project + ": " + f.name + "@" + f.version + " — " + f.license +
        (f.notice ? ". Retain required license notices." : ". Replace the dependency or record an unexpired waiver approved by Tairrque."));
    report("sbom-license-gate", lines);
    if (findings.some(f => !f.notice) && mode === "enforce" && rollout === "enforce") process.exitCode = 1;
  } catch (e) {
    report("sbom-license-gate", ["Gate error: " + e.message]);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();