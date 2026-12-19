export const ADMIN_JWT_ALGORITHM = "HS256";
export const ADMIN_JWT_ISSUER = "jamia-academy-api";
export const ADMIN_JWT_AUDIENCE = "jamia-academy-admin";
export const ADMIN_JWT_ROLE = "admin";
export const ADMIN_TOKEN_TTL_SECONDS = 8 * 60 * 60;

export const ADMIN_PASSWORD_HASH_PREFIX = "scrypt";
export const ADMIN_PASSWORD_SALT_BYTES = 16;
export const ADMIN_PASSWORD_KEY_LENGTH = 64;
export const ADMIN_PASSWORD_MIN_HASH_BYTES = 32;
export const MAX_ADMIN_PASSWORD_LENGTH = 256;
export const MIN_ADMIN_JWT_SECRET_LENGTH = 32;
