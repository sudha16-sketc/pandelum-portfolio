# PENDULUM

A configurable interactive pendulum hero built with Next.js, React, TypeScript and Three.js.

## Requirements

- Node.js 20.9 or newer (Node.js 22+ recommended for Next.js 16)
- npm

## Install and run

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Build

```bash
npm run build
npm start
```

## Customize

Edit `src/data/site.ts` to change the brand, questions, answer, links, colours, font, speed, tile size and logo. The eight presets are in `src/data/demos.ts`; headline font definitions are in `src/data/fonts.ts`.

The tile accepts a transparent PNG/SVG logo URL. For a production site, place your logo in `public/` and use a root-relative path such as `/logo.svg`.

## Notes on this reconstruction

The supplied source text ended partway through `src/lib/pendulum/engine.js`. The remaining engine, CSS and React components in this project are reconstructed from the supplied specification, not recovered from the original paid source. The supplied configuration values, demo copy, palette values, font declarations and asset base URL have been retained where provided. This project does not include the separate plain-HTML or Shopify implementations because their source was not present in the supplied material.
