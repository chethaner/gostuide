# Creative Studio

A conversational AI creative workspace using the fal Agent SDK.

## Version 1
- Chat interface with creative starter prompts
- Image generation through the fal Agent SDK
- Real agent progress and media display
- Follow-up prompts in the same conversation
- Agent clarification and approval controls
- Error handling and task reconnection

## Version 2 (priority order)
1. Saved conversations and generations — resume ideas later.
2. Reference image and video uploads — edit existing creative assets.
3. Verified video-generation workflow — support motion content.
4. Model and cost controls — give users more creative and budget flexibility.
5. Authentication — support secure multi-user access.

## Setup
1. Install Node.js 22.22 or later.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Set `FAL_KEY` to a valid fal key with the AGENT preset and available credits.
5. Run `npm start`.
6. Open http://127.0.0.1:3000.

## Architecture
Browser → Express backend → fal Agent SDK → generated media and progress → chat interface.

The API key is stored only on the backend and excluded from Git. The application currently runs locally.

## Verification Status
Local server, chat submission and account-error handling have been verified. Real media generation, agent clarification, approvals, refinement, and recovery still require end-to-end testing with valid fal access.