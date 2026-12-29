export type RegionId =
  | "us-east-1"
  | "us-east-2"
  | "us-west-2"
  | "eu-west-1"
  | "eu-central-1"
  | "ap-south-1"
  | "ap-northeast-1"
  | "sa-east-1";

export type RegionalRate = {
  lambdaRequestPer1M: number;
  lambdaGbSecX86: number;
  lambdaGbSecArm64: number;
  ddbWritePer1M: number;
  ddbReadPer1M: number;
  appsyncPer1M: number;
  pricingSource: "aws-published-parity" | "modeled-regional-override";
  lastVerified: string;
};

export const SUPPORTED_REGIONS: RegionId[] = [
  "us-east-1",
  "us-east-2",
  "us-west-2",
  "eu-west-1",
  "eu-central-1",
  "ap-south-1",
  "ap-northeast-1",
  "sa-east-1",
];

export const REGION_RATES: Record<RegionId, RegionalRate> = {
  "us-east-1": { lambdaRequestPer1M: 0.20, lambdaGbSecX86: 0.0000166667, lambdaGbSecArm64: 0.0000133333, ddbWritePer1M: 0.625, ddbReadPer1M: 0.125, appsyncPer1M: 4.00, pricingSource: "aws-published-parity", lastVerified: "2026-12-28" },
  "us-east-2": { lambdaRequestPer1M: 0.20, lambdaGbSecX86: 0.0000166667, lambdaGbSecArm64: 0.0000133333, ddbWritePer1M: 0.625, ddbReadPer1M: 0.125, appsyncPer1M: 4.00, pricingSource: "aws-published-parity", lastVerified: "2026-12-28" },
  "us-west-2": { lambdaRequestPer1M: 0.20, lambdaGbSecX86: 0.0000166667, lambdaGbSecArm64: 0.0000133333, ddbWritePer1M: 0.625, ddbReadPer1M: 0.125, appsyncPer1M: 4.00, pricingSource: "aws-published-parity", lastVerified: "2026-12-28" },
  "eu-west-1": { lambdaRequestPer1M: 0.20, lambdaGbSecX86: 0.0000166667, lambdaGbSecArm64: 0.0000133333, ddbWritePer1M: 0.625, ddbReadPer1M: 0.125, appsyncPer1M: 4.00, pricingSource: "modeled-regional-override", lastVerified: "2026-12-28" },
  "eu-central-1": { lambdaRequestPer1M: 0.20, lambdaGbSecX86: 0.0000166667, lambdaGbSecArm64: 0.0000133333, ddbWritePer1M: 0.625, ddbReadPer1M: 0.125, appsyncPer1M: 4.00, pricingSource: "modeled-regional-override", lastVerified: "2026-12-28" },
  "ap-south-1": { lambdaRequestPer1M: 0.20, lambdaGbSecX86: 0.0000166667, lambdaGbSecArm64: 0.0000133333, ddbWritePer1M: 0.625, ddbReadPer1M: 0.125, appsyncPer1M: 4.00, pricingSource: "modeled-regional-override", lastVerified: "2026-12-28" },
  "ap-northeast-1": { lambdaRequestPer1M: 0.20, lambdaGbSecX86: 0.0000166667, lambdaGbSecArm64: 0.0000133333, ddbWritePer1M: 0.625, ddbReadPer1M: 0.125, appsyncPer1M: 4.00, pricingSource: "modeled-regional-override", lastVerified: "2026-12-28" },
  "sa-east-1": { lambdaRequestPer1M: 0.20, lambdaGbSecX86: 0.0000166667, lambdaGbSecArm64: 0.0000133333, ddbWritePer1M: 0.625, ddbReadPer1M: 0.125, appsyncPer1M: 4.00, pricingSource: "modeled-regional-override", lastVerified: "2026-12-28" },
};

