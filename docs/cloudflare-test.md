# Cloudflare test copy

This branch (`cloudflare-test`) builds the test copy of the art site on Cloudflare Workers
(Worker `deona-hawaii-art-test`, free workers.dev address). It is not the live site.

- Build: `npx opennextjs-cloudflare build`
- Deploy: `npx opennextjs-cloudflare deploy`
- Uploads use Workers KV (`ART_KV`) instead of Vercel Blob.
- Live payment and database secrets are not set on the test copy.

Do not merge into `main`.
