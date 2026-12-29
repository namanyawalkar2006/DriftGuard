export type PresetId = "amplify-loop" | "wildcard-iam" | "hardened";

export type Preset = {
  id: PresetId;
  name: string;
  subtitle: string;
  code: string;
  patchedCode: string;
  writeAmplification: number;
};

export const PRESETS: Preset[] = [
  {
    id: "amplify-loop",
    name: "Amplify write loop",
    subtitle: "Public API + recursive stream",
    writeAmplification: 140,
    code: `const activity = a.model({
  Activity: a.model({
    id: a.id().required(),
    owner: a.string(),
  }).authorization((allow) => [
    allow.publicApiKey(),
  ]),
});

// DynamoDB Stream -> Lambda -> DynamoDB write
export const ingest = handler(async (event) => {
  for (const record of event.Records) {
    await activity.Activity.create({
      owner: "anonymous",
    });
  }
});
`,
    patchedCode: `const activity = a.model({
  Activity: a.model({
    id: a.id().required(),
    owner: a.string(),
  }).authorization((allow) => [
    allow.owner(),
  ]),
});

// Circuit breaker: bounded retries + exponential backoff
export const ingest = handler(async (event) => {
  if (event.Records.length > 10) {
    throw new Error("Circuit breaker tripped");
  }

  for (const record of event.Records) {
    await activity.Activity.create({
      owner: event.identity?.username,
    });
  }
});
`,
  },
  {
    id: "wildcard-iam",
    name: "Wildcard IAM",
    subtitle: "Internet principal + data exfil",
    writeAmplification: 18,
    code: `{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": "*",
    "Action": ["s3:*", "dynamodb:*"],
    "Resource": "*"
  }]
}`,
    patchedCode: `{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {"AWS": "arn:aws:iam::ACCOUNT:role/AppWriter"},
    "Action": ["dynamodb:PutItem"],
    "Resource": "arn:aws:dynamodb:us-east-1:ACCOUNT:table/Activity",
    "Condition": {"StringEquals": {"aws:PrincipalTag/App": "driftguard"}}
  }]
}`,
  },
  {
    id: "hardened",
    name: "Hardened baseline",
    subtitle: "Owner auth + bounded writes",
    writeAmplification: 1,
    code: `const activity = a.model({
  Activity: a.model({
    id: a.id().required(),
    owner: a.string(),
  }).authorization((allow) => [
    allow.owner(),
  ]),
});

// Bounded DynamoDB writes: max 10 records per invocation
export const ingest = handler(async (event) => {
  if (event.Records.length > 10) {
    throw new Error("Circuit breaker tripped");
  }
});
`,
    patchedCode: `const activity = a.model({
  Activity: a.model({
    id: a.id().required(),
    owner: a.string(),
  }).authorization((allow) => [
    allow.owner(),
  ]),
});
`,
  },
];
