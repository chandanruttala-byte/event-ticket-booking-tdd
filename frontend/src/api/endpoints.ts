import { apiRequest } from './client';
import {
  AdminBookingItem,
  BookingItem,
  EventCategory,
  EventItem,
  SearchEventsFilters,
  User,
} from '../types';

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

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

  search(filters: SearchEventsFilters): Promise<{ events: EventItem[] }> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== '') {
        params.set(key, value);
      }
    });
    return apiRequest<{ events: EventItem[] }>(`/api/events/search?${params.toString()}`);
  },

  create(payload: CreateEventPayload): Promise<{ event: EventItem }> {
    return apiRequest<{ event: EventItem }>('/api/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: Partial<CreateEventPayload>): Promise<{ event: EventItem }> {
    return apiRequest<{ event: EventItem }>(`/api/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  remove(id: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>(`/api/events/${id}`, {
      method: 'DELETE',
    });
  },

  addSeats(id: string, seats: number): Promise<{ event: EventItem }> {
    return apiRequest<{ event: EventItem }>(`/api/events/${id}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    });
  },
};

export const bookingsApi = {
  book(eventId: string, tickets: number): Promise<{ booking: BookingItem }> {
    return apiRequest<{ booking: BookingItem }>(`/api/events/${eventId}/book`, {
      method: 'POST',
      body: JSON.stringify({ tickets }),
    });
  },

  listMine(): Promise<{ bookings: BookingItem[] }> {
    return apiRequest<{ bookings: BookingItem[] }>('/api/bookings/me');
  },

  listAll(): Promise<{ bookings: AdminBookingItem[] }> {
    return apiRequest<{ bookings: AdminBookingItem[] }>('/api/bookings');
  },

  cancel(bookingId: string): Promise<{ booking: BookingItem }> {
    return apiRequest<{ booking: BookingItem }>(`/api/bookings/${bookingId}/cancel`, {
      method: 'POST',
    });
  },
};
