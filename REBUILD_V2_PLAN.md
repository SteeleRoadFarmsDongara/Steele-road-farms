# Steele Road Farms v2: staging rebuild

Status: planning / implementation NOT production-ready. The live main branch must remain unchanged until migration and end-to-end tests pass.

## Non-negotiable
- One authoritative server-side database, not localStorage for shared orders.
- Owner-only access to all customers, orders, inventory, pricing, and administration. Server-side authentication and authorization, never a client-side passcode.
- Customers may read and change only their own orders and rewards, and cannot see other customers.
- All orders are saved atomically on the server before displaying confirmation. Idempotency key prevents duplicate checkout submissions.
- Stripe webhook (verified signature) is authoritative for card payment status; never trust browser-reported paid state.
- Notifications on new orders and payment events, with delivery/retry logging and an owner dashboard of undelivered notifications.
- Backups, restore testing, audit log and exportable customer/order data.
- Geraldton delivery every second Monday; farm pickup every second Tuesday; configurable Thursday cutoff.
- Preserve familiar branding and the existing public URL only after staging acceptance.
- Never commit secrets or customer personal data to this public repository.

## Release gates
1. Identify and securely export records from the CURRENT production app, including customers, order history, inventory, subscriptions, rewards and payment references.
2. Select and provision a server-side backend and secure database. This cannot be done solely with static GitHub Pages.
3. Build owner login, customer registration, shop, cart, order API, admin dashboard and migration tooling.
4. Verify row-level access controls, order persistence across devices, duplicate prevention, payment webhooks, notifications, backups and restore.
5. Reconcile imported record counts and balances against the original; get an encrypted backup.
6. Test on mobile, then switch existing URLs only after all tests pass, with rollback ready.

## Important existing-system findings
- The public main-branch index.html and hub.html redirect to a separate chatgpt.site app. That app's backend and records must be audited before replacement.
- The older static site README describes localStorage-only fallback, which cannot reliably sync customer orders across devices.
- The current repo is public. It is not a suitable location for owner-only customer records or server credentials.
