export type RiskFinding = {
  id: string;
  ruleId: string;
  line: number;
  severity: "critical" | "high" | "medium";
  title: string;
  detail: string;
};

function findLine(code: string, pattern: RegExp): number {
  const lines = code.split(/\r?\n/);
  const index = lines.findIndex((line) => pattern.test(line));
  return index >= 0 ? index + 1 : 1;
}

function normalizeJsonStrings(value: unknown): unknown {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"))
    ) {
      try {
        return normalizeJsonStrings(JSON.parse(trimmed));
      } catch {
        return value;
      }
    }
    return value;
  }
  if (Array.isArray(value)) return value.map(normalizeJsonStrings);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, child]) => [
        key,
        normalizeJsonStrings(child),
      ]),
    );
  }
  return value;
}

export function analyzeCode(code: string): RiskFinding[] {
  const findings: RiskFinding[] = [];
  let searchableCode = code;

  try {
    const parsed = normalizeJsonStrings(JSON.parse(code));
    searchableCode = JSON.stringify(parsed);
  } catch {
    searchableCode = normalizeJsonStrings(code) as string;
  }

  if (/allow\.publicApiKey|allow\.guest|Principal.{0,40}["']?\*/i.test(searchableCode)) {
    findings.push({
      id: "public",
      ruleId: "DG-IAM-001",
      line: findLine(searchableCode, /allow\.publicApiKey|allow\.guest|Principal/i),
      severity: "critical",
      title: "Publicly accessible entry point",
      detail: "Anonymous callers can reach data or IAM resources.",
    });
  }

  if (/s3:\*|dynamodb:\*|\biam:PassRole\b|\"Action\".{0,120}\*/i.test(searchableCode) ||
      /\"Resource\".{0,80}\"?\*/i.test(searchableCode)) {
    findings.push({
      id: "wildcard",
      ruleId: "DG-IAM-002",
      line: findLine(searchableCode, /Action|Resource|iam:PassRole/i),
      severity: "high",
      title: "Wildcard privileges",
      detail: "Broad actions or resources expand the blast radius.",
    });
  }

  if (/aws_lambda_event_source_mapping|stream_enabled.{0,20}(true|1)|DynamoDB Stream|DynamoDB.*Lambda|for\s*\(|Records/i.test(searchableCode) &&
      !/Circuit breaker|Records\.length\s*>/i.test(searchableCode)) {
    findings.push({
      id: "loop",
      ruleId: "DG-COST-001",
      line: findLine(searchableCode, /aws_lambda_event_source_mapping|stream_enabled|DynamoDB Stream|DynamoDB|for\s*\(|Records/i),
      severity: "high",
      title: "Recursive write loop",
      detail: "A stream-triggered write can amplify one event repeatedly.",
    });
  }

  if (!findings.length) {
    findings.push({
      id: "clear",
      ruleId: "DG-CLEAN-001",
      line: 1,
      severity: "medium",
      title: "No obvious critical pattern",
      detail: "Review the service model and IAM resources before deployment.",
    });
  }

  return findings;
}

export function applyPatch(code: string, presetId: string) {
  if (presetId === "wildcard-iam") {
    return `{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {"AWS": "arn:aws:iam::ACCOUNT:role/AppWriter"},
    "Action": ["dynamodb:PutItem"],
    "Resource": "arn:aws:dynamodb:us-east-1:ACCOUNT:table/Activity",
    "Condition": {"StringEquals": {"aws:PrincipalTag/App": "driftguard"}}
  }]
}`;
  }

  return code
    .replaceAll("allow.publicApiKey()", "allow.owner()")
    .replaceAll("allow.guest()", "allow.owner()")
    .replaceAll('owner: "anonymous"', 'owner: event.identity?.username')
    .replace(/export const ingest = handler\(async \(event\) => \{\s*/, 'export const ingest = handler(async (event) => {\n  if (event.Records.length > 10) {\n    throw new Error("Circuit breaker tripped");\n  }\n\n');
}
