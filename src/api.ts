export async function get<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error((await res.json().catch(() => ({ error: res.statusText }))).error ?? res.statusText)
  return res.json() as Promise<T>
}

export async function send<T>(
  url: string,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  body?: unknown,
): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error ?? res.statusText)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export const post = <T>(url: string, body?: unknown) => send<T>(url, 'POST', body)
export const put = <T>(url: string, body?: unknown) => send<T>(url, 'PUT', body)
export const patch = <T>(url: string, body?: unknown) => send<T>(url, 'PATCH', body)
export const del = <T>(url: string) => send<T>(url, 'DELETE')
