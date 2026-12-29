# Amplify / Agent Toolkit Verification

DriftGuard uses local static analysis and deterministic pricing formulas.

- Amplify-style public authorization patterns are detected from source text.
- Recursive DynamoDB Stream and Lambda-style write patterns are detected locally.
- No AWS credentials, API keys, SDK calls, or secrets are required.
- Patch previews are derived from the selected built-in scenario or uploaded source.
- The 10,000-request/day patched cap is part of the demo model and should be replaced with deployment-specific limits in production.
