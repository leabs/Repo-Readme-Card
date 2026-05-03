# Repo Readme Card

A static prototype for generating polished GitHub repository cards that can be embedded in README files.

Open `index.html` in a browser, paste a public GitHub repository URL or `owner/repo`, and generate a preview plus README snippet.

Theme options include Midnight, Porcelain, Forest, Ocean, Sunset, Ember, Coral, Apricot, Rose Gold, Copper, Dusk, Ruby, Mono, and Terminal.

The sparkline is generated from recent public stargazer timestamps when GitHub exposes them. If that is unavailable, it falls back to recent commit activity, then to a deterministic repo-specific curve so each repository still gets a distinct card.

The current snippet uses a placeholder render URL:

```md
https://repo-card.example/render
```

That keeps the prototype frontend-only. A production version would add an image rendering API that turns the same query parameters into a PNG or SVG card.

## Deploying on Vercel

The project is ready for Vercel as a static site. Deploy it by pushing this folder to a GitHub repository, then importing that repository in Vercel as a new project. Use the default project root and no framework preset.

You can also deploy from the CLI:

```sh
pnpm i -g vercel
vercel
vercel --prod
```
