# Creative Studio

A conversational AI creative workspace built with the fal Agent SDK, Express, and JavaScript.

## Version 1 — shipped features
- Conversational image generation through the fal Agent SDK.
- Real task progress and image results.
- Follow-up prompts, agent questions and approval controls.
- Reference image uploads and HTTPS image references.
- Image editing and download controls.
- Task reconnection and graceful error handling.
- Password-protected reviewer access.
- Optional Pollinations free-image fallback, separate from fal.

## Version 2 — priorities
1. Saved conversations and generations — let users resume work later.
2. Upload optimization and thumbnails — improve experience on slow networks.
3. Video generation — expand to motion content when access permits.
4. Explicit model and budget controls — help users manage costs.
5. Multi-user authentication — isolate each user's history and settings.

## Setup
1. Install Node.js 22.22 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Set `FAL_KEY` to a valid fal Agent-enabled key with available credits.
5. Set `REVIEWER_USERNAME` and `REVIEWER_PASSWORD` (at least 16 characters) for protected access.
6. Run `npm start`.
7. Open http://127.0.0.1:3000 and sign in if reviewer credentials are configured.

## Architecture
Browser → Express backend → fal Agent SDK → streamed task snapshots → chat and media cards.

Local image files are uploaded to fal storage before editing. Uploaded and generated media URLs are public by default; do not upload sensitive images. The fal key and reviewer credentials remain on the server, outside Git. Hosted deployments require authentication and should use HTTPS. A five-request-per-hour generation limit applies per server instance.

## Verification
Verified locally: fal image generation, task progress, image display and download, reference upload, approval, real Nano Banana 2.1 image editing, and reviewer login. Some requests were refused by fal's content screen; the app displays the refusal rather than bypassing it. Additional clarification and recovery scenarios remain to be tested. Video is not included in this version because the supplied key provides image-model access.