# Aurion Capitol

A Next.js console for managing LDAP users and Stalwart accounts roles, Cryptpad accounts.

## Getting started

Node.js 20.9 or later is required.

1. Copy `.env.example` to `.env.local` and configure LDAP, Stalwart, and OIDC.
2. Install dependencies with `npm install`.
3. Start the application with `npm run dev`.

LDAP must be reachable over LDAPS. The service account needs permission to add entries under `LDAP_USERS_DN`. New accounts are created as `inetOrgPerson` entries with `uid`, `cn`, `sn`, `givenName`, `userPassword`, and optionally `mail`.

Sign-in uses OIDC Authorization Code with PKCE. Register the exact value of `OIDC_REDIRECT_URI` as the callback URL in Hydra. The ID token must include the login name claim configured by `OIDC_USERNAME_CLAIM` (defaults to `preferred_username`).

### Administrator access

After OIDC sign-in, the username claim must match a Stalwart account's username. Access is granted when the account uses Stalwart's `Admin` role assignment or when its `Custom.roleIds` includes a role whose `description` is `System Administrator` or `Administrator role` (case-insensitive). Stalwart stores the role's display name in `description`. The role check runs at sign-in and on every protected page/API request, so removing the role takes effect on the next request. There is no local username allowlist.

Stalwart must expose the JMAP extension `urn:stalwart:jmap`. The app uses `x:Account/query/get/set` and `x:Role/query/get`; role assignments update the account's `roles` property (`User`, `Admin`, or `Custom`). The API token needs `sysAccountQuery`, `sysAccountGet`, `sysAccountUpdate`, `sysRoleQuery`, and `sysRoleGet` permissions.

### User management

The dashboard combines LDAP users and Stalwart accounts by matching username, email address, or display name, ignoring case. Ambiguous matches are not merged. LDAP users without a Stalwart account remain visible as “Awaiting activation”; role updates are only available for existing Stalwart accounts.

The JMAP `x:Account/set` response may include an `updated` entry whose value is `null`, as allowed by the JMAP set response format. The app checks whether the account ID is present in `updated`, rather than treating that value as a boolean.

### CryptPad users

Set `CRYPTPAD_DATA_DIR` to the absolute path of the CryptPad installation root. The app scans its `data/users` directory and reads each sharded user record's `name` and `edPublic` fields. The application process needs read access to that directory and its record files. It does not read CryptPad's `archive`, `pins`, or blob storage.

Set `CRYPTPAD_DOMAIN` to the public CryptPad hostname without a URL scheme, for example `pad.example.org`. CryptPad users are merged with LDAP/Stalwart accounts by username, ignoring case; CryptPad-only accounts remain visible in the dashboard. For a registered CryptPad user, the Copy key button copies the exact string `[username@CRYPTPAD_DOMAIN/edPublic]`, including square brackets. Invalid records and duplicate usernames are skipped, with aggregate diagnostic counts only.

Deploy the console behind HTTPS. LDAP credentials, the Stalwart API token, and OAuth client secrets must remain server-side. Signed application sessions expire after eight hours.

## Diagnostic logs

OIDC, authorization, LDAP, JMAP, directory merging, and role updates emit structured events with the `[app:diagnostic]` prefix. Events include a `requestId`, operation, event, result, and where applicable duration, HTTP status, or counts. Events with the same `requestId` trace one server request.

Logs intentionally exclude passwords, tokens, cookies, OAuth codes and transaction parameters, identity claims, user identifiers/names/email addresses, LDAP DNs, and LDAP/JMAP request or response bodies.

## Server routes

- `POST /api/ldap/users`: create an LDAP account.
- `GET /api/users`: merge LDAP and Stalwart users and return available roles.
- `GET /api/stalwart/users`: list Stalwart accounts and roles.
- `PATCH /api/stalwart/users/:id`: update an account's role assignment through JMAP.
- `GET /api/auth/login` and `GET /api/auth/callback`: OIDC sign-in.
- `POST /api/auth/logout`: end the local session.

The UI uses Tailwind CSS v4 and the provided color tokens. Dark mode follows the system preference.
