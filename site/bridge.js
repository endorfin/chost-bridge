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

const IMAGES = {
  'ESP32-S3': 'chost-bridge-setup.bin',
  'ESP32-C5': 'chost-bridge-esp32c5-setup.bin'
}

export async function loadVersion() {
  const version = await fetch('firmware/version.txt')
  if (!version.ok) throw new Problem('firmware')
  return (await version.text()).trim()
}

async function loadImage(chip) {
  const image = await fetch('firmware/' + IMAGES[chip]).catch(() => null)
  return image?.ok ? new Uint8Array(await image.arrayBuffer()) : null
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

const C5_WATCHDOG = 0x600b1c00

async function restart(loader) {
  if (loader.chip.CHIP_NAME !== 'ESP32-C5') {
    await loader.transport.setDTR(false)
    await loader.transport.setRTS(true)
    await sleep(100)
    return loader.transport.setRTS(false)
  }
  // After a reset over USB the C5 may hang in its boot ROM; its watchdog resets all of it.
  await loader.writeReg(C5_WATCHDOG + 0x18, 0x50d83aa1)
  await loader.writeReg(C5_WATCHDOG + 0x04, 2000)
  await loader.writeReg(C5_WATCHDOG, 0xd0000102)
  await sleep(600)
}

export async function flash(port, { erase, onStart, onProgress }) {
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
    const refuse = async (kind, detail) => {
      await restart(loader).catch(() => {})
      throw new Problem(kind, detail)
    }
    const chip = loader.chip.CHIP_NAME
    if (!IMAGES[chip]) await refuse('chip', chip)
    const image = await loadImage(chip)
    if (!image) await refuse('firmware')
    const size = await loader.detectFlashSize()
    if (size && bytes(size) < image.length) await refuse('size', size.replace(/\D/, ' $&'))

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
      await restart(loader)
    } catch {
      throw new Problem('lost')
    }
  } finally {
    await transport.disconnect().catch(() => {})
  }
}

// A restart brings the C5 back as a new port, the one from before stays lost.
async function returned(port) {
  if (port.connected !== false) return port
  const { usbVendorId, usbProductId } = port.getInfo()
  const ports = await navigator.serial.getPorts()
  const same = (other) =>
    other.connected &&
    other.getInfo().usbVendorId === usbVendorId &&
    other.getInfo().usbProductId === usbProductId
  return ports.find(same) ?? port
}

let followed

// The bridge reads this line over USB, tries the WLAN and keeps it once it is in.
export async function configure(values) {
  const writer = followed.writable.getWriter()
  try {
    await writer.write(new TextEncoder().encode('CONFIG ' + JSON.stringify(values) + '\n'))
  } finally {
    writer.releaseLock()
  }
}

// Follows what the bridge reports over USB until it is in the WLAN.
export async function follow(port, { onSetup, onConfig, onOnline, stopped }) {
  let reset = true
  while (!stopped()) {
    let reader
    try {
      port = followed = await returned(port)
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
          const config = line.match(/CONFIG: (trying|saved|failed)(?: (\w+))?/)
          const online = line.match(/ONLINE http:\/\/([\d.]+)/)
          if (setup) onSetup({ name: setup[1], password: setup[2] })
          if (config) onConfig(config[1], config[2])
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
