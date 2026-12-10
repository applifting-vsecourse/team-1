// Sentry first: it has to load before Nest and Express to instrument them (#1141).
import "./instrument"
import { Logger } from "@nestjs/common"
import { NestFactory } from "@nestjs/core"
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger"
import { AppModule } from "./app.module"
import { configureApp } from "./app.setup"
import { Config } from "./shared/config/config.service"

/**
 * Main application entry point
 * Initializes and configures the NestJS application
 */
async function main(): Promise<void> {
  // Create NestJS application instance
  // Startup logs wait for the pino logger (configureApp) instead of going to the console.
  const app = await NestFactory.create(AppModule, { bufferLogs: true })

  // Get configuration service
  const config = app.get(Config)

  configureApp(app)

  // Setup Swagger API documentation at /api/docs
  const swaggerConfig = new DocumentBuilder()
    .setTitle(config.name)
    .setDescription(config.description)
    .setVersion(config.version)
    .addServer("/api")
    .addCookieAuth("better-auth.session_token")
    .build()

  const document = SwaggerModule.createDocument(app, swaggerConfig)
  SwaggerModule.setup("api/docs", app, document)

  // Print debug information for development purposes
  if (config.nodeEnv !== "production") {
    logger.log({
      msg: "App configuration",
      nodeEnv: config.nodeEnv,
      port: config.port,
      backendUrl: config.backendUrl,
      frontendUrl: config.frontendUrl,
    })
  }

  // Start the application
  await app.listen(config.port)
  logger.log(`Application is running on: ${config.backendUrl}`)
}

// Start-up messages and a failed start go through pino too, once configureApp has switched to it
// (#1142); a failure before that still reaches the console.
const logger = new Logger("Bootstrap")

// Execute the main function
main().catch((error) => {
  logger.error(error instanceof Error ? error.stack : error, "Application error")
  // With bufferLogs a failure before configureApp would otherwise stay in the buffer.
  Logger.flush()
})
