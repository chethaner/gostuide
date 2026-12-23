# Creative Studio
A conversational creative workspace for AI-generated images.

## Version 1
- Creative chat interface and starter prompts.
- fal Agent SDK integration with streamed progress, media, follow-up conversations, questions, approvals and recovery.
- Explicit provider selection: fal Agent (primary) or Pollinations Classic (free image-only fallback).
- Real fallback image generation and graceful error handling.

## Version 2 (priority order)
1. Persistent conversation history — resume previous projects and generations.
2. Reference image uploads — edit existing creative assets.
3. Verified video generation — support motion content.
4. Model and cost controls — help users control quality and spending.
5. Authentication — enable secure multi-user access.

## Setup
1. Install Node.js 22.22 or later.
2. Run `npm ci`.
3. Copy `.env.example` to `.env`.
4. Set `FAL_KEY` to a valid fal API key with the AGENT preset and available credits. The free fallback does not require this key.
5. Run `npm start`.
6. Open http://127.0.0.1:3000.

## Architecture
Browser → Express backend → selected provider → results in chat.
Fal uses the Agent SDK. Pollinations Classic uses its public image API and is limited to one request every 45 seconds. API credentials stay on the backend and are excluded from Git.

## Verification Status
The local server and chat interface run successfully. A real image was generated and displayed using Pollinations Classic. The fal integration remains implemented, but live fal generation and agent interactions could not be verified due to a 403 account-access error and unavailable AGENT permission preset. The fallback is image-only and is not a replacement for the required fal Agent SDK.