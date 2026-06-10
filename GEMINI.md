# concept-cruncher (Concept Cruncher)

An educational application that simplifies complex topics for learners of any age.

## Project Overview
Concept Cruncher takes a subject and a target age as input and provides a tailored explanation, a helpful analogy, and a complexity rating. It aims to make any topic accessible to anyone.

## Tech Stack
- **Frontend:** Angular
- **Language:** TypeScript
- **AI Integration:** Gemini API (managed via `src/services/gemini.service.ts`)
- **Styling:** CSS

## Core Workflows
- **Topic Simplification:** Processing complex subjects into age-appropriate explanations.
- **Analogy Generation:** Creating relatable analogies to aid understanding.
- **Complexity Assessment:** Rating the inherent difficulty of a topic.

## Architecture
- `src/app/`: Contains the Angular components and application logic.
- `src/services/`: Houses the Gemini service for AI-driven simplifications.
