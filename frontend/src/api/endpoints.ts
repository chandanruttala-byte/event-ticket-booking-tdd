import { apiRequest } from './client';
import { EventItem, User } from '../types';

export interface LoginResponse {
  token: string;
  user: User;
}

export interface RegisterResponse {
  user: User;
}

export const authApi = {
  register(payload: { name: string; email: string; password: string }): Promise<RegisterResponse> {
    return apiRequest<RegisterResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<LoginResponse> {
    return apiRequest<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export const eventsApi = {
  listUpcoming(): Promise<{ events: EventItem[] }> {
    return apiRequest<{ events: EventItem[] }>('/api/events');
  },
};
