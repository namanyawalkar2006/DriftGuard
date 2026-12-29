import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ShieldCheck,
  TrendingDown,
} from "lucide-react";
import { analyzeCode } from "@/lib/iamAnalyzer";
import { calculateMonthlyCost, formatCost, formatMillions } from "@/lib/pricingEngine";
import { PRESETS } from "@/lib/presets";
import { decodeSharedReport } from "@/lib/shareReport";
import { Suspense } from "react";
import { REGION_RATES, RegionId, SUPPORTED_REGIONS } from "@/lib/pricing";

async function ReportContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const report = decodeSharedReport(id);

  if (!report) {
    return (
      <main className="report-shell">
        <div className="report-invalid">
          <span className="report-kicker">DriftGuard report</span>
          <h1>This report could not be opened.</h1>
          <p>The link may be incomplete or contain an unsupported report format.</p>
          <Link className="report-primary-button" href="/">
            <ArrowLeft size={16} /> Open DriftGuard
          </Link>
        </div>
      </main>
    );
  }

  const preset = PRESETS.find((item) => item.id === report.preset) ?? PRESETS[0];
  const region: RegionId =
    report.region && SUPPORTED_REGIONS.includes(report.region)
      ? report.region
      : "us-east-1";
  const amplification = report.patched ? 1 : preset.writeAmplification;
  const estimate = calculateMonthlyCost(
    report.traffic,
    amplification,
    report.patched ? 10_000 : 0,
    region,
  );
  const baseline = calculateMonthlyCost(report.traffic, preset.writeAmplification, 0, region);
  const patchedEstimate = calculateMonthlyCost(report.traffic, 1, 10_000, region);
  const atRiskMonthlyTotal = baseline.total;
  const patchedMonthlyTotal = patchedEstimate.total;
  const monthlySavings = Math.max(0, atRiskMonthlyTotal - patchedMonthlyTotal);
  const savingsPercent = atRiskMonthlyTotal > 0
    ? Math.round((monthlySavings / atRiskMonthlyTotal) * 100)
    : 0;
  const displaySavingsPercent =
    monthlySavings > 0 && patchedMonthlyTotal > 0
      ? Math.min(savingsPercent, 99)
      : savingsPercent;
  const findings = analyzeCode(report.code || preset.code);
  const generatedDate = new Date(report.createdAt);
  const generated = Number.isFinite(generatedDate.getTime()) ? new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(generatedDate) : "Unknown";

  return (
    <main className="report-shell">
      <nav className="report-nav">
        <Link className="brand" href="/" aria-label="Open DriftGuard">
          <Image className="brand-logo" src="/driftguard-mark.png" alt="" width={40} height={40} priority />
          <span className="brand-name">DriftGuard</span>
        </Link>
        <span className="report-runtime">Shared report</span>
      </nav>

      <header className="report-hero">
        <div>
          <span className="report-kicker">Infrastructure safety report</span>
          <h1>{preset.name}</h1>
          <p>
            Pre-deploy simulation at <strong>{report.traffic.toLocaleString("en-US")} requests per day</strong>
          </p>
        </div>
        <div className={`report-status ${report.patched ? "safe" : "danger"}`}>
          {report.patched ? "Patched" : "Before patch"}
        </div>
      </header>

      <section className="report-meta">
        <div>
          <span>Report type</span>
          <strong>{report.fileName || preset.subtitle}</strong>
        </div>
        <div>
          <span>Generated</span>
          <strong>{generated}</strong>
        </div>
        <div>
          <span>Method</span>
          <strong>Deterministic client-side analysis</strong>
        </div>
      </section>

      <section className="report-grid">
        <article className="report-panel report-cost">
          <header>
            <span>Monthly estimate</span>
            <span className={report.patched ? "safe-label" : "danger-label"}>
              {report.patched ? "After patch" : "Before patch"}
            </span>
          </header>
          <div className="report-total">{formatCost(estimate.total)}<small>/ month</small></div>
          {!report.patched && (
            <div className="report-savings">
              <TrendingDown size={15} />
              {formatCost(monthlySavings)} lower · {displaySavingsPercent}% · Patched total {formatCost(patchedMonthlyTotal)}
            </div>
          )}
          <div className="report-cost-breakdown">
            <div><span>Lambda</span><strong>{formatCost(estimate.lambdaCost)}</strong></div>
            <div><span>DynamoDB</span><strong>{formatCost(estimate.dynamoCost)}</strong></div>
            <div><span>AppSync</span><strong>{formatCost(estimate.appsyncCost)}</strong></div>
          </div>
        </article>

        <article className="report-panel">
          <header>
            <span>Blast-radius findings</span>
            <span>{findings.length} detected</span>
          </header>
          <div className="report-findings">
            {findings.map((finding) => (
              <div key={finding.id}>
                <span className={report.patched ? "finding-safe" : "finding-risk"} />
                <div>
                  <strong>{report.patched ? "Risk removed" : finding.title}</strong>
                  <p>{report.patched ? "Least-privilege controls are active." : finding.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="report-panel report-method">
        <header>
          <span>Cost methodology</span>
          <span>US-East 1 / On-Demand</span>
        </header>
        <div className="report-formulas">
          <div>
            <span>Lambda</span>
            <code>max(0, {estimate.lambdaRequests.toLocaleString("en-US")} - 1M) × ${REGION_RATES[region].lambdaRequestPer1M.toFixed(2)} / 1M</code>
          </div>
          <div>
            <span>DynamoDB</span>
            <code>{formatMillions(estimate.dynamoWrites)} WRUs × ${REGION_RATES[region].ddbWritePer1M.toFixed(3)} / 1M</code>
          </div>
          <div>
            <span>AppSync</span>
            <code>{formatMillions(estimate.appsyncOperations)} operations × ${REGION_RATES[region].appsyncPer1M.toFixed(2)} / 1M</code>
          </div>
        </div>
      </section>

      <section className="report-action">
        <div>
          <span className="report-kicker">Next step</span>
          <h2>{report.patched ? "Keep the patch in the pull request." : "Apply least privilege before deployment."}</h2>
        </div>
        <Link className="report-primary-button" href="/">
          Run in DriftGuard <ArrowLeft className="arrow-forward" size={16} />
        </Link>
      </section>

      <footer className="report-footer">
        <span><ShieldCheck size={14} /> No AWS credentials used</span>
        <span>Pre-deploy estimate; actual invoices vary by region and usage</span>
      </footer>
    </main>
  );
}

export default function ReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="report-shell">
          <div className="report-invalid">
            <span className="report-kicker">DriftGuard report</span>
            <h1>Opening report...</h1>
          </div>
        </main>
      }
    >
      <ReportContent params={params} />
    </Suspense>
  );
}
