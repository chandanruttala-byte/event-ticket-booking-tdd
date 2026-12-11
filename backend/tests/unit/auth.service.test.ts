import { User } from '@prisma/client';
import { ConflictError, UnauthorizedError } from '../../src/errors/AppError';
import { CreateUserData, IUserRepository } from '../../src/repositories/user.repository';
import { AuthService } from '../../src/services/auth.service';

class InMemoryUserRepository implements IUserRepository {
  private users: User[] = [];

  async findByEmail(email: string): Promise<User | null> {
    return this.users.find((u) => u.email === email) ?? null;
  }

  async findById(id: string): Promise<User | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }

  async create(data: CreateUserData): Promise<User> {
    const user: User = {
      id: `user-${this.users.length + 1}`,
      name: data.name,
      email: data.email,
      passwordHash: data.passwordHash,
      role: data.role,
      createdAt: new Date(),
    };
    this.users.push(user);
    return user;
  }
}

describe('AuthService (unit)', () => {
  let userRepository: InMemoryUserRepository;
  let authService: AuthService;

  beforeEach(() => {
    userRepository = new InMemoryUserRepository();
    authService = new AuthService(userRepository);
  });

  it('registers a user with normalized email, hashed password, and USER role', async () => {
    const user = await authService.register({
      name: '  Jane Doe  ',
      email: 'Jane@Example.com',
      password: 'Password123!',
    });

    expect(user.email).toBe('jane@example.com');
    expect(user.name).toBe('Jane Doe');
    expect(user.role).toBe('USER');

    const stored = await userRepository.findByEmail('jane@example.com');
    expect(stored?.passwordHash).not.toBe('Password123!');
  });

  it('throws ConflictError on duplicate email registration', async () => {
    await authService.register({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'Password123!',
    });

    await expect(
      authService.register({
        name: 'Jane Clone',
        email: 'JANE@example.com',
        password: 'Password123!',
      })
    ).rejects.toThrow(ConflictError);
  });

  it('logs in with valid credentials and rejects invalid password', async () => {
    await authService.register({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'Password123!',
    });

    const loginResult = await authService.login({
      email: 'jane@example.com',
      password: 'Password123!',
    });

    expect(typeof loginResult.token).toBe('string');
    expect(loginResult.user.email).toBe('jane@example.com');

    await expect(
      authService.login({
        email: 'jane@example.com',
        password: 'WrongPassword!',
      })
    ).rejects.toThrow(UnauthorizedError);
  });
});
