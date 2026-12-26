/**
 * Health Check Endpoint para Cloudflare Pages Function
 * Verifica se as variáveis de ambiente do SurrealDB estão configuradas
 * e retorna status geral da aplicação.
 */

// Interface das variáveis de ambiente esperadas
export interface Env {
  SURREALDB_URL: string;
  SURREALDB_NAMESPACE: string;
  SURREALDB_DATABASE: string;
  SURREALDB_USER: string;
  SURREALDB_PASS: string;
}

// Health Check GET Handler principal - Verifica SurrealDB e status da aplicação
export const onRequestGet = async ({ env }: { env: Env }) => {
  const databaseConfigured = Boolean(
    env.SURREALDB_URL &&
    env.SURREALDB_NAMESPACE &&
    env.SURREALDB_DATABASE &&
    env.SURREALDB_USER &&
    env.SURREALDB_PASS
  );

  return new Response(
    JSON.stringify({
      status: "success",
      backend: "active",
      databaseConfigured,
      // Informações adicionais do Cloudflare
      service: "Cloudflare Pages Functions",
      tracing: "ready",
      timestamp: new Date().toISOString(),
    }),
    {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    }
  );
};

/**
 * Health Check POST Handler (opcional)
 * Validar configuração das variáveis de ambiente do SurrealDB
 */
export const onRequestPost = async ({ env }: { env: Env }) => {
  // Validar que todas as variáveis necessárias estão presentes
  const databaseConfigured = Boolean(
    env.SURREALDB_URL &&
    env.SURREALDB_NAMESPACE &&
    env.SURREALDB_DATABASE &&
    env.SURREALDB_USER &&
    env.SURREALDB_PASS
  );

  if (databaseConfigured) {
    return new Response(
      JSON.stringify({
        status: "success",
        message: "Variáveis de ambiente do SurrealDB estão configuradas",
        databaseConfigured,
      }),
      {
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  } else {
    return new Response(
      JSON.stringify({
        status: "error",
        message: "Variáveis de ambiente do SurrealDB não configuradas",
      }),
      {
        status: 400,
        headers: {
          "Content-Type": "application/json",
        },
      }
    );
  }
};

/**
 * Handler para requisições OPTIONS (CORS preflight)
 */
export const onRequestOptions = async () => {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
};