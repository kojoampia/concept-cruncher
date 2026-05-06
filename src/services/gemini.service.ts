
import { Injectable } from '@angular/core';
import { GoogleGenAI, Type } from '@google/genai';

// This is a placeholder for the API key. In a real application,
// this would be handled securely and not hardcoded.
declare var process: any;

export interface SubjectBreakdown {
  complexityRating: number;
  ratingVerdict: string;
  simpleExplanation: string;
  analogy: string;
  keyPoints: string[];
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
}

export interface Quiz {
  questions: QuizQuestion[];
}

@Injectable({
  providedIn: 'root'
})
export class GeminiService {
  private genAI: GoogleGenAI;

  constructor() {
    // IMPORTANT: This relies on a globally available `process.env.API_KEY`.
    // The Applet environment is responsible for providing this.
    if (typeof process === 'undefined' || !process.env?.API_KEY) {
      console.error("API_KEY environment variable not found.");
      // In a real app, you might want to disable the service or throw a more specific error.
      // For this example, we'll proceed, but API calls will fail.
      this.genAI = {} as GoogleGenAI; // Assign a dummy object to prevent constructor failure
    } else {
       this.genAI = new GoogleGenAI({ apiKey: process.env.API_KEY });
    }
  }

  async getSubjectBreakdown(topic: string, age: number, difficulty: 'Easy' | 'Medium' | 'Hard'): Promise<string> {
    if (!this.genAI.models) {
      throw new Error("Gemini AI client is not initialized. Is the API key missing?");
    }

    const model = 'gemini-2.5-flash';
    const prompt = `Explain the topic of "${topic}" in a way that a ${age}-year-old can easily understand. The explanation should be at a "${difficulty}" difficulty level. Provide a simple explanation, a relatable analogy, and 3-5 key takeaway points. Also, give a complexity rating from 1 to 5, where 1 is very easy and 5 is very difficult for this age and difficulty, along with a short verdict for that rating (e.g., "Easy Peasy", "A Bit Tricky", "Challenging").`;

    const breakdownSchema = {
      type: Type.OBJECT,
      properties: {
        complexityRating: {
          type: Type.INTEGER,
          description: 'A rating from 1 to 5 on how complex this topic is for the specified age.'
        },
        ratingVerdict: {
          type: Type.STRING,
          description: 'A short verdict for the complexity rating, e.g., "Easy Peasy", "A Bit Tricky", "Challenging".'
        },
        simpleExplanation: {
          type: Type.STRING,
          description: 'The main explanation of the topic, simplified for the target age.'
        },
        analogy: {
          type: Type.STRING,
          description: 'A simple, relatable analogy to help understand the concept.'
        },
        keyPoints: {
          type: Type.ARRAY,
          items: {
            type: Type.STRING
          },
          description: 'A list of 3-5 key takeaway points.'
        }
      },
      required: ['complexityRating', 'ratingVerdict', 'simpleExplanation', 'analogy', 'keyPoints']
    };

    try {
      const response = await this.genAI.models.generateContent({
        model: model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: breakdownSchema,
          temperature: 0.5,
        }
      });
      return response.text;
    } catch (error) {
      console.error('Gemini API Error:', error);
      throw new Error('Failed to fetch data from the AI model.');
    }
  }

  async getQuizForTopic(topic: string, age: number, difficulty: 'Easy' | 'Medium' | 'Hard'): Promise<string> {
    if (!this.genAI.models) {
      throw new Error("Gemini AI client is not initialized. Is the API key missing?");
    }
    
    const model = 'gemini-2.5-flash';
    const prompt = `Based on the topic of "${topic}" for a ${age}-year-old, create a multiple-choice quiz with 3 questions to test their understanding. The questions should be at a "${difficulty}" difficulty level. Each question should have 4 options, and one must be the correct answer. The questions should be based on the core concepts of the topic, simplified for that age and difficulty.`;

    const quizSchema = {
      type: Type.OBJECT,
      properties: {
        questions: {
          type: Type.ARRAY,
          description: "An array of 3 quiz questions.",
          items: {
            type: Type.OBJECT,
            properties: {
              question: {
                type: Type.STRING,
                description: "The question text."
              },
              options: {
                type: Type.ARRAY,
                description: "An array of 4 possible answers (strings).",
                items: { type: Type.STRING }
              },
              correctAnswer: {
                type: Type.STRING,
                description: "The correct answer, which must exactly match one of the strings in the 'options' array."
              }
            },
            required: ["question", "options", "correctAnswer"]
          }
        }
      },
      required: ["questions"]
    };

    try {
      const response = await this.genAI.models.generateContent({
        model: model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: quizSchema,
          temperature: 0.7,
        }
      });
      return response.text;
    } catch (error) {
      console.error('Gemini API Error during quiz generation:', error);
      throw new Error('Failed to generate quiz from the AI model.');
    }
  }
}
