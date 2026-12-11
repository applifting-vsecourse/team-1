import assert from "node:assert/strict"
import { NestFactory } from "@nestjs/core"
import { AppModule } from "../dist/app.module.js"
import { configureApp } from "../dist/app.setup.js"

assert(process.send, "Launch the local API through benchmark:applications")

const app = await NestFactory.create(AppModule, { logger: ["error", "warn"] })
app.enableShutdownHooks(["SIGTERM"])
// Capture arrival before validations can reorder complete concurrent submissions.
let received = 0
app.use((request, response, next) => {
  if (request.method === "POST") {
    request.once("end", () => response.setHeader("x-benchmark-arrival", ++received))
  }
  next()
})
configureApp(app)
await app.listen(0, "127.0.0.1")
process.once("disconnect", () => void app.close())
process.send(app.getHttpServer().address().port)
