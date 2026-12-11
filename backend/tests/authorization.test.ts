import type { NextFunction, Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock('../src/db/pool.js', () => ({
  pool: { query },
  withTransaction: vi.fn(),
}));

const { requireEscrowAccess, requireEscrowRole } = await import('../src/middleware/auth.ts');

const ESCROW_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

interface TestRequest {
  params: { id: string };
  auth: { user: { id: string } };
  membership?: { role: 'buyer' | 'creator' };
}

async function invoke(
  handler: (req: Request, res: Response, next: NextFunction) => unknown,
  req: TestRequest,
): Promise<unknown> {
  let captured: unknown;
  await handler(req as unknown as Request, {} as Response, ((error?: unknown) => {
    captured = error;
  }) as NextFunction);
  return captured;
}

beforeEach(() => {
  query.mockReset();
});

describe('escrow authorization', () => {
  it('returns 404 when the caller is not a member of the escrow', async () => {
    query.mockResolvedValue({ rows: [], rowCount: 0 });

    const error = (await invoke(requireEscrowAccess, {
      params: { id: ESCROW_A },
      auth: { user: { id: USER_B } },
    })) as { status: number; code: string } | undefined;

    expect(error).toMatchObject({ status: 404, code: 'NOT_FOUND' });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('escrow_members'), [
      USER_B,
      ESCROW_A,
    ]);
  });

  it('returns 404 for a malformed escrow id without querying the database', async () => {
    const error = (await invoke(requireEscrowAccess, {
      params: { id: 'not-a-uuid' },
      auth: { user: { id: USER_B } },
    })) as { status: number } | undefined;

    expect(error).toMatchObject({ status: 404 });
    expect(query).not.toHaveBeenCalled();
  });

  it('blocks a creator from releasing funds that only the buyer may release', async () => {
    const error = (await invoke(requireEscrowRole('buyer'), {
      params: { id: ESCROW_A },
      auth: { user: { id: USER_B } },
      membership: { role: 'creator' },
    })) as { status: number; code: string } | undefined;

    expect(error).toMatchObject({ status: 403, code: 'FORBIDDEN' });
  });
});
