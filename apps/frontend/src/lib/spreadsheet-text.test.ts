/// <reference types="node" />
import { inflateRawSync } from "node:zlib"
import writeXlsxFile from "write-excel-file/universal"

// An `.xlsx` is a ZIP: walk its local file headers and unpack the one entry.
function readEntry(zip: Buffer, name: string) {
  for (let at = zip.indexOf("PK\x03\x04"); at >= 0; at = zip.indexOf("PK\x03\x04", at + 4)) {
    const nameLength = zip.readUInt16LE(at + 26)
    if (zip.toString("utf8", at + 30, at + 30 + nameLength) !== name) continue
    const data = zip.subarray(at + 30 + nameLength + zip.readUInt16LE(at + 28))
    return (zip.readUInt16LE(at + 8) === 8 ? inflateRawSync(data) : data).toString("utf8")
  }
  throw new Error(`${name} is missing`)
}

// Words that exist on Object.prototype must reach the shared strings as text, not as a function.
it("writes cell text that matches an object property name as it is", async () => {
  const words = ["toString", "constructor"]
  const blob = await writeXlsxFile([words.map((value) => ({ value }))]).toBlob()
  // jsdom's Blob has no `arrayBuffer()`.
  const file = await new Promise<Buffer>((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(Buffer.from(reader.result as ArrayBuffer))
    reader.readAsArrayBuffer(blob)
  })

  const strings = readEntry(file, "xl/sharedStrings.xml")
  expect([...strings.matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((match) => match[1])).toEqual(words)
})
