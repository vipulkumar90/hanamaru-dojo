
export default {
  async fetch(req: Request): Promise<Response> {
    const { pathname } = new URL(req.url)
    if (pathname === '/api/health') return Response.json({ ok: true })
    return new Response('Not found', { status: 404 })
  },
} satisfies ExportedHandler<Env>
