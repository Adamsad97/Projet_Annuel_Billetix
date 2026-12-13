import { ConfigService } from "@nestjs/config";
import { S3Client } from "@aws-sdk/client-s3";
import { UploadService } from "./upload.service";

/** Service initialisé avec la configuration donnée, sans appel réseau vers MinIO. */
async function serviceWith(settings: Record<string, string>): Promise<UploadService> {
  const config = { get: (key: string, fallback?: string) => settings[key] ?? fallback } as unknown as ConfigService;
  const service = new UploadService(config);
  await service.onModuleInit();
  return service;
}

describe("UploadService — adresse publique des fichiers", () => {
  beforeEach(() => {
    jest.spyOn(S3Client.prototype, "send").mockResolvedValue({} as never);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("construit l'adresse avec l'hôte et le port MinIO en local", async () => {
    const service = await serviceWith({ MINIO_PUBLIC_ENDPOINT: "localhost", MINIO_PORT: "9000" });
    const url = await service.upload(Buffer.from("image"), ".png", "posters", "image/png", "public");
    expect(url).toMatch(/^http:\/\/localhost:9000\/posters\/[0-9a-f-]+\.png$/);
  });

  it("utilise MINIO_PUBLIC_URL derrière le reverse proxy HTTPS", async () => {
    const service = await serviceWith({
      MINIO_PUBLIC_ENDPOINT: "localhost",
      MINIO_PORT: "9000",
      MINIO_PUBLIC_URL: "https://stockage.billetix.fr/",
    });
    const url = await service.upload(Buffer.from("image"), ".png", "posters", "image/png", "public");
    expect(url).toMatch(/^https:\/\/stockage\.billetix\.fr\/posters\/[0-9a-f-]+\.png$/);
  });
});
