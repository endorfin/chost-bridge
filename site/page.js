import {
  choosePort,
  configure,
  flash,
  follow,
  loadVersion,
  Problem,
  supported
} from './bridge.js'

const PROBLEMS = {
  busy: 'Der Anschluss ist belegt. Schließ andere Programme, die den ESP benutzen.',
  silent:
    'Der ESP antwortet nicht. Halt BOOT gedrückt, drück kurz RESET, lass BOOT los und versuch es nochmal.',
  chip: 'Die Brücke braucht einen ESP32-S3 oder ESP32-C5. Angeschlossen ist ein anderer Chip: ',
  size: 'Die Brücke braucht 4 MB Speicher. Der angeschlossene ESP hat nur ',
  lost: 'Die Verbindung ist abgebrochen. Prüf das Kabel und versuch es nochmal.',
  firmware: 'Die Firmware ließ sich nicht laden. Prüf dein Internet.'
}

const WIFI_PROBLEMS = {
  password: 'Das Kennwort stimmt nicht.',
  network: 'Die Brücke findet dieses WLAN nicht. Prüf den Namen.',
  other: 'Die Brücke kam nicht ins WLAN. Versuch es nochmal.'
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
  wifi: ['WLAN eintragen', 'Die Brücke bekommt die Daten über das USB-Kabel.'],
  joining: ['Die Brücke verbindet sich', 'Das dauert bis zu einer halben Minute.'],
  setup: ['Mit diesem WLAN verbinden', 'Die Brücke hat dafür ein eigenes WLAN geöffnet.'],
  online: [
    'Die Brücke läuft',
    'Öffne ihre Seite und koppel sie mit der App. Das Kabel brauchst du nur noch für Strom.'
  ],
  failed: ['Das hat nicht geklappt', '']
}

const STEP = { connecting: 0, writing: 1, booting: 1, wifi: 2, joining: 2, setup: 2, online: 3 }

const at = (id) => document.getElementById(id)
const icons = ['usb', 'load', 'wifi', 'link']
let step = 0
let run = 0
let now = 'start'
let waiting
// False once the bridge did not answer over USB: then only its own WLAN is left.
let usbAnswers = true

function offered(part, where) {
  if (!part.dataset.at.split(' ').includes(where)) return false
  return usbAnswers || !part.classList.contains('choice')
}

function show(where) {
  now = where
  // A failure leaves the steps where they were.
  step = where === 'start' ? 0 : (STEP[where] ?? step)
  const [title, note] = TEXTS[where]
  at('title').textContent = title
  at('note').textContent = note
  at('go').textContent = where === 'failed' ? 'Nochmal versuchen' : 'Aufspielen'
  for (const part of document.querySelectorAll('[data-at]')) {
    part.hidden = !offered(part, where)
  }
  at('wifi-name').required = at('wifi-host').required = where === 'wifi'
  for (const way of document.querySelectorAll('[data-way]')) {
    way.setAttribute('aria-pressed', String(way.dataset.way === where))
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

function refuse(reason) {
  clearTimeout(waiting)
  at('wifi-problem').textContent = WIFI_PROBLEMS[reason] ?? WIFI_PROBLEMS.other
  at('wifi-problem').hidden = false
  show('wifi')
}

function unanswered() {
  usbAnswers = false
  show('setup')
}

async function join() {
  at('wifi-problem').hidden = true
  show('joining')
  clearTimeout(waiting)
  try {
    await configure({
      ssid: at('wifi-name').value.trim(),
      password: at('wifi-password').value,
      host: at('wifi-host').value.trim()
    })
    waiting = setTimeout(unanswered, 4000)
  } catch {
    unanswered()
  }
}

async function go() {
  const mine = ++run
  const erase = at('erase').checked
  usbAnswers = true
  let port
  try {
    port = await choosePort()
  } catch {
    return
  }
  try {
    show('connecting')
    at('progress').value = 0
    await flash(port, {
      erase,
      onStart: () => show('writing'),
      onProgress: (percent) => (at('progress').value = percent)
    })
    show('booting')
    await follow(port, {
      onSetup({ name, password }) {
        at('ssid').textContent = name
        at('password').textContent = password
        if (now !== 'booting') return
        show(usbAnswers ? 'wifi' : 'setup')
      },
      onConfig(state, reason) {
        usbAnswers = true
        clearTimeout(waiting)
        if (state === 'trying') waiting = setTimeout(() => refuse('other'), 50000)
        if (state === 'failed') refuse(reason)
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
at('wifi-form').onsubmit = (event) => {
  event.preventDefault()
  if (now === 'wifi') join()
}
at('wifi-reveal').onchange = () =>
  (at('wifi-password').type = at('wifi-reveal').checked ? 'text' : 'password')
for (const way of document.querySelectorAll('[data-way]')) way.onclick = () => show(way.dataset.way)
show(supported() ? 'start' : 'unsupported')
loadVersion()
  .then((version) => (at('version').textContent = version))
  .catch(() => {})
