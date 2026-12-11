import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { validateBody } from '../middlewares/validate';
import { PrismaUserRepository } from '../repositories/user.repository';
import { loginSchema, registerSchema } from '../schemas/auth.schema';
import { AuthService } from '../services/auth.service';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

const userRepository = new PrismaUserRepository();
const authService = new AuthService(userRepository);
const authController = new AuthController(authService);

router.post('/register', validateBody(registerSchema), asyncHandler(authController.register));
router.post('/login', validateBody(loginSchema), asyncHandler(authController.login));

export default router;
