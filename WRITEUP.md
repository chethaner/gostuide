# Creative Studio — Product Engineering Write-up

## Version 1
- Creative chat with starter prompts and in-thread media.
- fal Agent SDK integration: progress, follow-up messages, clarifications, approvals and recovery.
- Explicit provider selection with a free image-only fallback.
- Input validation, error handling and free-provider rate limiting.

## Version 2
1. Saved conversations — return to previous creative work.
2. Reference image uploads — edit existing assets.
3. Verified video workflow — create motion content.
4. Model and cost controls — allow informed generation choices.
5. Authentication — support secure multi-user access.

## Problem and product decisions
Users should be able to describe a creative idea naturally without learning complicated generation tools. I prioritized a focused chat experience, starter prompts and results displayed in the conversation. I chose image generation first to deliver the simplest useful workflow within the assignment time budget.

## Technical approach and trade-offs
I used JavaScript, Node.js and Express, with the fal Agent SDK as the primary integration. API credentials remain on the server. During testing, my fal account returned a 403 access error and did not expose the required AGENT permission preset. I retained the fal integration and added an explicitly selectable Pollinations Classic fallback rather than abandoning the original architecture or silently switching providers. The fallback performs text-to-image generation only.

## Verification and learnings
I verified the local server, chat interface, graceful fal access-error handling, and real fallback image generation displayed within the app. Real fal generation and agent interactions still need an AGENT-enabled account to verify. I learned how to connect a frontend to multiple backend providers, manage API credentials and handle external service failures transparently.