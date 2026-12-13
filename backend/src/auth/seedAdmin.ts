import { hashPassword } from './passwords';
import { userRepository } from './userRepository';

/** Creates (or promotes) the admin account. Safe to run more than once. */
export async function seedAdmin(input: { name: string; email: string; password: string }): Promise<void> {
  await userRepository.upsertAdmin({
    name: input.name,
    email: input.email.trim().toLowerCase(),
    passwordHash: await hashPassword(input.password),
  });
}
