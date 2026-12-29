import { REGION_RATES, RegionId } from "./pricing";

export type CostEstimate = {
  lambdaRequests: number;
  lambdaCost: number;
  dynamoWrites: number;
  dynamoCost: number;
  appsyncOperations: number;
  appsyncCost: number;
  total: number;
};

export const PRICING = {
  lambdaFreeRequests: 1_000_000,
  lambdaPerMillion: 0.2,
  dynamoPerMillionWrites: 0.625,
  appsyncPerMillionOperations: 4,
};

export function calculateMonthlyCost(
  requestsPerDay: number,
  writeAmplification: number,
  circuitBreakerCapPerDay = 0,
  region: RegionId = "us-east-1",
) {
  if (!Number.isFinite(requestsPerDay) || !Number.isFinite(writeAmplification)) {
    throw new Error("Traffic and write amplification must be finite numbers.");
  }

  const normalizedRequestsPerDay = Math.max(
    0,
    Math.min(250_000, Math.floor(requestsPerDay)),
  );
  const normalizedAmplification = Math.max(0, writeAmplification);
  const normalizedCap =
    Number.isFinite(circuitBreakerCapPerDay) && circuitBreakerCapPerDay > 0
      ? Math.min(250_000, Math.floor(circuitBreakerCapPerDay))
      : 0;

  const effectiveRequestsPerDay =
    normalizedCap > 0
      ? Math.min(normalizedRequestsPerDay, normalizedCap)
      : normalizedRequestsPerDay;
  const monthlyRequests = effectiveRequestsPerDay * 30;
  const billedLambdaRequests = Math.max(
    0,
    monthlyRequests - PRICING.lambdaFreeRequests,
  );
  const lambdaCost =
    (billedLambdaRequests / 1_000_000) * REGION_RATES[region].lambdaRequestPer1M;

  const dynamoWrites = monthlyRequests * normalizedAmplification;
  const dynamoCost =
    (dynamoWrites / 1_000_000) * REGION_RATES[region].ddbWritePer1M;

  const appsyncOperations = monthlyRequests;
  const appsyncCost =
    (appsyncOperations / 1_000_000) *
    REGION_RATES[region].appsyncPer1M;

  const estimate: CostEstimate = {
    lambdaRequests: monthlyRequests,
    lambdaCost,
    dynamoWrites,
    dynamoCost,
    appsyncOperations,
    appsyncCost,
    total: lambdaCost + dynamoCost + appsyncCost,
  };
  return estimate;
}

export function formatCost(value: number) {
  return value >= 1000
    ? `$${Math.round(value).toLocaleString("en-US")}`
    : `$${value.toFixed(2)}`;
}

export function formatMillions(value: number) {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2)}B`;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`;
  }
  return `${(value / 1000).toFixed(1)}K`;
}
