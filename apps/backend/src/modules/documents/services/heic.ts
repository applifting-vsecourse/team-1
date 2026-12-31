import { Worker } from "node:worker_threads"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus } from "@nestjs/common"

/** A hostile file can claim huge dimensions, so the conversion is cut off rather than awaited for ever. */
const CONVERSION_TIMEOUT_MS = 20_000
const WORKER_MEMORY_MB = 512

const WORKER_SOURCE = `
const { parentPort, workerData } = require("node:worker_threads")
const convert = require(workerData.module)
convert({ buffer: Buffer.from(workerData.data), format: "JPEG", quality: 0.9 }).then(
  (jpeg) => parentPort.postMessage({ jpeg: new Uint8Array(jpeg) }),
  () => parentPort.postMessage({ failed: true }),
)
`

/**
 * `heic-convert` decodes synchronously, so it runs in a worker thread: the server keeps answering
 * meanwhile, and a limit on time and memory stops a file with absurd dimensions.
 */
function convertInWorker(data: Uint8Array): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_SOURCE, {
      eval: true,
      workerData: { module: require.resolve("heic-convert"), data },
      resourceLimits: { maxOldGenerationSizeMb: WORKER_MEMORY_MB },
    })
    const timer = setTimeout(() => {
      void worker.terminate()
      reject(new Error("HEIC conversion timed out"))
    }, CONVERSION_TIMEOUT_MS)
    worker.once("message", (message: { jpeg?: Uint8Array; failed?: boolean }) => {
      clearTimeout(timer)
      void worker.terminate()
      if (message.jpeg) resolve(message.jpeg)
      else reject(new Error("HEIC conversion failed"))
    })
    worker.once("error", (error) => {
      clearTimeout(timer)
      reject(error)
    })
  })
}

/**
 * A photo from an iPhone arrives as HEIC, which a browser cannot show, so the organizer would not
 * open it. It is stored as JPEG instead (D-394); a file that only claims to be HEIC is refused.
 */
export async function heicToJpeg(
  data: Uint8Array,
  fileName: string,
): Promise<Uint8Array<ArrayBuffer>> {
  try {
    return Uint8Array.from(await convertInWorker(data))
  } catch {
    throw new AppException(HttpStatus.BAD_REQUEST, "DOCUMENT_FILE_INVALID_TYPE", undefined, {
      fileName,
    })
  }
}

/** `IMG_001.HEIC` → `IMG_001.jpg`. */
export const jpegName = (fileName: string): string => `${fileName.replace(/\.[^.]*$/, "")}.jpg`
