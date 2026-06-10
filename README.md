# Concept Cruncher

An educational application that simplifies complex topics for learners of any age. Concept Cruncher takes a subject and a target age as input and provides a tailored explanation, a helpful analogy, and a complexity rating. It aims to make any topic accessible to anyone.

## Features

- **Topic Simplification:** Processing complex subjects into age-appropriate explanations.
- **Analogy Generation:** Creating relatable analogies to aid understanding.
- **Complexity Assessment:** Rating the inherent difficulty of a topic.

## Tech Stack

- **Frontend:** [Angular](https://angular.io/)
- **AI Integration:** [Gemini API](https://ai.google.dev/) (via `@google/genai`)
- **Styling:** CSS & Tailwind CSS

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/)

### Installation

1. Clone the repository.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up your API key:
   Create a `.env.local` file and add your Gemini API key:
   ```env
   GEMINI_API_KEY=your_api_key_here
   ```

### Running the App

Start the development server:
```bash
npm run dev
```

The application will be available at `http://localhost:4200` (or the port indicated by the CLI).

## Project Structure

- `src/app/`: Angular components and application logic.
- `src/services/`: Services for AI integration (Gemini) and authentication.
- `src/styles.css`: Global styles.
- `GEMINI.md`: Project-specific instructions and architecture overview.
