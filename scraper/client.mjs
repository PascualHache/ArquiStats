// Minimal HTTP client for 2mes1.com: keeps the PHP session cookie between requests.
// The host must be used WITHOUT "www", otherwise the server redirects and the session is lost.
export const BASE = 'https://2mes1.com/web2019'
const UA = 'Mozilla/5.0 (ArquiStats scraper; +https://github.com/PascualHache/ArquiStats)'

export function createClient() {
  let cookie = ''

  function keepCookie(res) {
    const set = res.headers.getSetCookie?.() ?? []
    const session = set.map((c) => c.split(';')[0]).find((c) => c.startsWith('PHPSESSID='))
    if (session) cookie = session
  }

  async function request(path, { form, redirect = 'follow', retries = 3 } = {}) {
    const url = path.startsWith('http') ? path : `${BASE}/${path}`
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await fetch(url, {
          method: form ? 'POST' : 'GET',
          redirect,
          headers: {
            'User-Agent': UA,
            ...(cookie && { Cookie: cookie }),
            ...(form && { 'Content-Type': 'application/x-www-form-urlencoded' }),
          },
          body: form ? new URLSearchParams(form).toString() : undefined,
        })
        keepCookie(res)
        if (res.status >= 500) throw new Error(`HTTP ${res.status} ${url}`)
        return res
      } catch (err) {
        if (attempt >= retries) throw err
        await new Promise((r) => setTimeout(r, 1000 * attempt))
      }
    }
  }

  return {
    async login(user, pass) {
      await request('login_esp.php')
      const res = await request('login.php', {
        form: { user, pass, login: '' },
        redirect: 'manual',
      })
      const location = res.headers.get('location') ?? ''
      if (res.status !== 302 || !location.includes('lliga')) {
        throw new Error('Login failed: check SCRAPER_USER / SCRAPER_PASS')
      }
    },
    async html(path, form) {
      const res = await request(path, { form })
      return res.text()
    },
    async bytes(path) {
      const res = await request(path)
      if (!res.ok) throw new Error(`HTTP ${res.status} ${path}`)
      return Buffer.from(await res.arrayBuffer())
    },
  }
}

// Runs `fn` over `items` with at most `limit` requests in flight.
export async function pool(items, limit, fn) {
  const results = new Array(items.length)
  let next = 0
  async function worker() {
    while (next < items.length) {
      const i = next++
      results[i] = await fn(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}
