import type { Bar, BarsState, Layout } from '../shared/types';

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error ?? `Request failed (${res.status})`);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const bar = (id: string) => `/api/bars/${encodeURIComponent(id)}`;

export const api = {
  state: () => request<BarsState>('GET', '/api/state'),
  addBar: (b: Pick<Bar, 'name' | 'max' | 'color'>) => request<Bar>('POST', '/api/bars', b),
  editBar: (id: string, patch: Partial<Pick<Bar, 'name' | 'max' | 'color' | 'visible' | 'showValues' | 'segments'>>) => request<Bar>('PUT', bar(id), patch),
  changeValue: (id: string, delta: number) => request<Bar>('POST', `${bar(id)}/value`, { delta }),
  setValue: (id: string, current: number) => request<Bar>('POST', `${bar(id)}/value`, { current }),
  removeBar: (id: string) => request<void>('DELETE', bar(id)),
  reorder: (ids: string[]) => request<void>('PUT', '/api/bars/order', { ids }),
  setLayout: (layout: Partial<Layout>) => request<Layout>('PUT', '/api/layout', layout),
  setHidden: (on: boolean) => request<void>('POST', '/api/hidden', { on }),
};
