# Cross-client campaign QBO mapping — 2026-12-11

Approved feature-only change: keep all source QBO rows and canonical ownership untouched; use campaign_records METRIC links with sourceClientId snapshot, campaign client_id remains the target campaign identity. Older same-client links resolve using link.client_id. A source client correction is reported unresolved until deliberately corrected, not silently reclassified.

Verified existing portfolio managers (PM, ATL, TL) and Super Admin can select across all active canonical clients; no new role grant. Other campaign readers see cross-client source details only within their existing source scope. Canonical QBO/test-source guards, simulation separation, one active attribution per source and audit history remain. Cross-client corrections require authorization in both campaigns and reason. Cleaner workbooks stay same-client.

QBO picker defaults to all active clients and supports explicit search, original client, SDR, achievement/booked date range, type, approval and mapping status. Batch maps up to 25 unmapped QBOs atomically; existing single correction/removal path preserved. No mandatory date filter, no new approval workflow or calculations. Existing campaign performance/target metrics remain direct-client-only pending separately approved cross-pitch intelligence; the linked register shows all source clients.

No schema change or new Worker/table. Retain v374 until exact-main validation and explicit production promotion.
