
import { Injectable, signal } from '@angular/core';
import { SubjectBreakdown } from './gemini.service';

export interface SavedTopic {
  topic: string;
  age: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  breakdown: SubjectBreakdown;
  notes: string;
  completed: boolean;
  quizScore?: string;
}

export interface User {
  username: string;
  passwordHash: string; // In a real app, never store plain text passwords
  savedTopics: SavedTopic[];
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly USERS_KEY = 'concept-cruncher-users';
  private readonly CURRENT_USER_KEY = 'concept-cruncher-currentUser';

  currentUser = signal<User | null>(this.getInitialUser());

  private getUsers(): User[] {
    const usersJson = localStorage.getItem(this.USERS_KEY);
    return usersJson ? JSON.parse(usersJson) : [];
  }

  private saveUsers(users: User[]): void {
    localStorage.setItem(this.USERS_KEY, JSON.stringify(users));
  }

  private getInitialUser(): User | null {
    const userJson = localStorage.getItem(this.CURRENT_USER_KEY);
    return userJson ? JSON.parse(userJson) : null;
  }

  // NOTE: This is a simple hash for demonstration. 
  // In a real application, use a robust library like bcrypt.
  private hashPassword(password: string): string {
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
      const char = password.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return hash.toString();
  }

  login(username: string, password_raw: string): boolean {
    const users = this.getUsers();
    const passwordHash = this.hashPassword(password_raw);
    const user = users.find(u => u.username === username && u.passwordHash === passwordHash);
    
    if (user) {
      localStorage.setItem(this.CURRENT_USER_KEY, JSON.stringify(user));
      this.currentUser.set(user);
      return true;
    }
    return false;
  }

  signup(username: string, password_raw: string): boolean {
    if (!username || !password_raw) return false;
    const users = this.getUsers();
    if (users.some(u => u.username === username)) {
      return false; // User already exists
    }

    const newUser: User = {
      username,
      passwordHash: this.hashPassword(password_raw),
      savedTopics: []
    };

    users.push(newUser);
    this.saveUsers(users);
    
    // Automatically log in after signup
    localStorage.setItem(this.CURRENT_USER_KEY, JSON.stringify(newUser));
    this.currentUser.set(newUser);
    return true;
  }

  logout(): void {
    localStorage.removeItem(this.CURRENT_USER_KEY);
    this.currentUser.set(null);
  }

  saveTopic(topic: SavedTopic): void {
    const user = this.currentUser();
    if (!user) return;

    const existingTopicIndex = user.savedTopics.findIndex(
      t => t.topic.toLowerCase() === topic.topic.toLowerCase()
    );

    if (existingTopicIndex > -1) {
      // Topic exists. Merge new data into it.
      // This preserves existing notes and completion status.
      const existingTopic = user.savedTopics[existingTopicIndex];
      user.savedTopics[existingTopicIndex] = { ...existingTopic, ...topic };
    } else {
      // New topic. Add to the front.
      user.savedTopics.unshift(topic);
    }
    this.updateUser(user);
  }
  
  updateSavedTopic(topicIndex: number, updates: Partial<SavedTopic>): void {
      const user = this.currentUser();
      if (!user || !user.savedTopics[topicIndex]) return;

      user.savedTopics[topicIndex] = { ...user.savedTopics[topicIndex], ...updates };
      this.updateUser(user);
  }

  private updateUser(updatedUser: User): void {
    this.currentUser.set({ ...updatedUser });
    localStorage.setItem(this.CURRENT_USER_KEY, JSON.stringify(updatedUser));
    
    const users = this.getUsers();
    const userIndex = users.findIndex(u => u.username === updatedUser.username);
    if (userIndex !== -1) {
      users[userIndex] = updatedUser;
      this.saveUsers(users);
    }
  }
}
