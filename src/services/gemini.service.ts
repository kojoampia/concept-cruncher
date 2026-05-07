
import { Injectable } from '@angular/core';
import { GoogleGenAI, Type } from '@google/genai';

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
  private ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

  async getSubjectBreakdown(topic: string, age: number, difficulty: 'Easy' | 'Medium' | 'Hard'): Promise<SubjectBreakdown> {
    const model = 'gemini-3-flash-preview';
    const systemInstruction = `You are an expert educator who specializes in simplifying complex concepts for different age groups. 
Your goal is to provide a breakdown that is 100% accurate but perfectly tailored to the learner's intellectual level.`;

    const prompt = `Topic: "${topic}"
Target Age: ${age} years old
Difficulty Level: ${difficulty}

Tasks:
1. Provide a "complexityRating" (1-5) for this topic relative to the target age.
2. Provide a "ratingVerdict" (short punchy phrase like "Easy Peasy", "Mind-Bending", etc.).
3. Provide a "simpleExplanation" (1-3 paragraphs) avoiding jargon unless explained.
4. Provide a relatable "analogy" (starting with "It's like...").
5. Provide exactly 3-5 "keyPoints" as takeaway bullets.

Return ONLY JSON.`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        complexityRating: { type: Type.INTEGER },
        ratingVerdict: { type: Type.STRING },
        simpleExplanation: { type: Type.STRING },
        analogy: { type: Type.STRING },
        keyPoints: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      },
      required: ['complexityRating', 'ratingVerdict', 'simpleExplanation', 'analogy', 'keyPoints']
    };

    try {
      const response = await this.ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
          temperature: 0.7,
        }
      });

      return JSON.parse(response.text);
    } catch (error) {
      console.error('Gemini API Error:', error);
      throw new Error('Cruncher could not process this concept. Please try again.');
    }
  }

  async getQuizForTopic(topic: string, age: number, difficulty: 'Easy' | 'Medium' | 'Hard'): Promise<Quiz> {
    const model = 'gemini-3-flash-preview';
    const systemInstruction = `You are a quiz master. Create a fun, engaging, and educational quiz for a ${age}-year-old about "${topic}".`;

    const prompt = `Create a 3-question multiple choice quiz for a ${age}-year-old on the topic: "${topic}". Difficulty should be ${difficulty}.
Return ONLY JSON.`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        questions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              correctAnswer: { type: Type.STRING }
            },
            required: ["question", "options", "correctAnswer"]
          }
        }
      },
      required: ["questions"]
    };

    try {
      const response = await this.ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
          temperature: 0.7,
        }
      });

      return JSON.parse(response.text);
    } catch (error) {
      console.error('Gemini API Error (Quiz):', error);
      throw new Error('Failed to generate a quiz. Try crunching the topic again.');
    }
  }
}

