# Creative Studio — Product Decisions

## Version 1
- Chat interface and creative starter prompts
- Image-generation integration using fal Agent SDK
- Agent progress and generated media in the conversation
- Follow-up prompts, clarification and approval controls
- Error handling and task reconnection

## Version 2
1. Saved conversations: let users revisit earlier creative work.
2. Reference uploads: allow editing existing images and videos.
3. Verified video generation: support a wider creative workflow.
4. Model and cost controls: help users balance quality and budget.
5. Authentication: allow secure access by multiple users.

## User Problem
I wanted to help users turn a creative idea into an image without needing to understand individual AI models or complex interfaces.

## Decisions and Trade-offs
I prioritized a conversational workflow in which users describe an idea, follow the agent's progress and refine their results. Starter prompts help new users get started. I chose image generation as the core workflow and deferred uploads and persistent history to avoid expanding the scope unnecessarily.

## Learnings
Building this project helped me understand how frontend requests, backend APIs and external AI services work together. I learned about streaming responses, protecting API keys, and the difference between a new generation and resuming an existing task.

## Verification
The local server, chat submission and graceful API error handling have been verified. Real image generation and advanced agent interactions remain untested due to fal credits and AGENT permission availability.