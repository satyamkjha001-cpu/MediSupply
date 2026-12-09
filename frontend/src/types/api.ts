import type { PaginationMeta } from "./common";

export interface ApiSuccessResponse<T> {
  success: true;
  statusCode?: number;
  message?: string;
  count?: number;
  pagination?: PaginationMeta;
  data: T;
}

export interface ApiCollectionResponse<T> {
  success: true;
  statusCode?: number;
  message?: string;
  count: number;
  data: T[];
}

export interface ApiPaginatedResponse<T> {
  success: true;
  statusCode?: number;
  message?: string;
  count: number;
  pagination: PaginationMeta;
  data: T[];
}

export interface ApiErrorResponse {
  success: false;
  statusCode: number;
  errorCode: string;
  message: string;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: PaginationMeta;
}
