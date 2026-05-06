
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GeminiService, SubjectBreakdown, Quiz } from './services/gemini.service';
import { AuthService, SavedTopic } from './services/auth.service';

type ComponentState = {
  status: 'idle' | 'loading' | 'success' | 'error' | 'quiz-loading' | 'quiz-active' | 'quiz-finished';
  data?: SubjectBreakdown;
  error?: string;
  isSaved?: boolean;
};

type View = 'main' | 'login' | 'signup' | 'profile';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule]
})
export class AppComponent implements OnInit {
  private geminiService = inject(GeminiService);
  authService = inject(AuthService);

  // View state
  currentView = signal<View>('main');

  // Core app state
  topic = signal('');
  age = signal(12);
  difficulty = signal<'Easy' | 'Medium' | 'Hard'>('Medium');
  state = signal<ComponentState>({ status: 'idle' });
  shareState = signal<'idle' | 'copied'>('idle');

  // Quiz state
  quiz = signal<Quiz | null>(null);
  currentQuestionIndex = signal(0);
  score = signal(0);
  selectedAnswer = signal<string | null>(null);

  // Auth form state
  authUsername = signal('');
  authPassword = signal('');
  authError = signal<string | null>(null);

  // Profile state
  expandedTopicIndex = signal<number | null>(null);

  // Computed properties
  currentQuestion = computed(() => this.quiz()?.questions[this.currentQuestionIndex()] ?? null);
  currentUser = this.authService.currentUser;

  hasSavedScoreForCurrentTopic = computed(() => {
    const user = this.currentUser();
    if (!user) return false;
    const currentTopicName = this.topic();
    const savedTopic = user.savedTopics.find(t => t.topic.toLowerCase() === currentTopicName.toLowerCase());
    return !!savedTopic?.quizScore;
  });

  // For the template to use Array constructor
  Array = Array;

  ngOnInit(): void {
    this.handleInitialUrlShare();
  }

  private handleInitialUrlShare(): void {
    try {
      const hash = window.location.hash;
      if (hash.startsWith('#share?')) {
        const params = new URLSearchParams(hash.substring(7)); // Remove #share?
        const topic = params.get('topic');
        const age = params.get('age');
        const difficulty = params.get('difficulty') as 'Easy' | 'Medium' | 'Hard' | null;

        if (topic && age && difficulty) {
          this.topic.set(topic);
          this.age.set(parseInt(age, 10));
          this.difficulty.set(difficulty);
          this.handleSubmit();
          
          // Clean the URL
          history.replaceState(null, '', ' ');
        }
      }
    } catch (e) {
      console.error("Could not parse share URL", e);
    }
  }

  async handleSubmit(): Promise<void> {
    if (!this.topic().trim()) {
      this.state.set({ status: 'error', error: 'Please enter a topic.' });
      return;
    }
    this.state.set({ status: 'loading' });

    try {
      const resultText = await this.geminiService.getSubjectBreakdown(this.topic(), this.age(), this.difficulty());
      const sanitizedJson = resultText.replace(/^```json\s*|```\s*$/g, '');
      const parsedResult: SubjectBreakdown = JSON.parse(sanitizedJson);
      this.state.set({ status: 'success', data: parsedResult, isSaved: false });
    } catch (error) {
      this.handleError(error, 'Could not process the topic.');
    }
  }
  
  async startQuiz(): Promise<void> {
    this.state.set({ status: 'quiz-loading' });
    this.resetQuizState();

    try {
      const resultText = await this.geminiService.getQuizForTopic(this.topic(), this.age(), this.difficulty());
      const sanitizedJson = resultText.replace(/^```json\s*|```\s*$/g, '');
      const parsedResult: Quiz = JSON.parse(sanitizedJson);
      
      if (!parsedResult.questions || parsedResult.questions.length === 0) throw new Error("The generated quiz has no questions.");

      this.quiz.set(parsedResult);
      this.state.set({ status: 'quiz-active' });
    } catch (error) {
      this.handleError(error, 'Could not generate a quiz for this topic.');
      this.state.update(s => ({ ...s, status: 'success' }));
    }
  }

  handleAnswer(selectedOption: string): void {
    if (this.selectedAnswer() !== null) return;
    this.selectedAnswer.set(selectedOption);
    if (selectedOption === this.currentQuestion()?.correctAnswer) {
      this.score.update(s => s + 1);
    }
  }

  nextQuestion(): void {
    if (this.currentQuestionIndex() < (this.quiz()?.questions.length ?? 0) - 1) {
      this.currentQuestionIndex.update(i => i + 1);
      this.selectedAnswer.set(null);
    } else {
      this.state.set({ status: 'quiz-finished' });
    }
  }

  restartQuiz(): void {
    this.resetQuizState();
    this.state.set({ status: 'quiz-active' });
  }

  reset(): void {
    this.topic.set('');
    this.age.set(12);
    this.difficulty.set('Medium');
    this.state.set({ status: 'idle' });
    this.quiz.set(null);
    this.resetQuizState();
  }

  // --- Auth Methods ---
  showView(view: View): void {
    this.authError.set(null);
    this.authUsername.set('');
    this.authPassword.set('');
    this.currentView.set(view);
    if (view === 'main') this.reset();
  }

  handleLogin(): void {
    const success = this.authService.login(this.authUsername(), this.authPassword());
    if (success) {
      this.showView('main');
    } else {
      this.authError.set('Invalid username or password.');
    }
  }

  handleSignup(): void {
    const success = this.authService.signup(this.authUsername(), this.authPassword());
    if (success) {
      this.showView('main');
    } else {
      this.authError.set('Username already taken.');
    }
  }

  handleLogout(): void {
    this.authService.logout();
    this.showView('main');
  }

  // --- Topic Saving & Profile Methods ---
  saveCurrentTopic(): void {
    const currentState = this.state();
    if (currentState.status === 'success' && currentState.data) {
      const topicToSave: SavedTopic = {
        topic: this.topic(),
        age: this.age(),
        difficulty: this.difficulty(),
        breakdown: currentState.data,
        notes: '',
        completed: false
      };
      this.authService.saveTopic(topicToSave);
      this.state.update(s => ({...s, isSaved: true }));
    }
  }

  saveTopicAndScore(): void {
    const currentState = this.state();
    const currentQuiz = this.quiz();

    if (currentState.data && currentQuiz) {
        const topicToSave: SavedTopic = {
            topic: this.topic(),
            age: this.age(),
            difficulty: this.difficulty(),
            breakdown: currentState.data,
            notes: '',
            completed: false,
            quizScore: `${this.score()}/${currentQuiz.questions.length}`
        };
        this.authService.saveTopic(topicToSave);
        this.state.update(s => ({...s, isSaved: true }));
    }
  }
  
  toggleTopic(index: number): void {
    this.expandedTopicIndex.update(current => current === index ? null : index);
  }

  updateTopicNote(index: number, notes: string): void {
    this.authService.updateSavedTopic(index, { notes });
  }

  updateTopicCompletion(index: number, completed: boolean): void {
    this.authService.updateSavedTopic(index, { completed });
  }

  async handleShare(): Promise<void> {
    const shareUrl = `${window.location.origin}${window.location.pathname}#share?topic=${encodeURIComponent(this.topic())}&age=${this.age()}&difficulty=${this.difficulty()}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `Concept Cruncher: ${this.topic()}`,
          text: `Check out this explanation of "${this.topic()}" simplified for a ${this.age()}-year-old.`,
          url: shareUrl,
        });
      } catch (error) {
        console.error('Error sharing:', error);
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareUrl);
        this.shareState.set('copied');
        setTimeout(() => this.shareState.set('idle'), 2000);
      } catch (error) {
        console.error('Error copying to clipboard:', error);
      }
    }
  }

  // --- Private Helpers ---
  private resetQuizState(): void {
    this.score.set(0);
    this.currentQuestionIndex.set(0);
    this.selectedAnswer.set(null);
  }

  private handleError(error: unknown, contextMessage: string): void {
    console.error('Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
    this.state.set({ status: 'error', error: `Sorry, something went wrong. ${contextMessage} Details: ${errorMessage}` });
  }
}
