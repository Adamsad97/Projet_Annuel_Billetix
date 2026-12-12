import { HttpAdapterHost, NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { RpcExceptionFilter } from "./common/filters/rpc-exception.filter";
import { frenchValidationException } from "./common/validation/french-validation";
import { parseTrustProxy } from "./common/config/trust-proxy";
import { isSwaggerEnabled } from "./common/config/swagger-enabled";

async function bootstrap() {
  // rawBody: true : la signature des webhooks Stripe se vérifie sur le corps brut de la requête.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });

  // Derrière un reverse proxy (TRUST_PROXY=1), req.ip devient l'IP réelle du visiteur :
  // sans ça, la limitation de débit compterait tout le monde sous l'IP du proxy.
  const trustProxy = parseTrustProxy(process.env.TRUST_PROXY);
  if (trustProxy !== false) app.set("trust proxy", trustProxy);

  app.enableShutdownHooks();
  app.use(helmet());
  app.useGlobalFilters(new RpcExceptionFilter(app.get(HttpAdapterHost).httpAdapter));

  app.enableCors({
    origin: process.env.FRONTEND_URL ?? "http://localhost",
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      exceptionFactory: frenchValidationException,
    }),
  );

  app.setGlobalPrefix("api/v1", { exclude: ["health"] });

  const swaggerEnabled = isSwaggerEnabled(process.env);
  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle("BilleTix API")
      .setDescription("API de la plateforme de billetterie électronique BilleTix")
      .setVersion("1.0")
      .addBearerAuth()
      .addTag("auth", "Authentification et sessions")
      .addTag("users", "Profils utilisateurs")
      .addTag("events", "Gestion des événements")
      .addTag("orders", "Commandes et achats")
      .addTag("tickets", "Billets et QR codes")
      .addTag("payments", "Paiements et reversements")
      .addTag("admin", "Back-office administrateur")
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup("api/docs", app, document);
  }

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`[API Gateway] En écoute sur le port ${port}`);
  console.log(
    swaggerEnabled
      ? `[API Gateway] Swagger : http://localhost:${port}/api/docs`
      : "[API Gateway] Swagger désactivé (production ou SWAGGER_ENABLED=false)",
  );
}
bootstrap();
