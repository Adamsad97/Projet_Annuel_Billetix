import { plainToInstance, Type } from "class-transformer";
import { IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, Min, MinLength, validateSync } from "class-validator";

/** Configuration requise par la passerelle, vérifiée au démarrage (variable manquante ou invalide = arrêt). */
class GatewayEnvironment {
  @IsString()
  @MinLength(32, { message: "JWT_ACCESS_SECRET doit contenir au moins 32 caractères." })
  JWT_ACCESS_SECRET: string;

  @IsString()
  @IsNotEmpty()
  FRONTEND_URL: string;

  @IsString()
  @IsNotEmpty()
  RABBITMQ_URL: string;

  @IsString()
  @IsNotEmpty()
  MINIO_ENDPOINT: string;

  @IsString()
  @IsNotEmpty()
  MINIO_ACCESS_KEY: string;

  @IsString()
  @IsNotEmpty()
  MINIO_SECRET_KEY: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1000)
  REQUEST_TIMEOUT_MS?: number;

  /** Compteurs de limitation de débit partagés (ex. redis://:motdepasse@redis:6379). */
  @IsOptional()
  @IsString()
  @Matches(/^rediss?:\/\//, { message: "REDIS_URL doit commencer par redis:// ou rediss://." })
  REDIS_URL?: string;

  /** Proxys de confiance devant la passerelle : absent = aucun, « 1 » derrière Caddy. */
  @IsOptional()
  @IsString()
  @Matches(/^(?!true$)/i, { message: "TRUST_PROXY=true est refusé : indiquez le nombre de proxys (ex. 1)." })
  TRUST_PROXY?: string;

  /** Swagger (/api/docs) : « true » ou « false » ; absent = actif sauf en production. */
  @IsOptional()
  @Matches(/^(true|false)?$/i, { message: "SWAGGER_ENABLED doit valoir true ou false." })
  SWAGGER_ENABLED?: string;
}

export function validateEnvironment(config: Record<string, unknown>): Record<string, unknown> {
  const env = plainToInstance(GatewayEnvironment, config, { enableImplicitConversion: false });
  const errors = validateSync(env, { skipMissingProperties: false, whitelist: false });
  if (errors.length > 0) {
    const details = errors
      .map((error) => `  - ${error.property} : ${Object.values(error.constraints ?? {}).join(", ")}`)
      .join("\n");
    throw new Error(`Configuration invalide de l'API Gateway :\n${details}`);
  }
  return config;
}
