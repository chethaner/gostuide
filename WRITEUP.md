# Creative Studio — Product Engineering Write-up

## User problem
Creating or editing an image often means switching tools, learning model settings, and losing track of results. I wanted to make the experience conversational: describe an idea, review the agent's plan, receive an image, and refine or download it from the same workspace.

## Version 1 — what I chose and why
- **Fal Agent chat:** users describe a creative goal in ordinary language rather than fill in technical forms.
- **Progress, clarification and approval controls:** users can see what the agent is doing and respond when a decision is required.
- **Image upload and editing:** users can reference their own image or refine an existing result.
- **Media and downloads:** results appear in the conversation and can be saved locally.
- **Error handling and reconnection:** interrupted tasks and provider refusals are surfaced rather than hidden.
- **Protected reviewer access:** credentials stay server-side and new generation requests have a basic rate limit.

## Version 2 — what comes next
1. Persistent conversation history, so users can resume previous creative work.
2. Upload optimization, to improve performance on slower connections.
3. Video generation, once the required model access is available.
4. Model and budget controls, to give users more control over cost and output.
5. Multi-user authentication, to isolate user data and sessions.

## Trade-offs and what I learned
I prioritized the complete image creation and editing flow over a larger feature list. Initially, fal account access was blocked, so I implemented a clearly labeled free-image fallback while keeping the Agent SDK integration. After receiving the restricted test key, I verified real image generation, upload, approval, editing and downloads using fal. Video was deferred because the key supports image models.

I learned how to process streamed agent responses, pass a reference image to a model, preserve backend credentials, and distinguish a completed generation from an earlier agent message. I also encountered content-screen refusals and slow uploads, which reinforced the importance of transparent errors and practical performance improvements.