import { ApiError, api, setApiToken, setOnExpired } from '@/lib/api';

const fetchMock = jest.fn();
const respond = (status: number, body = '') =>
  fetchMock.mockResolvedValueOnce({ ok: status < 400, status, text: async () => body });
const sentHeaders = () => fetchMock.mock.calls[0][1].headers;

describe('api', () => {
  const onExpired = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    globalThis.fetch = fetchMock;
    setApiToken('token-1');
    setOnExpired(onExpired);
  });

  it('로그인한 요청에 토큰을 붙이고 빈 응답도 처리한다', async () => {
    respond(204);
    await expect(api('DELETE', '/api/me')).resolves.toBeUndefined();
    expect(sentHeaders().Authorization).toBe('Bearer token-1');
  });

  it('로그인 요청에는 이전 토큰을 보내지 않고, 실패해도 만료로 보지 않는다', async () => {
    respond(401, JSON.stringify({ code: 'INVALID_CREDENTIALS', detail: '맞지 않아요.' }));
    await expect(api('POST', '/api/auth/login', {})).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
      message: '맞지 않아요.',
    });
    expect(sentHeaders().Authorization).toBeUndefined();
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('토큰이 만료되면 알린다', async () => {
    respond(401);
    await expect(api('GET', '/api/me')).rejects.toBeInstanceOf(ApiError);
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('연결 실패와 알 수 없는 응답을 안내 문구로 바꾼다', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(api('GET', '/api/me')).rejects.toMatchObject({ code: 'NETWORK' });
    respond(502, '<html>Bad Gateway</html>');
    await expect(api('GET', '/api/me')).rejects.toMatchObject({ code: 'UNKNOWN', status: 502 });
  });
});
