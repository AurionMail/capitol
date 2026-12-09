import "server-only";

export class ServiceError extends Error {
  constructor(
    message: string,
    public readonly status = 500,
  ) {
    super(message);
    this.name = "ServiceError";
  }
}

export function errorResponse(error: unknown, fallback: string) {
  if (error instanceof ServiceError) {
    return Response.json({ error: error.message }, { status: error.status });
  }

  return Response.json({ error: fallback }, { status: 500 });
}
