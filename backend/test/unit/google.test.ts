import { OAuth2Client, type LoginTicket } from 'google-auth-library';
import { verifyGoogleIdToken } from '../../src/auth/google';

const CLIENT_ID = 'client-id.apps.googleusercontent.com';

function ticket(payload: object | undefined): LoginTicket {
  return { getPayload: () => payload } as unknown as LoginTicket;
}

describe('verifyGoogleIdToken', () => {
  const verifyIdToken = jest.spyOn(OAuth2Client.prototype, 'verifyIdToken') as unknown as jest.Mock;

  afterEach(() => verifyIdToken.mockReset());
  afterAll(() => verifyIdToken.mockRestore());

  it('asks Google to check the token for our client ID and returns the profile', async () => {
    verifyIdToken.mockResolvedValue(
      ticket({ sub: '42', email: 'ravi@gmail.com', email_verified: true, name: 'Ravi Kumar' }),
    );

    const profile = await verifyGoogleIdToken('id-token', CLIENT_ID);

    expect(verifyIdToken).toHaveBeenCalledWith({ idToken: 'id-token', audience: CLIENT_ID });
    expect(profile).toEqual({ sub: '42', email: 'ravi@gmail.com', emailVerified: true, name: 'Ravi Kumar' });
  });

  it('treats a missing email_verified flag as not verified', async () => {
    verifyIdToken.mockResolvedValue(ticket({ sub: '42', email: 'ravi@gmail.com' }));

    expect(await verifyGoogleIdToken('id-token', CLIENT_ID)).toMatchObject({ emailVerified: false, name: undefined });
  });

  it('returns null when Google rejects the token (bad signature, expired, wrong audience)', async () => {
    verifyIdToken.mockRejectedValue(new Error('Wrong recipient, payload audience != requiredAudience'));

    expect(await verifyGoogleIdToken('id-token', CLIENT_ID)).toBeNull();
  });

  it.each([
    ['no payload', undefined],
    ['no subject', { email: 'ravi@gmail.com', email_verified: true }],
    ['no email', { sub: '42', email_verified: true }],
  ])('returns null when the token has %s', async (_label, payload) => {
    verifyIdToken.mockResolvedValue(ticket(payload));

    expect(await verifyGoogleIdToken('id-token', CLIENT_ID)).toBeNull();
  });
});
