import { createElementalServer } from './create-server';

const port = Number(process.env['PORT'] ?? 3000);
const ttlMs = process.env['ROOM_TTL_MS'] ? Number(process.env['ROOM_TTL_MS']) : undefined;
const server = createElementalServer({ ttlMs });

server.httpServer.listen(port, '0.0.0.0', () => {
  console.log(`Elemental Cards API escuchando en http://0.0.0.0:${port}`);
  console.log(`Datos de cuentas: ${server.accounts.dataDir}`);
});

const shutdown = async (signal: string): Promise<void> => {
  console.log(`Cerrando servidor (${signal})...`);
  await server.close();
  process.exit(0);
};

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
