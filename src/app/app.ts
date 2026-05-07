
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormControl, FormGroup, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { GeminiService, SubjectBreakdown, Quiz } from '../services/gemini.service';
import { AuthService, SavedTopic } from '../services/auth.service';
import { animate, stagger } from 'motion';

type ComponentState = {
  status: 'idle' | 'loading' | 'success' | 'error' | 'quiz-loading' | 'quiz-active' | 'quiz-finished';
  data?: SubjectBreakdown;
  error?: string;
  isSaved?: boolean;
};

type View = 'main' | 'login' | 'signup' | 'profile';

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrls: ['./app.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule],
  host: {
    class: 'block'
  }
})
export class App implements OnInit {
  private geminiService = inject(GeminiService);
  authService = inject(AuthService);

  // View state
  currentView = signal<View>('main');

  // Forms
  crunchForm = new FormGroup({
    topic: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    age: new FormControl(12, { nonNullable: true, validators: [Validators.required, Validators.min(5), Validators.max(95)] }),
    difficulty: new FormControl<'Easy' | 'Medium' | 'Hard'>('Medium', { nonNullable: true })
  });

  authForm = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] })
  });

  // Core app state
  state = signal<ComponentState>({ status: 'idle' });
  shareState = signal<'idle' | 'copied'>('idle');

  // Quiz state
  quiz = signal<Quiz | null>(null);
  currentQuestionIndex = signal(0);
  score = signal(0);
  selectedAnswer = signal<string | null>(null);

  // Auth/View feedback
  authError = signal<string | null>(null);

  // Profile state
  expandedTopicIndex = signal<number | null>(null);

  // Computed properties
  currentQuestion = computed(() => this.quiz()?.questions[this.currentQuestionIndex()] ?? null);
  currentUser = this.authService.currentUser;

  hasSavedScoreForCurrentTopic = computed(() => {
    const user = this.currentUser();
    if (!user) return false;
    const currentTopicName = this.crunchForm.controls.topic.value;
    const savedTopic = user.savedTopics.find(t => t.topic.toLowerCase() === currentTopicName.toLowerCase());
    return !!savedTopic?.quizScore;
  });

  Array = Array;

  ngOnInit(): void {
    // Check on initial load
    this.handleInitialUrlShare();
    
    // Also listen for hash changes if the user navigates while the app is open
    window.addEventListener('hashchange', () => this.handleInitialUrlShare());
  }

  private handleInitialUrlShare(): void {
    try {
      const hash = window.location.hash;
      console.log('Checking for shared content in hash:', hash);
      
      if (hash.startsWith('#share?')) {
        const params = new URLSearchParams(hash.substring(7));
        const topic = params.get('topic');
        const age = params.get('age');
        const difficulty = params.get('difficulty') as 'Easy' | 'Medium' | 'Hard' | null;

        if (topic && age && difficulty) {
          console.log('Shared content found! Auto-crunching:', { topic, age, difficulty });
          this.crunchForm.patchValue({
            topic,
            age: parseInt(age, 10),
            difficulty
          });
          
          // Use a small timeout to ensure the UI has transitioned or is ready
          setTimeout(() => {
            this.handleSubmit();
          }, 100);
          
          // Clean up the URL hash without reloading
          history.replaceState(null, '', window.location.pathname);
        }
      }
    } catch (e) {
      console.error("Could not parse share URL", e);
    }
  }

  async handleSubmit(): Promise<void> {
    if (this.crunchForm.invalid) {
      this.state.set({ status: 'error', error: 'Please enter a valid topic and age.' });
      return;
    }
    
    const { topic, age, difficulty } = this.crunchForm.getRawValue();
    this.state.set({ status: 'loading' });

    try {
      const result = await this.geminiService.getSubjectBreakdown(topic, age, difficulty);
      this.state.set({ status: 'success', data: result, isSaved: false });
      
      // Animate entry
      setTimeout(() => {
        const elements = document.querySelectorAll('.animate-item');
        if (elements.length) {
          animate(
            elements,
            { opacity: [0, 1], y: [20, 0] },
            { delay: stagger(0.1), duration: 0.6, ease: "easeOut" }
          );
        }
      }, 0);
    } catch (error) {
      this.handleError(error, 'Could not process the topic.');
    }
  }
  
  async startQuiz(): Promise<void> {
    this.state.set({ status: 'quiz-loading' });
    this.resetQuizState();

    const { topic, age, difficulty } = this.crunchForm.getRawValue();

    try {
      const result = await this.geminiService.getQuizForTopic(topic, age, difficulty);
      
      if (!result.questions || result.questions.length === 0) throw new Error("The generated quiz has no questions.");

      this.quiz.set(result);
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
    this.crunchForm.reset({
      topic: '',
      age: 12,
      difficulty: 'Medium'
    });
    this.state.set({ status: 'idle' });
    this.quiz.set(null);
    this.resetQuizState();
  }

  showView(view: View): void {
    this.authError.set(null);
    this.authForm.reset();
    this.currentView.set(view);
    if (view === 'main' && this.state().status !== 'success') this.reset();
  }

  handleLogin(): void {
    if (this.authForm.invalid) return;
    const { username, password } = this.authForm.getRawValue();
    const success = this.authService.login(username, password);
    if (success) {
      this.showView('main');
    } else {
      this.authError.set('Invalid username or password.');
    }
  }

  handleSignup(): void {
    if (this.authForm.invalid) return;
    const { username, password } = this.authForm.getRawValue();
    const success = this.authService.signup(username, password);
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

  saveCurrentTopic(): void {
    const currentState = this.state();
    if (currentState.status === 'success' && currentState.data) {
      const { topic, age, difficulty } = this.crunchForm.getRawValue();
      const topicToSave: SavedTopic = {
        topic,
        age,
        difficulty,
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
        const { topic, age, difficulty } = this.crunchForm.getRawValue();
        const topicToSave: SavedTopic = {
            topic,
            age,
            difficulty,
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
    const { topic, age, difficulty } = this.crunchForm.getRawValue();
    const shareUrl = `${window.location.origin}${window.location.pathname}#share?topic=${encodeURIComponent(topic)}&age=${age}&difficulty=${difficulty}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `Concept Cruncher: ${topic}`,
          text: `Check out this explanation of "${topic}" simplified for a ${age}-year-old.`,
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

  private resetQuizState(): void {
    this.score.set(0);
    this.currentQuestionIndex.set(0);
    this.selectedAnswer.set(null);
  }

  private handleError(error: unknown, contextMessage: string): void {
    console.error('Error:', error);
    this.state.set({ status: 'error', error: `Cruncher encountered a hiccup. ${contextMessage}` });
  }
}

