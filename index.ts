const server = Bun.serve({
  hostname: '0.0.0.0',
  port: process.env.PORT ?? 3001,
  async fetch(request) {
    return new Response('Api de bun esta funcionando correctamente');
  },
});

console.log(`Servidor corriendo en http://0.0.0.0:${server.port}`);
