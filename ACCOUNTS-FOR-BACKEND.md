# Accounts: note for the backend team

The front end now has student accounts and a Saved page. **For now they are stored in the
browser only** (`auth.js`), because the backend has no accounts yet. No backend code was changed.

When you are ready to move accounts to the server, nothing in the pages has to change.
Only the insides of `window.HubAuth` and `window.HubSaved` in `auth.js` get swapped for
`HubAPI` calls. Every function already returns a Promise, like a server call.

## What the front end expects

| Front end call | Suggested endpoint | Notes |
|---|---|---|
| `HubAuth.signUp({email, matric, displayName, password, confirm})` | `POST /api/auth/signup` | Email must end in `mtu.edu.ng`. Email and matric unique. Hash with argon2 or bcrypt. |
| `HubAuth.logIn(emailOrMatric, password)` | `POST /api/auth/login` | Same error for "no such user" and "wrong password". Limit attempts. |
| `HubAuth.logOut()` | `POST /api/auth/logout` | |
| `HubAuth.current()` | `GET /api/me` | Returns `{id, email, matric, displayName, created}` |
| `HubAuth.updateDisplayName(name)` | `PATCH /api/me` | |
| `HubAuth.changePassword(old, new, confirm)` | `POST /api/me/password` | |
| `HubAuth.deleteAccount(password)` | `DELETE /api/me` | |
| `HubSaved.list(kind)` | `GET /api/me/saved?kind=` | Item: `{kind, id, title, subtitle, url, savedAt}` |
| `HubSaved.save(item)` | `PUT /api/me/saved/{kind}/{id}` | kinds: `pq`, `course`, `book`, `site`, `post` |
| `HubSaved.remove(kind, id)` | `DELETE /api/me/saved/{kind}/{id}` | |

Please use an **HttpOnly, Secure, SameSite=Lax session cookie**, not a token in localStorage,
and add `allow_credentials=True` to CORS with the exact site origins.

Display names are what other students see. Email and matric number must never appear in any
public response (posts, replies). Reserved names (admin, moderator, MTU, support...) are blocked
in `auth.js` and should be blocked on the server too.

When posting while logged in, the server should set `author` from the account instead of
trusting the name the browser sends.

## Separate issue: rate limit

`RATE_LIMIT_WRITES_PER_MIN=10` is counted per IP address. On campus Wi-Fi many students share
one IP, so the whole campus would share 10 posts/replies/"Helpful" clicks a minute. Please raise it
or count per client id or per account.
