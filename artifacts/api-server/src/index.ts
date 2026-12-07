
import app from "./app";
import { logger } from "./lib/logger";

// Vercel ejecuta la aplicación como una función.
export default app;

// En local sí arrancamos el servidor HTTP.
if (process.env.VERCEL !== "1") {
  const port = Number(process.env.PORT ?? 3000);

  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`Invalid PORT value: "${port}"`);
  }

  app.listen(port, () => {
    logger.info({ port }, "Server listening");
  });
}
