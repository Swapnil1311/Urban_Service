const {
  sendWithGmail,
  getAccessToken,
  resetTokenCache,
} = require('../../src/services/gmail.service');
const templates = require('../../src/emails');

const credentials = { clientId: 'id', clientSecret: 'secret', refreshToken: 'refresh' };
const json = (status, body) => ({ ok: status < 400, status, json: async () => body });

describe('Gmail API sender', () => {
  let fetchMock;

  beforeEach(() => {
    resetTokenCache();
    fetchMock = jest.fn();
    global.fetch = fetchMock;
  });

  test('swaps the refresh token, then posts the whole email as raw MIME', async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, { access_token: 'access-1', expires_in: 3600 }))
      .mockResolvedValueOnce(json(200, { id: 'gmail-msg-1' }));

    const mail = templates.passwordResetOtp('482915', 10, 'asha@example.com');
    const result = await sendWithGmail(credentials, {
      from: 'Urban Services <sender@gmail.com>',
      to: 'asha@example.com',
      ...mail,
    });
    expect(result).toEqual({ messageId: 'gmail-msg-1' });

    const [tokenUrl, tokenRequest] = fetchMock.mock.calls[0];
    expect(tokenUrl).toBe('https://oauth2.googleapis.com/token');
    expect(String(tokenRequest.body)).toContain('grant_type=refresh_token');
    expect(String(tokenRequest.body)).toContain('refresh_token=refresh');

    const [sendUrl, sendRequest] = fetchMock.mock.calls[1];
    expect(sendUrl).toContain('/gmail/v1/users/me/messages/send');
    expect(sendRequest.headers.authorization).toBe('Bearer access-1');

    const raw = Buffer.from(JSON.parse(sendRequest.body).raw, 'base64url').toString();
    expect(raw).toContain('To: asha@example.com');
    expect(raw).toContain('482915 is your Urban Services reset code');
    expect(raw).toContain('Content-Type: text/html');
    // the inline images travel inside the email
    expect(raw).toMatch(/Content-Id: <logo@urbanservices>/i);
    expect(raw).toMatch(/Content-Id: <reset-banner@urbanservices>/i);
  });

  test('reuses the access token until it expires', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { access_token: 'access-1', expires_in: 3600 }));
    expect(await getAccessToken(credentials)).toBe('access-1');
    expect(await getAccessToken(credentials)).toBe('access-1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('explains a revoked refresh token', async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, {
        error: 'invalid_grant',
        error_description: 'Token has been expired or revoked.',
      }),
    );
    await expect(getAccessToken(credentials)).rejects.toThrow(/npm run gmail:auth/);
  });
});
