# V5.1.1 acceptance

## Reproduce locally

Run `python3 ops/acceptance-v511.py` from the repository root. Python 3 standard library only. The database is in memory and uses only synthetic fixtures. No Cloudflare credentials, outbound network calls, production records, or email are needed.

To test source replay, supply a local raw JavaScript module (not the multipart API envelope): `python3 ops/acceptance-v511.py --worker /secure/path/worker.js`. Optionally supply `--independent-base /secure/path/v503.js` to compare an independently rebuilt earlier baseline. Do not commit exported production bundles, secrets, or account configuration to the repository.

## Observed acceptance, 2026-12-02

- V5.0.4 through V5.0.7: four archived manifests, 18 exact edit anchors, and module replacement reversed and replayed in a separate connector-driven test. Reconstructed string equals the retrieved production JS module. This is a round-trip test, not proof of independent reproducibility.
- All six repository migrations applied to a temporary, unbound D1 database. 19 database checks passed; D1 rejected PRAGMA integrity_check (SQLITE_AUTH). The temporary database was deleted and its absence verified. The local Python runner itself still requires execution in a checkout; the D1 checks were separately executed against the same schema.
- No production deployment, real customer record, payment, or email was created by this work package.

## Release gate: NO-GO

1. Recover the earlier independent build baseline, consolidate compiled overlays into maintainable source, and reconcile asset output and Wrangler bindings.
2. Run the local runner and reproducible build with pinned dependencies.
3. Test authenticated HTTP routes, CSRF, duplicate submissions, provider failures, and controlled notification delivery using isolated fixtures. No live payment processing.
4. Compare deployed version, source and assets; retain rollback and recovery evidence before deployment.

Do not deploy from main or this branch until all gates pass.
