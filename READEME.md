# Creative Studio

A chat-based AI image-generation web app designed to help users turn creative ideas into visual content.

## Tech Stack
- HTML, CSS and JavaScript
- Node.js and Express
- fal Agent SDK (@fal-ai/client)

## How to Run
1. Install Node.js 22.22 or later.
2. Run npm install in the project directory.
3. Copy .env.example to .env.
4. Set FAL_KEY to a fal API key with the AGENT preset.
5. Run npm start.
6. Open http://127.0.0.1:3000 in your browser.

## How It Works
The browser submits a text prompt to the Express backend.
The backend uses the fal Agent SDK to generate images and streams progress to the browser. Image results appear in the chat.

## V1 Features
- Text prompt and chat interface
- Agent SDK integration
- Live status updates
- Image output in chat
- Basic validation and error handling

## V2 Improvements
- Video generation
- Reference image uploads
- Conversation history
- Handling agent questions and approvals
- Improved recovery and cost controls

## Current Testing Status
The local server starts successfully. Live image generation has not yet been verified because my fal account has zero credits and the AGENT permission preset is unavailable.

API credentials are stored locally and excluded from Git.