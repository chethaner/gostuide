# Creative Studio — Product Decisions

## Problem
Creating images using different AI tools can be confusing for someone who only has a creative idea. I wanted to make the process accessible through a single chat interface.

## My Approach
I chose image generation for V1 because it provides a clear, focused user journey: enter a prompt, follow the agent's progress, and view the generated image in the same conversation.

I used Node.js and Express for the backend and the fal Agent SDK for AI generation. I kept the API key on the server so it is not exposed to the browser.

## V1
- Text prompt input and chat interface
- Agent SDK integration
- Streaming progress and image results
- Input validation and error handling

## V2
- Video generation and image uploads
- Conversation history
- Agent questions and approvals
- Better recovery and cost controls

## Learnings
I learned how the frontend communicates with a backend API and how to troubleshoot API permission errors. I also learned why API credentials must remain outside the frontend and GitHub repository.

## Testing
The local Express server starts successfully. End-to-end image generation remains unverified due to fal account credit and permission restrictions.