# GTM Workflow Engine — reference example

A minimal demonstration of version-bound human approval and idempotent capture for an agent-authored CRM workflow. This is a bounded, independently written teaching example inspired by GTM workflow architecture, not the private GTM Orchestrator platform.

```mermaid
flowchart LR
    A[CRM-shaped record] --> B[Prepare exact preview]
    B --> C[Hash immutable version]
    C --> D{Human reviewed?}
    D -->|Approved| E[Capture with idempotency key]
    D -->|No| F[Reject]
    E --> G[Return receipt]
```

Changes to the record or message create a different approval target; tampered previews are rejected. Repeating the approved capture returns the same receipt without creating another message.

## Run

Node 22+, no dependencies, no account required.

```sh
npm test
npm run demo
```

The demo stores approvals, ledger and outbox **in memory**; it is not durable across process restarts. Actor identities are trusted local fixtures, not authenticated humans. A production implementation would need a durable, transactional ledger, server-managed identity, concurrency guarantees, policy enforcement, tenant isolation and provider-specific receipts. No message leaves the local capture outbox.


Built as part of [Josh Buchanan's GTM engineering portfolio](https://gtmjosh.com). See the [CRM AI Context Layer](https://github.com/ownfir93/northwind-sdr-workflow) for a larger end-to-end example.
