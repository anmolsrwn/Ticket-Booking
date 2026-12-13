import { Router } from 'express';
import { googleSignIn, login, register } from './authService';

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  res.status(201).json(await register(req.body));
});

authRouter.post('/login', async (req, res) => {
  res.json(await login(req.body));
});

authRouter.post('/google', async (req, res) => {
  res.json(await googleSignIn(req.body));
});
