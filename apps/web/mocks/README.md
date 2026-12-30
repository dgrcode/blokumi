# Mocks for third-party services

The Maestro flows run against a backend that calls no real third-party service. Start both apps in mock mode:

```sh
bin/web dev:maestro      # MOCK_SERVICES=true: replay the cassettes
bin/mobile dev:maestro   # EXPO_PUBLIC_MOCK_SERVICES=true, with adb reverse as in dev
```

Mock mode is a flag of the normal web app, not a separate server. Stop `bin/web dev` before you start `bin/web dev:maestro`: both use port 3000 and the same build folder.

Mock mode works only when `RUNTIME_ENV` is `development`. In mock mode, each app sends the calls to a mocked host to `<backend>/api/mocks/<host>/<path>`, and a call to any other external host fails. The web app does this in the undici global dispatcher, which Node's `fetch` uses for every request. The mobile app does it in the global `fetch`. Langfuse tracing is off, and R2 uploads fail, so a parse with a photo stores no photo.

| Host                                                  | Mock                                              |
| ----------------------------------------------------- | ------------------------------------------------- |
| `openrouter.ai` (parse and decisions)                 | cassettes                                         |
| `world.openfoodfacts.org`, `search.openfoodfacts.org` | cassettes                                         |
| `api.resend.com`                                      | keeps the last email for each recipient in memory |
| `*.posthog.com`                                       | always 200                                        |

## Cassettes

A cassette is a saved answer of a real service, in `cassettes/<host>/<kind>/<slug of the key>.json`. One field of the request selects it:

| Kind                              | Key                                  |
| --------------------------------- | ------------------------------------ |
| `openrouter.ai/parse`             | the meal text                        |
| `openrouter.ai/decisions`         | `<saved product> \| <found product>` |
| `world.openfoodfacts.org/product` | the barcode                          |
| `search.openfoodfacts.org/search` | the search text                      |

To record new cassettes, start the web app with `bin/web dev:maestro:record` and do the steps in the app. Each call goes to the real service, and its answer replaces the cassette. Check in the cassettes.

In replay mode, a call without a cassette gets a 404. The server log names the key and the file.

## Emails

`GET /api/mocks/api.resend.com/emails?to=<address>` returns the last email to that address, with the URLs in it in `links`. A flow reads the verification link from there.
