"use client";

import Image from "next/image";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  RotateCcw,
  Share2,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { analyzeCode } from "@/lib/iamAnalyzer";
import { calculateMonthlyCost, formatCost, formatMillions } from "@/lib/pricingEngine";
import { PRESETS, PresetId } from "@/lib/presets";
import { REGION_RATES, SUPPORTED_REGIONS, RegionId } from "@/lib/pricing";

function getFileIcon(fileName: string, presetId: PresetId) {
  if (/\.tsx?$|resource\.ts/i.test(fileName)) {
    return "/brand-icons/typescript.svg";
  }
  if (/\.json/i.test(fileName) || presetId === "wildcard-iam") {
    return "/brand-icons/json.svg";
  }
  if (/\.tf/i.test(fileName)) {
    return "/brand-icons/terraform.svg";
  }
  return "/brand-icons/typescript.svg";
}

export default function Home() {
  const [presetId, setPresetId] = useState<PresetId>("amplify-loop");
  const preset = PRESETS.find((item) => item.id === presetId) ?? PRESETS[0];
  const [code, setCode] = useState(preset.code);
  const [traffic, setTraffic] = useState(250_000);
  const [patched, setPatched] = useState(false);
  const [formulaOpen, setFormulaOpen] = useState(false);
  const [diffOpen, setDiffOpen] = useState(false);
  const [beforePatchCode, setBeforePatchCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [fileName, setFileName] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [editingCode, setEditingCode] = useState(false);
  const [region, setRegion] = useState<RegionId>("us-east-1");
  const [regionManuallyOverridden, setRegionManuallyOverridden] = useState(false);
  const [regionMenuOpen, setRegionMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [pdfExporting, setPdfExporting] = useState(false);
  const [reportMeta, setReportMeta] = useState({
    pr: "",
    ticket: "",
    reviewer: "",
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const queryRegion = new URLSearchParams(window.location.search).get("region");
    if (queryRegion && SUPPORTED_REGIONS.includes(queryRegion as RegionId)) {
      queueMicrotask(() => {
        setRegion(queryRegion as RegionId);
        setRegionManuallyOverridden(true);
      });
    }
  }, []);

  useEffect(() => {
    if (!regionMenuOpen) return;
    const closeMenu = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest(".region-select")) setRegionMenuOpen(false);
    };
    window.addEventListener("mousedown", closeMenu);
    return () => window.removeEventListener("mousedown", closeMenu);
  }, [regionMenuOpen]);

  const findings = useMemo(() => analyzeCode(code), [code]);
  const baseline = useMemo(
    () => calculateMonthlyCost(traffic, preset.writeAmplification, 0, region),
    [traffic, preset, region],
  );
  const protectedEstimate = useMemo(
    () => calculateMonthlyCost(traffic, 1, 10_000, region),
    [traffic, region],
  );
  const visibleCost = patched ? protectedEstimate : baseline;
  const atRiskMonthlyTotal = baseline.total;
  const patchedMonthlyTotal = protectedEstimate.total;
  const monthlySavings = Math.max(0, atRiskMonthlyTotal - patchedMonthlyTotal);
  const savingsPercent =
    atRiskMonthlyTotal > 0
      ? Math.round((monthlySavings / atRiskMonthlyTotal) * 100)
      : 0;
  const displaySavingsPercent =
    monthlySavings > 0 && patchedMonthlyTotal > 0
      ? Math.min(savingsPercent, 99)
      : savingsPercent;

  function selectPreset(id: PresetId) {
    const next = PRESETS.find((item) => item.id === id) ?? PRESETS[0];
    setPresetId(id);
    setCode(next.code);
    setPatched(false);
    setFileName("");
    setUploadError("");
    setEditingCode(false);
  }

  async function loadFile(file: File) {
    setUploadError("");
    if (!/\.(ts|tsx|js|jsx|json|tf)$/i.test(file.name)) {
      setUploadError("Upload a .ts, .tsx, .js, .jsx, .json, or .tf file.");
      return;
    }
    if (file.size > 100 * 1024) {
      setUploadError("File is too large. Maximum size is 100 KB.");
      return;
    }

    try {
      const text = await file.text();
      if (!text.trim()) {
        setUploadError("The selected file is empty.");
        return;
      }
      setCode(text.slice(0, 50_000));
      setFileName(file.name);
      setPatched(false);
      setEditingCode(false);
      if (!regionManuallyOverridden) {
        const detectedRegion = text.match(/\b(us-east-[12]|us-west-2|eu-west-1|eu-central-1|ap-south-1|ap-northeast-1|sa-east-1)\b/)?.[1];
        if (detectedRegion && SUPPORTED_REGIONS.includes(detectedRegion as RegionId)) {
          const nextRegion = detectedRegion as RegionId;
          setRegion(nextRegion);
          const url = new URL(window.location.href);
          url.searchParams.set("region", nextRegion);
          window.history.replaceState({}, "", url);
        }
      }
    } catch {
      setUploadError("The file could not be read. Please try again.");
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void loadFile(file);
    event.target.value = "";
  }

  async function copyText(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function shareReport() {
    setReportOpen(true);
  }

  function applyPatch() {
    setBeforePatchCode(code);
    setCode(preset.patchedCode);
    setPatched(true);
    setEditingCode(false);
    setDiffOpen(true);
  }

  function getReportSnapshot() {
    return {
      schema: "driftguard-governance-snapshot/v1",
      generatedAtUtc: new Date().toISOString(),
      region,
      currency: "USD",
      workload: preset.name,
      requestsPerDay: traffic,
      monthlyAssumptionDays: 30,
      context: reportMeta,
      costs: {
        before: {
          total: atRiskMonthlyTotal,
          lambda: baseline.lambdaCost,
          dynamodb: baseline.dynamoCost,
          appsync: baseline.appsyncCost,
        },
        patched: {
          total: patchedMonthlyTotal,
          lambda: protectedEstimate.lambdaCost,
          dynamodb: protectedEstimate.dynamoCost,
          appsync: protectedEstimate.appsyncCost,
        },
        monthlySavings,
        savingsPercent: displaySavingsPercent,
      },
      findings: findings.map((finding) => ({
        ruleId: finding.ruleId,
        line: finding.line,
        severity: finding.severity,
        title: finding.title,
        impact: finding.detail,
      })),
      remediation: {
        summary: patched
          ? "Recommended controls active in the preview."
          : "Apply owner authorization, scoped IAM actions, and write limits.",
        proofReference: "/docs/toolkit-proof.md",
      },
    };
  }

  function getMarkdownSnapshot() {
    const snapshot = getReportSnapshot();
    const findingRows = snapshot.findings
      .map((finding) => `| ${finding.ruleId} | ${finding.line} | ${finding.severity} | ${finding.title}: ${finding.impact} |`)
      .join("\n");
    return `# DriftGuard — One-Page Governance Report

**Generated:** ${snapshot.generatedAtUtc}  
**Region:** ${region} · **Currency:** USD  
**Status:** Static / Local Simulation — No Live AWS Credentials

## Cost & Delta
- **Workload:** ${preset.name}
- **Load:** ${traffic.toLocaleString("en-US")} requests/day · 30-day assumption
- **Before patch:** ${formatCost(atRiskMonthlyTotal)} / month
- **Patched:** ${formatCost(patchedMonthlyTotal)} / month
- **Monthly savings:** ${formatCost(monthlySavings)} (${displaySavingsPercent}%)

## Findings
| Rule | Line | Severity | Impact |
|---|---:|---|---|
${findingRows || "| — | — | — | No active findings |"}

## Remediation
${snapshot.remediation.summary}

**Proof:** [Toolkit verification](/docs/toolkit-proof.md)

**Context:** PR/Commit ${reportMeta.pr || "—"} · Ticket ${reportMeta.ticket || "—"} · Reviewer ${reportMeta.reviewer || "—"}`;
  }

  async function copyMarkdown() {
    await navigator.clipboard.writeText(getMarkdownSnapshot());
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  function downloadJson() {
    const snapshot = getReportSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `driftguard-governance-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function downloadSarif() {
    const sarif = {
      version: "2.1.0",
      $schema: "https://json.schemastore.org/sarif-2.1.0.json",
      runs: [{
        tool: {
          driver: {
            name: "DriftGuard",
            informationUri: window.location.origin,
            rules: findings.map((finding) => ({
              id: finding.ruleId,
              name: finding.title,
              shortDescription: { text: finding.detail },
              properties: { severity: finding.severity },
            })),
          },
        },
        invocations: [{
          executionSuccessful: true,
          properties: {
            region,
            requestsPerDay: traffic,
            beforePatchedCost: atRiskMonthlyTotal,
            patchedCost: patchedMonthlyTotal,
          },
        }],
        results: findings.map((finding) => ({
          ruleId: finding.ruleId,
          level: finding.severity === "critical" ? "error" : finding.severity === "high" ? "warning" : "note",
          message: { text: finding.detail },
          locations: [{
            physicalLocation: {
              artifactLocation: { uri: fileName || "resource.ts" },
              region: { startLine: finding.line },
            },
          }],
        })),
      }],
    };
    const blob = new Blob([JSON.stringify(sarif, null, 2)], { type: "application/sarif+json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `driftguard-${new Date().toISOString().replace(/[:.]/g, "-")}.sarif`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function downloadPdf() {
    if (pdfExporting) return;
    setPdfExporting(true);
    try {
      const [html2canvasModule, jspdfModule] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);
      const html2canvas = html2canvasModule.default;
      const { jsPDF } = jspdfModule;
      const reportElement = document.getElementById("governance-report");
      if (!reportElement) return;

      const canvas = await html2canvas(reportElement, {
        scale: 2,
        backgroundColor: "#fafafa",
        useCORS: true,
        logging: false,
        windowWidth: reportElement.scrollWidth,
        windowHeight: reportElement.scrollHeight,
      });
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "pt",
        format: "letter",
        compress: true,
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 28.8;
      const imageWidth = pageWidth - margin * 2;
      const imageHeight = (canvas.height * imageWidth) / canvas.width;
      const fittedHeight = Math.min(imageHeight, pageHeight - margin * 2);
      const fittedWidth = imageHeight > pageHeight - margin * 2
        ? (canvas.width * fittedHeight) / canvas.height
        : imageWidth;
      const x = (pageWidth - fittedWidth) / 2;
      const y = margin;
      pdf.addImage(canvas.toDataURL("image/png", 1), "PNG", x, y, fittedWidth, fittedHeight);
      pdf.save(`driftguard-governance-${region}-${new Date().toISOString().replace(/[:.]/g, "-")}.pdf`);
    } finally {
      setPdfExporting(false);
    }
  }

  function highlightCode(source: string) {
    const pattern = /(\/\/.*$|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:const|let|var|export|async|await|handler|for|if|throw|new)\b|\b\d+\b)/gm;
    return source.split("\n").map((line, lineIndex) => {
      const pieces = line.split(pattern);
      return (
        <span className="code-line" key={`line-${lineIndex}`}>
          {pieces.map((piece, pieceIndex) => {
            if (!piece) return null;
            let className = "";
            if (/^\/\//.test(piece)) className = "tok-comment";
            else if (/^["']/.test(piece)) className = "tok-string";
            else if (/^\d+$/.test(piece)) className = "tok-number";
            else if (/^(const|let|var|export|async|await|handler|for|if|throw|new)$/.test(piece)) className = "tok-keyword";
            return <span className={className} key={`piece-${pieceIndex}`}>{piece}</span>;
          })}
          {"\n"}
        </span>
      );
    });
  }

  return (
    <main className="shell">
      <nav className="topbar" aria-label="Primary navigation">
        <button className="brand" onClick={() => selectPreset("amplify-loop")} aria-label="Reset DriftGuard">
          <Image className="brand-logo" src="/driftguard-mark.png" alt="" width={40} height={40} priority />
          <span className="brand-name">DriftGuard</span>
        </button>
        <div className="nav-links">
          <a href="#calculator">Calculator</a>
          <a href="#findings">Findings</a>
          <a href="#methodology">Methodology</a>
        </div>
        <div className="nav-actions">
          <div className="region-select">
            <button
              type="button"
              className="region-select-button"
              aria-label="AWS region"
              aria-haspopup="listbox"
              aria-expanded={regionMenuOpen}
              onClick={() => setRegionMenuOpen((open) => !open)}
            >
              <span>Region</span>
              <strong>{region}</strong>
              <ChevronDown size={12} className={regionMenuOpen ? "chevron-open" : ""} />
            </button>
            {regionMenuOpen && (
              <div className="region-menu" role="listbox" aria-label="AWS regions">
                {SUPPORTED_REGIONS.map((regionId) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={regionId === region}
                    className={regionId === region ? "active" : ""}
                    key={regionId}
                    onClick={() => {
                      setRegion(regionId);
                      setRegionManuallyOverridden(true);
                      setRegionMenuOpen(false);
                      const url = new URL(window.location.href);
                      url.searchParams.set("region", regionId);
                      window.history.replaceState({}, "", url);
                    }}
                  >
                    <span>{regionId}</span>
                    {regionId === region && <Check size={12} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className="share-button" onClick={shareReport}>
            {copied ? <Check size={15} /> : <Share2 size={15} />}
            {copied ? "Copied" : "Share"}
          </button>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">AWS cost and access review</span>
          <h1>Know the cost.<br /><em>Prevent the spike.</em></h1>
        </div>
        <p>
          Test infrastructure code for IAM risk and AWS cost amplification
          without credentials, setup, or cloud access.
        </p>
      </section>

      <section className="calculator" id="calculator">
        <header className="calculator-top">
          <div>
            <span className="section-label">Scenario</span>
            <h2>Choose a workload</h2>
          </div>
          <button className="reset-button" onClick={() => selectPreset(presetId)}>
            <RotateCcw size={14} /> Reset
          </button>
        </header>

        <div className="scenario-tabs" role="tablist" aria-label="Simulation scenarios">
          {PRESETS.map((item) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={presetId === item.id}
              className={presetId === item.id ? "active" : ""}
              onClick={() => selectPreset(item.id)}
            >
              <span className="scenario-icon">
                <Image
                  src={getFileIcon(item.id === "wildcard-iam" ? "policy.json" : "resource.ts", item.id)}
                  alt=""
                  width={20}
                  height={20}
                />
              </span>
              <span>
                <strong>{item.name}</strong>
                <small>{item.subtitle}</small>
              </span>
              {presetId === item.id && <Check className="scenario-check" size={15} />}
            </button>
          ))}
        </div>

        <div className="calculator-grid">
          <article className="input-column">
            <div className="card-header">
              <div>
                <span className="section-label">Infrastructure</span>
                <h3>Source code</h3>
              </div>
              <button className="upload-button" onClick={() => fileInputRef.current?.click()}>
                <Upload size={14} /> Upload
              </button>
              <input
                ref={fileInputRef}
                className="hidden-file-input"
                type="file"
                accept=".ts,.tsx,.js,.jsx,.json,.tf"
                onChange={handleFileChange}
              />
            </div>

            <div
              className={`editor ${dragging ? "dragging" : ""}`}
              onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false);
              }}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                const file = event.dataTransfer.files?.[0];
                if (file) void loadFile(file);
              }}
            >
              <div className="editor-bar">
                <Image
                  className="file-type-icon"
                  src={getFileIcon(fileName || (presetId === "wildcard-iam" ? "policy.json" : "resource.ts"), presetId)}
                  alt=""
                  width={16}
                  height={16}
                />
                <span>{fileName || (presetId === "wildcard-iam" ? "policy.json" : "resource.ts")}</span>
                <button
                  className="language"
                  type="button"
                  onClick={() => setEditingCode((current) => !current)}
                >
                  {dragging ? "Drop file" : editingCode ? "View highlighted" : "Edit source"}
                </button>
              </div>
              {code.trim() ? (
                <div className="code-editor">
                  {editingCode ? (
                    <textarea
                      className="code-edit-textarea"
                      value={code}
                      onChange={(event) => { setCode(event.target.value); setPatched(false); }}
                      spellCheck={false}
                      aria-label="Infrastructure code"
                    />
                  ) : (
                    <div className="code-view">
                      <div className="code-line-numbers" aria-hidden="true">
                        {code.split(/\r?\n/).map((_, index) => (
                          <span key={`number-${index}`}>{index + 1}</span>
                        ))}
                      </div>
                      <pre className="code-highlight"><code>{highlightCode(code)}</code></pre>
                    </div>
                  )}
                </div>
              ) : (
                <div className="code-empty">
                  <p>No source loaded</p>
                  <button onClick={() => selectPreset(presetId)}>Load selected scenario</button>
                </div>
              )}
            </div>
            {uploadError && (
              <div className="upload-error" role="alert"><AlertTriangle size={14} /> {uploadError}</div>
            )}

            <div className="traffic-control">
              <div className="traffic-heading">
                <div>
                  <span className="section-label">Load</span>
                  <h3>Requests per day</h3>
                </div>
                <label className="traffic-input">
                  <input
                    type="number"
                    min="1000"
                    max="250000"
                    step="1000"
                    value={traffic}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      if (Number.isFinite(next)) setTraffic(Math.min(250_000, Math.max(1_000, next)));
                    }}
                    aria-label="Daily requests"
                  />
                  <span>/ day</span>
                </label>
              </div>
              <input
                className="range"
                type="range"
                min="1000"
                max="250000"
                step="1000"
                value={traffic}
                onChange={(event) => setTraffic(Number(event.target.value))}
              />
              <div className="range-labels"><span>1K</span><span>250K</span></div>
            </div>
          </article>

          <aside className="results-column" id="findings">
            <div className="result-card">
              <div className="result-header">
                <div>
                  <span className="section-label">Monthly estimate</span>
                  <h3>{patched ? "Protected cost" : "Potential cost"}</h3>
                </div>
                <span className={`status-pill ${patched ? "safe" : "risk"}`}>
                  {patched ? "Patched" : "Before patch"}
                </span>
              </div>

              <div className="result-total">
                <strong>{formatCost(visibleCost.total)}</strong>
                <span>/ month</span>
              </div>

              <div className="cost-bars">
                <div>
                  <span><Image className="service-icon" src="/brand-icons/aws-lambda.svg" alt="" width={18} height={18} /> Lambda</span>
                  <strong>{formatCost(visibleCost.lambdaCost)}</strong>
                </div>
                <div>
                  <span><Image className="service-icon" src="/brand-icons/aws-dynamodb.svg" alt="" width={18} height={18} /> DynamoDB</span>
                  <strong>{formatCost(visibleCost.dynamoCost)}</strong>
                </div>
                <div>
                  <span><Image className="service-icon" src="/brand-icons/aws-appsync.svg" alt="" width={18} height={18} /> AppSync</span>
                  <strong>{formatCost(visibleCost.appsyncCost)}</strong>
                </div>
              </div>

              {!patched ? (
                <div className="saving-row">
                  <span>Estimated monthly saving</span>
                  <strong>
                    {formatCost(monthlySavings)}
                    <small>{displaySavingsPercent}% lower · Patched: {formatCost(patchedMonthlyTotal)}</small>
                  </strong>
                </div>
              ) : (
                <div className="saving-row protected-row">
                  <span>Patched monthly total</span>
                  <strong>{formatCost(patchedMonthlyTotal)} <small>{displaySavingsPercent}% lower than at risk</small></strong>
                </div>
              )}

              <button className="formula-button" onClick={() => setFormulaOpen(true)}>
                View calculation <ChevronDown size={15} />
              </button>
            </div>

            <div className="action-card">
              <div className="action-heading">
                <span className="section-label">{patched ? "Recommended state" : "Findings"}</span>
                <span className="finding-count">{patched ? "0 risks" : `${findings.length} risks`}</span>
              </div>
              <div className="finding-list">
                {findings.slice(0, 3).map((finding) => (
                  <div className="finding" key={finding.id}>
                    <div>
                      <strong>{patched ? "Risk removed" : finding.title}</strong>
                      <small>
                        {patched
                          ? "Controls are active."
                          : `${finding.ruleId} · Line ${finding.line} · ${finding.detail}`}
                      </small>
                    </div>
                  </div>
                ))}
              </div>

              {patched ? (
                <button className="secondary-action" onClick={() => setDiffOpen(true)}>
                  View applied patch <ArrowRight size={15} />
                </button>
              ) : (
                <button className="patch-button" onClick={applyPatch}>
                  <ShieldCheck size={16} /> Apply recommended patch
                </button>
              )}
            </div>
          </aside>
        </div>
      </section>

      <section className="methodology" id="methodology">
        <div>
          <span className="section-label">Transparent methodology</span>
          <h2>Simple inputs. Deterministic math.</h2>
        </div>
        <div>
          <p>
            Estimates use 30-day monthly assumptions, AWS on-demand request rates,
            write amplification, and an optional 10,000-request/day patched cap.
          </p>
          <a className="proof-link" href="/docs/toolkit-proof.md" target="_blank" rel="noreferrer">
            Amplify / Agent Toolkit verification note <ArrowRight size={14} />
          </a>
        </div>
      </section>

      {formulaOpen && (
        <div className="modal-backdrop" onMouseDown={() => setFormulaOpen(false)}>
          <div className="modal" onMouseDown={(event) => event.stopPropagation()}>
            <header>
              <div><span className="section-label">Deterministic math</span><h2>Cost calculation</h2></div>
              <button className="modal-close" onClick={() => setFormulaOpen(false)} aria-label="Close"><X size={18} /></button>
            </header>
            <div className="formula-grid">
              <div><span>Lambda requests</span><code>{visibleCost.lambdaRequests.toLocaleString("en-US")} / month</code></div>
              <div><span>Lambda</span><code>max(0, {visibleCost.lambdaRequests.toLocaleString("en-US")} - 1M) × ${REGION_RATES[region].lambdaRequestPer1M.toFixed(2)} / 1M</code></div>
              <div><span>DynamoDB writes</span><code>{formatMillions(visibleCost.dynamoWrites)} × ${REGION_RATES[region].ddbWritePer1M.toFixed(3)} / 1M</code></div>
              <div><span>AppSync operations</span><code>{formatMillions(visibleCost.appsyncOperations)} × ${REGION_RATES[region].appsyncPer1M.toFixed(2)} / 1M</code></div>
            </div>
            <div className="region-pricing">
              <div className="region-pricing-heading">
                <span>Supported region rates</span>
                <small>{traffic.toLocaleString("en-US")} req/day · {region}</small>
              </div>
              <div className="region-table" role="table" aria-label="Regional pricing table">
                <div className="region-table-row region-table-header" role="row">
                  <span>Region</span><span>Lambda / 1M</span><span>DDB W / 1M</span><span>AppSync / 1M</span>
                </div>
                {SUPPORTED_REGIONS.map((regionId) => (
                  <div
                    className={`region-table-row ${regionId === region ? "active" : ""}`}
                    role="row"
                    key={regionId}
                  >
                    <strong>{regionId}</strong>
                    <code>${REGION_RATES[regionId].lambdaRequestPer1M.toFixed(2)}</code>
                    <code>${REGION_RATES[regionId].ddbWritePer1M.toFixed(3)}</code>
                    <code>${REGION_RATES[regionId].appsyncPer1M.toFixed(2)}</code>
                  </div>
                ))}
              </div>
              <p>
                Lambda request parity applies across the supported table. DynamoDB and AppSync values
                marked as modeled are regional overrides used for this demo, not a live AWS quote.
                Verified {REGION_RATES[region].lastVerified}; source: {REGION_RATES[region].pricingSource}.
              </p>
            </div>
            <div className="formula-total"><span>Monthly estimate</span><strong>{formatCost(visibleCost.total)}</strong></div>
          </div>
        </div>
      )}

      {reportOpen && (
        <div className="modal-backdrop report-modal-backdrop" onMouseDown={() => setReportOpen(false)}>
          <article className="governance-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="report-toolbar">
              <div>
                <span className="section-label">Governance export</span>
                <h2>One-Page Report</h2>
              </div>
              <button className="modal-close" onClick={() => setReportOpen(false)} aria-label="Close report"><X size={18} /></button>
            </div>

            <div className="governance-report" id="governance-report">
              <header className="governance-header">
                <div className="governance-brand">
                  <Image src="/driftguard-mark.png" alt="" width={34} height={34} />
                  <div>
                    <strong>DriftGuard</strong>
                    <span>One-Page Governance Report</span>
                  </div>
                </div>
                <div className="governance-meta">
                  <span>{new Date().toISOString().replace("T", " ").replace("Z", " UTC")}</span>
                  <span>{region} · USD</span>
                  <b>Static / Local Simulation — No Live AWS Credentials</b>
                </div>
              </header>

              <section className="governance-context">
                <label><span>PR / Commit SHA</span><input value={reportMeta.pr} onChange={(event) => setReportMeta((current) => ({ ...current, pr: event.target.value }))} placeholder="PR-000 / abc1234" /></label>
                <label><span>Ticket / Jira ID</span><input value={reportMeta.ticket} onChange={(event) => setReportMeta((current) => ({ ...current, ticket: event.target.value }))} placeholder="ENG-000" /></label>
                <label><span>Reviewer / Owner</span><input value={reportMeta.reviewer} onChange={(event) => setReportMeta((current) => ({ ...current, reviewer: event.target.value }))} placeholder="Name" /></label>
              </section>

              <section className="governance-cost">
                <div className="governance-workload">
                  <span>Current workload</span>
                  <strong>{preset.name}</strong>
                  <small>{traffic.toLocaleString("en-US")} req/day · 30-day assumption</small>
                </div>
                <div>
                  <span>Before patch</span>
                  <strong>{formatCost(atRiskMonthlyTotal)}<small>/mo</small></strong>
                  <code>Lambda {formatCost(baseline.lambdaCost)} · DDB {formatCost(baseline.dynamoCost)} · AppSync {formatCost(baseline.appsyncCost)}</code>
                </div>
                <div>
                  <span>Patched</span>
                  <strong>{formatCost(patchedMonthlyTotal)}<small>/mo</small></strong>
                  <code>Lambda {formatCost(protectedEstimate.lambdaCost)} · DDB {formatCost(protectedEstimate.dynamoCost)} · AppSync {formatCost(protectedEstimate.appsyncCost)}</code>
                </div>
                <div className="governance-savings">
                  <span>Monthly savings</span>
                  <strong>{formatCost(monthlySavings)}</strong>
                  <small>{displaySavingsPercent}% lower</small>
                </div>
              </section>

              <section className="governance-findings">
                <h3>Findings & Blast Radius</h3>
                <table>
                  <thead><tr><th>Rule</th><th>Line</th><th>Severity</th><th>Impact</th></tr></thead>
                  <tbody>
                    {(patched ? [] : findings).map((finding) => (
                      <tr key={finding.id}>
                        <td>{finding.ruleId}</td>
                        <td>{finding.line}</td>
                        <td>{finding.severity}</td>
                        <td>{finding.title} — {finding.detail}</td>
                      </tr>
                    ))}
                    {patched && <tr><td>PATCHED</td><td>—</td><td>resolved</td><td>Recommended controls active in the preview.</td></tr>}
                  </tbody>
                </table>
              </section>

              <section className="governance-proof">
                <div>
                  <span>Remediation</span>
                  <p>{patched ? "Owner authorization, scoped actions, and write limits are active." : "Apply owner authorization, scoped IAM actions, and a 10-record circuit breaker."}</p>
                </div>
                <div>
                  <span>Proof & Pricing</span>
                  <p><a href="/docs/toolkit-proof.md">/docs/toolkit-proof.md</a> · {REGION_RATES[region].pricingSource} · verified {REGION_RATES[region].lastVerified}</p>
                </div>
              </section>
            </div>

            <div className="report-actions">
              <button type="button" onClick={downloadPdf} disabled={pdfExporting}>
                {pdfExporting ? "Generating PDF…" : "Download 1-Page PDF"}
              </button>
              <button type="button" onClick={copyMarkdown}>{copied ? "Copied Markdown" : "Copy Markdown Snapshot"}</button>
              <button type="button" onClick={downloadJson}>Download JSON</button>
              <button type="button" onClick={downloadSarif}>Download SARIF-lite</button>
            </div>
          </article>
        </div>
      )}

      {diffOpen && (
        <div className="modal-backdrop" onMouseDown={() => setDiffOpen(false)}>
          <div className="modal diff-modal" onMouseDown={(event) => event.stopPropagation()}>
            <header>
              <div><span className="section-label">Remediation</span><h2>Code patch</h2></div>
              <button className="modal-close" onClick={() => setDiffOpen(false)} aria-label="Close"><X size={18} /></button>
            </header>
            <div className="diff-grid">
              <div><span className="diff-label remove">Before · resource.ts</span><pre>{beforePatchCode || preset.code}</pre></div>
              <div><span className="diff-label add">After</span><pre>{preset.patchedCode}</pre></div>
            </div>
            <button className="copy-button" onClick={() => copyText(preset.patchedCode)}>
              {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Copied" : "Copy patch"}
            </button>
          </div>
        </div>
      )}

      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <button
              className="footer-brand-link"
              onClick={() => selectPreset("amplify-loop")}
              aria-label="Return to DriftGuard"
            >
              <Image src="/driftguard-mark.png" alt="" width={28} height={28} />
              <span>DriftGuard</span>
            </button>
            <p>AWS cost and IAM checks before code ships.</p>
          </div>

          <nav className="footer-column" aria-label="Product">
            <h2>Product</h2>
            <a href="#calculator">Calculator</a>
            <a href="#findings">Findings</a>
            <a href="#methodology">Methodology</a>
          </nav>

          <nav className="footer-column" aria-label="Resources">
            <h2>Resources</h2>
            <a href="/docs/toolkit-proof.md" target="_blank" rel="noreferrer">Toolkit proof</a>
            <a href="https://aws.amazon.com/lambda/pricing/" target="_blank" rel="noreferrer">Lambda pricing</a>
            <a href="https://aws.amazon.com/dynamodb/pricing/" target="_blank" rel="noreferrer">DynamoDB pricing</a>
          </nav>

          <nav className="footer-column" aria-label="Platform">
            <h2>Platform</h2>
            <button type="button" onClick={() => setFormulaOpen(true)}>Cost formula</button>
            <button type="button" onClick={shareReport}>Share report</button>
            <button type="button" onClick={() => setDiffOpen(true)}>Code patch</button>
          </nav>
        </div>

        <div className="footer-status">
          <span>Local browser analysis</span>
          <span>No AWS credentials required</span>
        </div>

        <div className="footer-wordmark" aria-hidden="true">DRIFTGUARD</div>
      </footer>
    </main>
  );
}
