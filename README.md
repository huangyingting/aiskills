# AI Skill Tree 2027 (Next.js + GitHub Pages)

Interactive radial map of 17 AI disciplines, 76 skills, 33,480+ free learning resources, and an orbital AI tools atlas built with Next.js App Router (`output: 'export'`) and deployed on GitHub Pages.

## Local Development

```bash
npm install
npm run dev
```

## Static Export Build

```bash
NEXT_PUBLIC_BASE_PATH=/aiskills npm run build
```

## Deployment

Pushes to `main` automatically build the static Next.js export and deploy it via `.github/workflows/deploy.yml` to GitHub Pages.
