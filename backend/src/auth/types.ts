export type Role = 'user' | 'admin';

/** The public view of a user, as returned by the API. */
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

/** Who is making the request, taken from a verified JWT. */
export interface AuthUser {
  id: string;
  role: Role;
}
