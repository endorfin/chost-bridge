import { choosePort, flash, follow, loadFirmware, Problem, supported } from './bridge.js'

const PROBLEMS = {
  busy: 'Der Anschluss ist belegt. Schließ andere Programme, die den ESP benutzen.',
  silent:
    'Der ESP antwortet nicht. Halt BOOT gedrückt, drück kurz RESET, lass BOOT los und versuch es nochmal.',
  chip: 'Die Brücke braucht einen ESP32-S3. Angeschlossen ist ein anderer Chip: ',
  size: 'Die Brücke braucht 4 MB Speicher. Der angeschlossene ESP hat nur ',
  lost: 'Die Verbindung ist abgebrochen. Prüf das Kabel und versuch es nochmal.',
  firmware: 'Die Firmware ließ sich nicht laden. Prüf dein Internet.'
}

const TEXTS = {
  start: ['ESP anschließen', 'Steck ihn per USB an und wähl ihn im nächsten Fenster aus.'],
  unsupported: [
    'Öffne die Seite in Chrome oder Edge',
    'Nur diese Browser erreichen den ESP über USB, und nur am Computer.'
  ],
  connecting: ['Verbinde mit dem ESP', ''],
  writing: ['Firmware wird aufgespielt', 'Lass das Kabel stecken.'],
  booting: ['Der ESP startet', 'Passiert nichts, drück am ESP kurz auf RESET.'],
  setup: ['Mit diesem WLAN verbinden', 'Die Brücke hat dafür ein eigenes WLAN geöffnet.'],
  online: [
    'Die Brücke läuft',
    'Öffne ihre Seite und koppel sie mit der App. Das Kabel brauchst du nur noch für Strom.'
  ],
  failed: ['Das hat nicht geklappt', '']
}

const STEP = { connecting: 0, writing: 1, booting: 1, setup: 2, online: 3 }

const at = (id) => document.getElementById(id)
const icons = ['usb', 'load', 'wifi', 'link']
let step = 0
let run = 0
let firmware

function show(where) {
  // A failure leaves the steps where they were.
  step = where === 'start' ? 0 : (STEP[where] ?? step)
  const [title, note] = TEXTS[where]
  at('title').textContent = title
  at('note').textContent = note
  at('go').textContent = where === 'failed' ? 'Nochmal versuchen' : 'Aufspielen'
  for (const part of document.querySelectorAll('[data-at]')) {
    part.hidden = !part.dataset.at.split(' ').includes(where)
  }
  document.querySelectorAll('.step').forEach((item, index) => {
    const done = index < step
    item.classList.toggle('done', done)
    item.classList.toggle('now', index === step)
    item.classList.toggle('reached', index <= step)
    item.toggleAttribute('aria-current', index === step)
    item.querySelector('use').setAttribute('href', '#' + (done ? 'check' : icons[index]))
  })
}

async function go() {
  const mine = ++run
  const erase = at('erase').checked
  let port
  try {
    port = await choosePort()
  } catch {
    return
  }
  try {
    show('connecting')
    firmware ??= await loadFirmware()
    at('progress').value = 0
    await flash(port, firmware.image, {
      erase,
      onStart: () => show('writing'),
      onProgress: (percent) => (at('progress').value = percent)
    })
    show('booting')
    await follow(port, {
      onSetup({ name, password }) {
        at('ssid').textContent = name
        at('password').textContent = password
        show('setup')
      },
      onOnline(url) {
        at('page').href = url
        at('address').textContent = new URL(url).hostname
        show('online')
      },
      stopped: () => mine !== run
    })
  } catch (error) {
    console.error(error)
    const kind = error instanceof Problem ? error.kind : 'lost'
    at('problem').textContent = PROBLEMS[kind] + (error.detail ?? '')
    show('failed')
  }
}

at('go').onclick = go
show(supported() ? 'start' : 'unsupported')
loadFirmware()
  .then((loaded) => {
    firmware = loaded
    at('version').textContent = loaded.version
  })
  .catch(() => {})
