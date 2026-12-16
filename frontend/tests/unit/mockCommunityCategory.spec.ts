import { describe, expect, it } from 'vitest';
import { communityHandlers } from '@/mocks/handlers/community';

// next dev의 광장 탭 필터가 목 데이터에서도 BE처럼 동작하는지 (대소문자 무시)
async function list(query: string) {
  const request = new Request(`http://localhost/api/community/posts${query}`);
  const handler = communityHandlers[0];
  const result = await handler.run({
    request,
    requestId: 'test',
    resolutionContext: { baseUrl: 'http://localhost' },
  });
  return (await result!.response!.json()) as { content: { category: string }[]; totalElements: number };
}

describe('MSW GET /api/community/posts', () => {
  it('category가 없으면 목 글을 돌려준다', async () => {
    expect((await list('')).content).toHaveLength(1);
  });
  it('같은 category면 돌려준다', async () => {
    expect((await list('?category=COUPLE')).content).toHaveLength(1);
  });
  it('다른 category면 빈 목록', async () => {
    const body = await list('?category=WORK');
    expect(body.content).toEqual([]);
    expect(body.totalElements).toBe(0);
  });
});
