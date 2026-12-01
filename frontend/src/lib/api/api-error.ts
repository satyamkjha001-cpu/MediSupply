import type { ApiErrorResponse } from "@/types/api";

export class ApiError extends Error {
  statusCode: number;
  errorCode: string;

  constructor(
    message: string,
    statusCode = 500,
    errorCode = "INTERNAL_SERVER_ERROR"
  ) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }

  static fromResponse(payload: Partial<ApiErrorResponse>, statusCode: number): ApiError {
    return new ApiError(
      payload.message || "Request failed",
      payload.statusCode ?? statusCode,
      payload.errorCode || "API_ERROR"
    );
  }
}
