# Customer Qwen Worker

The deployed Worker powers the storefront's public assistant endpoint `/web`.

- Public browser origins are limited to the legacy Pages origin, `dolma.cc`, `www.dolma.cc`, and the exact React preview origin.
- AI binding: `AI`.
- Usage database: `dolma-customer-ai-dev-usage`.
- The `INTERNAL_KEY` and `TEST_KEY` bindings are Cloudflare secrets. Do not commit their values or replace them during a code-only deployment.
- Keep the public endpoint rate limits and daily neuron quota in place.
