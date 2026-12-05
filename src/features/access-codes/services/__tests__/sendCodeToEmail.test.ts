import Api from '@/src/shared/services/api/client';
import { sendCodeToEmail } from '@/src/features/access-codes/services/codes';

jest.mock('@/src/shared/services/api/client', () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock('@/src/shared/utils/helpers', () => ({
  getErrorMessage: jest.fn(() => 'failed'),
}));

const post = jest.fn();

beforeEach(() => {
  post.mockReset();
  (Api as jest.Mock).mockReturnValue({ post });
});

describe('sendCodeToEmail', () => {
  it('POSTs to /codeservice/{code}/share with an encoded code', async () => {
    post.mockResolvedValue({
      data: { shared: true, email_share_count: 2 },
    });

    const result = await sendCodeToEmail(' ah yi ');

    expect(Api).toHaveBeenCalledWith('code');
    expect(post).toHaveBeenCalledWith(`/codeservice/${encodeURIComponent('ahyi')}/share`);
    expect(result).toEqual({ shared: true, email_share_count: 2 });
  });

  it('encodes special characters in the code path', async () => {
    post.mockResolvedValue({
      data: { shared: true, email_share_count: 1 },
    });

    await sendCodeToEmail('A/B+C');

    expect(post).toHaveBeenCalledWith(`/codeservice/${encodeURIComponent('A/B+C')}/share`);
  });
});
