import { z } from 'zod';
import { ApiError } from '../http/errors';
import { config } from '../config';
import { validate } from '../http/validate';
import { verifyGoogleIdToken } from './google';
import { hashPassword, verifyPassword } from './passwords';
import { signToken } from './tokens';
import type { User } from './types';
import { userRepository, type UserWithHash } from './userRepository';

const email = z.string().trim().toLowerCase().pipe(z.email('Must be a valid email'));

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email,
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

const googleSchema = z.object({
  credential: z.string().min(1, 'Google credential is required'),
});

export interface AuthResult {
  user: User;
  token: string;
}

function toResult(user: UserWithHash): AuthResult {
  const { passwordHash: _passwordHash, ...publicUser } = user;
  return { user: publicUser, token: signToken(user) };
}

/** Signs up a new regular user. Any role in the input is ignored. */
export async function register(input: unknown): Promise<AuthResult> {
  const { name, email: address, password } = validate(registerSchema, input);
  const user = await userRepository.create({
    name,
    email: address,
    passwordHash: await hashPassword(password),
    role: 'user',
  });
  if (!user) throw new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
  return toResult(user);
}

/** Checks credentials. Wrong email and wrong password give the same error. */
export async function login(input: unknown): Promise<AuthResult> {
  const { email: address, password } = validate(loginSchema, input);
  const user = await userRepository.findByEmail(address);
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  return toResult(user);
}

/**
 * Signs in with a Google ID token: verifies it with Google, then finds or
 * creates the user. New Google users are always regular users.
 */
export async function googleSignIn(input: unknown): Promise<AuthResult> {
  const clientId = config.googleClientId;
  if (!clientId) throw new ApiError(503, 'GOOGLE_SIGN_IN_DISABLED', 'Sign in with Google is not set up on this server');
  const { credential } = validate(googleSchema, input);

  const profile = await verifyGoogleIdToken(credential, clientId);
  if (!profile?.emailVerified) {
    throw new ApiError(401, 'INVALID_GOOGLE_TOKEN', 'Google sign-in failed. Please try again.');
  }
  const address = profile.email.toLowerCase();
  const user = await userRepository.findOrCreateGoogleUser({
    googleSub: profile.sub,
    email: address,
    name: profile.name?.trim() || address.split('@')[0],
  });
  if (!user) throw new ApiError(409, 'EMAIL_TAKEN', 'This email is linked to a different Google account');
  return toResult(user);
}
