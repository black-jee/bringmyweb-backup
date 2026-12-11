# Refund provider deployment candidate (Testing001 only)

Source 3e13ce9c571e375d706977f6aa48a2e4ec3232f2; current deployed version 7; JWT verification true.
No deployment performed. Preserve existing endpoint paths and JWT verification; require explicit deployment approval. Keep execution, recovery and email flags disabled until the acceptance window.

| Relative file | Git blob SHA | Comparison to deployed |
|---|---|---|
| finance-v2-provider/index.ts | c485f5fea1505d9a1bac53a3564fb4ce28b4d775 | changed |
| _shared/finance-v2-refund-email-worker-draft.mjs | 0b3c60f75dcb6d3f56a09f27e37713fb26c5f953 | new |
| _shared/finance-v2-refund-email-draft.mjs | bf09861f79f6a3b3fdfc6517377d845a4e70a68f | new |
| _shared/finance-v2-refund-recovery-handler-draft.mjs | e9d6b724a226c9cb77f2df1170be9cf213620b06 | new |
| _shared/commercial-test-refund-discovery.js | 964cf2b6aa10e806cf04044411ae7281d209d731 | changed |
| _shared/commercial-test-refund-reconciliation.js | e316b90612e472cbfb5f66f19a43dbefae0a37a4 | unchanged |
| _shared/finance-v2-refund-submission-handler-draft.mjs | 74f53c6ccc8613ccb50de193ae7e34143edca535 | new |
| _shared/finance-v2-refund-execution-draft.mjs | 2ec4197810588607826c395d1185e2b9ee7f1961 | new |
| _shared/test-reconciliation-transport.mjs | 13376bbdb2f61a1816a800514bada64bdcb4c0ad | unchanged |
| _shared/request-body.ts | 4862b00c0026e4031589e7eef62107e2305bb718 | unchanged |
| _shared/razorpay-provider-core.js | 37526c2a167ede8766454fb310a5e7628802cb15 | unchanged |
| _shared/site-publishing-cors.js | 08b01f398e2a4cdd85a80cc65b74190e07328813 | unchanged |
| _shared/finance-v2-provider.mjs | 1657991501f06acd2083f12751ce3dada73d3433 | changed |
| _shared/finance-v2-legacy-verifier.mjs | 0d921744c15c5ab6f79b5453bf3406e0d81db973 | unchanged |
| _shared/razorpay-webhook-core.js | efa1736ea326a36a0a950ebcbbe30fbbc254d468 | unchanged |
| _shared/finance-v2-legacy-order-diagnostic.mjs | 7bd79d7c6ac497327776a432e030252d1ff1b339 | unchanged |

Existing owner dashboard Payment verification / Check earlier orders uses the deployed project's exact Test Mode credentials and read-only order/attempt evidence. Use this to reconcile the two reserved orders; the separate Razorpay connector returned not found, which is not proof of an unpaid order. No automatic cancellation.

Installed database rollback acceptance: synthetic request, customer approval denied, owner AAL1 denied, owner AAL2 approval, single-use permit, synthetic service-role evidence, partial then full finalization, shortened interval, independent website preserved, customer history and notifications. Final separate read verified five orders, zero refund requests, refunds, permits, completions, notifications and adjustments, release closed. No actual provider call. No referred acquisitions in current database; affiliate live-schema acceptance remains unverified.
