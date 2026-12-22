# Spot

A video production studio web app that takes a business from brand onboarding to a packaged video plan.

**Live demo:** https://spot-showcase.vercel.app (runs on a small AI budget, so it may stop responding once that is used up)

## Features

- Brand onboarding from uploaded media and a website URL
- Workspace for multiple businesses, each with its own video chats
- Pipeline: research, ideas, scripts, visuals, package
- Optional OpenClaw integration for notifications and commands

## Stack

React, TypeScript, Vite, Tailwind CSS, Express and AI models through Vercel AI Gateway or OpenRouter.

## Run it

```bash
npm install
cp .env.example .env   # set AI_GATEWAY_API_KEY (or OPENROUTER_API_KEY)
npm run dev
```

Then open http://localhost:3005. Needs Node.js 20.19 or newer.
