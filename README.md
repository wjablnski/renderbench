# renderbench

An open-source benchmark that compares Next.js rendering strategies (CSR, SSR, SSG, ISR, RSC streaming, PPR) for
performance. It builds one test shop per strategy with identical UI, measures it in a controlled, containerised browser
under throttled network and CPU, and reports Core Web Vitals with sound statistics. It is the research instrument of a
master's thesis on rendering strategies in Next.js.

> Status: early development. Specifications live in [`specs/`](specs/); the project rules are in
> [`specs/constitution.md`](specs/constitution.md).

## Prerequisites

- Node.js 26.14.0 (see [`.nvmrc`](.nvmrc))
- pnpm — install once with `npm install -g pnpm`; the repository pins the exact version in `package.json`
  and pnpm switches to it automatically

## Setup

```sh
pnpm install
```

## Commands

| Command          | What it does                                |
| ---------------- | ------------------------------------------- |
| `pnpm lint`      | Lint and check formatting (Biome)           |
| `pnpm format`    | Apply formatting and safe fixes (Biome)     |
| `pnpm typecheck` | Typecheck all packages (TypeScript, strict) |
| `pnpm test`      | Run all unit tests (Vitest)                 |
| `pnpm build`     | Build all packages that have a build step   |

## Test shop

The system under test is a small shop rendered with six strategies from the same components
([spec](specs/002-test-shop/requirements.md)):

```sh
pnpm build   # builds both shops; the mock API runs in-process to prerender pages
pnpm start   # mock API :4000, test shop :3000, PPR shop :3001
```

| Strategy      | URL                                 |
| ------------- | ----------------------------------- |
| CSR           | http://localhost:3000/csr           |
| SSR           | http://localhost:3000/ssr           |
| SSG           | http://localhost:3000/ssg           |
| ISR           | http://localhost:3000/isr           |
| RSC streaming | http://localhost:3000/rsc-streaming |
| PPR           | http://localhost:3001/ppr           |

Set the mock API's response latency (applies to every data request, no jitter):

```sh
curl -X PUT -d '{"latencyMs":300}' http://localhost:4000/__control
```

## License

[MIT](LICENSE)
