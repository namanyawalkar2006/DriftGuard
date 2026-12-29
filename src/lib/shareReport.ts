export type SharedReport = {
  v: 1;
  preset: "amplify-loop" | "wildcard-iam" | "hardened";
  traffic: number;
  patched: boolean;
  fileName: string;
  code: string;
  createdAt: string;
  region?: import("./pricing").RegionId;
};

export function encodeSharedReport(report: SharedReport): string {
  const bytes = new TextEncoder().encode(JSON.stringify(report));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function decodeSharedReport(id: string): SharedReport | null {
  try {
    const padded = id.replace(/-/g, "+").replace(/_/g, "/") +
      "=".repeat((4 - (id.length % 4)) % 4);
    const binary = Buffer.from(padded, "base64").toString("utf8");
    const report = JSON.parse(binary) as SharedReport;
    if (
      report.v !== 1 ||
      !["amplify-loop", "wildcard-iam", "hardened"].includes(report.preset) ||
      !Number.isFinite(report.traffic) ||
      report.traffic < 1_000 ||
      report.traffic > 250_000 ||
      typeof report.patched !== "boolean" ||
      typeof report.fileName !== "string" ||
      typeof report.code !== "string" ||
      typeof report.createdAt !== "string" ||
      !Number.isFinite(Date.parse(report.createdAt)) ||
      (report.region !== undefined &&
        !["us-east-1","us-east-2","us-west-2","eu-west-1","eu-central-1","ap-south-1","ap-northeast-1","sa-east-1"].includes(report.region))
    ) {
      return null;
    }
    return report;
  } catch {
    return null;
  }
}
