import { Router } from 'express';
import { login, register } from './authService';

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  res.status(201).json(await register(req.body));
});

authRouter.post('/login', async (req, res) => {
  res.json(await login(req.body));
});
