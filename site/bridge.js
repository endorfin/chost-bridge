import { ESPLoader, Transport } from './esptool.js'

// The places of the firmware's partitions.csv. Between KEEP_FROM and KEEP_TO the bridge
// keeps its WLAN and its pairings.
const KEEP_FROM = 0x9000
const KEEP_TO = 0xf000
const APP = 0x10000
const BOOT_CHOICE = 0x3d0000

const USB_VENDORS = [0x303a, 0x10c4, 0x1a86, 0x0403]
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

export class Problem extends Error {
  constructor(kind, detail) {
    super(kind)
    this.kind = kind
    this.detail = detail
  }
}

export const supported = () => 'serial' in navigator

export async function loadFirmware() {
  const [version, image] = await Promise.all([
    fetch('firmware/version.txt'),
    fetch('firmware/chost-bridge-setup.bin')
  ])
  if (!version.ok || !image.ok) throw new Problem('firmware')
  return {
    version: (await version.text()).trim(),
    image: new Uint8Array(await image.arrayBuffer())
  }
}

export const choosePort = () =>
  navigator.serial.requestPort({
    filters: USB_VENDORS.map((usbVendorId) => ({ usbVendorId }))
  })

// The image is mostly empty; writing the gap behind the app would take twenty seconds.
function pieces(image, erase) {
  let end = BOOT_CHOICE
  while (end > APP && image[end - 1] === 0xff) end--
  const ranges = [
    ...(erase
      ? [[0, end]]
      : [
          [0, KEEP_FROM],
          [KEEP_TO, end]
        ]),
    [BOOT_CHOICE, image.length]
  ]
  return ranges.map(([from, to]) => ({ address: from, data: image.slice(from, to) }))
}

// "4MB" or "512KB", as esptool names it
const bytes = (size) => parseInt(size) * (size.endsWith('MB') ? 1024 * 1024 : 1024)

export async function flash(port, image, { erase, onStart, onProgress }) {
  const transport = new Transport(port, false)
  const silent = { clean() {}, write() {}, writeLine() {} }
  const loader = new ESPLoader({ transport, baudrate: 460800, terminal: silent })
  try {
    try {
      await loader.main()
    } catch (error) {
      const busy = error.name === 'NetworkError' || error.name === 'InvalidStateError'
      throw new Problem(busy ? 'busy' : 'silent')
    }
    const chip = loader.chip.CHIP_NAME
    if (chip !== 'ESP32-S3') throw new Problem('chip', chip)
    const size = await loader.detectFlashSize()
    if (size && bytes(size) < image.length) throw new Problem('size', size.replace(/\D/, ' $&'))

    const parts = pieces(image, erase)
    const total = parts.reduce((sum, { data }) => sum + data.length, 0)
    const before = parts.map((_, i) =>
      parts.slice(0, i).reduce((sum, { data }) => sum + data.length, 0)
    )
    onStart()
    try {
      await loader.writeFlash({
        fileArray: parts,
        flashMode: 'keep',
        flashFreq: 'keep',
        flashSize: 'keep',
        eraseAll: false,
        compress: true,
        reportProgress: (index, written, size) =>
          onProgress(((before[index] + (written / size) * parts[index].data.length) / total) * 100)
      })
      await loader.after('hard_reset')
    } catch {
      throw new Problem('lost')
    }
  } finally {
    await transport.disconnect().catch(() => {})
  }
}

// Follows what the bridge reports over USB until it is in the WLAN.
export async function follow(port, { onSetup, onOnline, stopped }) {
  let reset = true
  while (!stopped()) {
    let reader
    try {
      await port.open({ baudRate: 115200 })
      if (reset) {
        await port.setSignals({ dataTerminalReady: false, requestToSend: true })
        await sleep(100)
        await port.setSignals({ dataTerminalReady: false, requestToSend: false })
        reset = false
      }
      reader = port.readable.getReader()
      const decoder = new TextDecoder()
      let text = ''
      while (!stopped()) {
        const { value, done } = await reader.read()
        if (done) break
        text += decoder.decode(value, { stream: true })
        const lines = text.split('\n')
        text = lines.pop()
        for (const line of lines) {
          const setup = line.match(/SETUP: join "([^"]+)" with password (\d+)/)
          const online = line.match(/ONLINE http:\/\/([\d.]+)/)
          if (setup) onSetup({ name: setup[1], password: setup[2] })
          if (online) return onOnline('http://' + online[1])
        }
      }
    } catch {
      await sleep(500)
    } finally {
      reader?.releaseLock()
      await port.close().catch(() => {})
    }
  }
}
