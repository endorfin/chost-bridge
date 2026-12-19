# CHOST-Brücke

Mit der CHOST-Brücke läuft die CHOST-Zeitnahme des [Carrera Hybrid Racing Club](https://carrera-hybrid-racing-club.de) in jedem Browser, auch in Safari auf iPhone und iPad.

Ohne sie erreicht eine Webseite den CHOST nur in Chrome und Edge. Die Brücke ist ein kleiner ESP32-S3 oder ESP32-C5 in deinem WLAN, der den CHOST mit der Seite verbindet.

![Die Seite der Brücke](screenshots/bridge.png)

## Was du brauchst

- einen ESP32-S3 oder ESP32-C5 mit mindestens 4 MB Speicher, zum Beispiel den Seeed Studio XIAO ESP32-C5.
- ein USB-Kabel, das auch Daten überträgt
- einen Computer mit Chrome oder Edge, nur zum Aufspielen
- den CHOST im selben WLAN (2,4 GHz)

## Einrichten

### 1. Firmware aufspielen

1. Schließ den ESP per USB an und öffne **[die Seite zum Aufspielen](https://endorfin.github.io/chost-bridge/)** in Chrome oder Edge.
2. Klick auf „Aufspielen“ und wähl den ESP im Fenster des Browsers aus.

![Die Seite zum Aufspielen](screenshots/flash.png)

War schon eine Brücke drauf, bleiben WLAN und Kopplungen erhalten.

### 2. Mit dem WLAN verbinden

Nach dem Aufspielen fragt die Seite nach deinem WLAN, dem Kennwort und der Adresse des CHOST. Klick auf „Verbinden“, die Brücke bekommt die Daten über das USB-Kabel.

![WLAN über das USB-Kabel eintragen](screenshots/wifi-usb.png)

Erscheint das Formular nicht, oder willst du es lieber am Handy machen, geht es über das WLAN der Brücke:

1. Die Seite zeigt dir Name und Kennwort eines WLANs, das die Brücke geöffnet hat. Verbinde dich damit.
2. Öffne die Einrichtung unter <http://192.168.4.1>.
3. Klick neben „WLAN“ auf „Suchen“ und wähl dein WLAN aus der Liste, oder tipp den Namen ein. Trag das Kennwort und die Adresse des CHOST ein und klick auf „Speichern und neu starten“.

![WLAN auf der Seite der Brücke suchen](screenshots/wifi-scan.png)

### 3. Koppeln

1. Öffne die Seite der Brücke. Steckt sie noch am Computer, zeigt dir die Seite zum Aufspielen einen Knopf dafür. Sonst steht ihre Adresse in deinem Router unter `chost-bridge`.
2. Kopier dort die „Adresse für die Zeitnahme“ und trag sie in der App ein.
3. Drück in der App und auf der Seite der Brücke auf „Koppeln“.
4. Zeigen beide denselben Code, klick auf „Code stimmt, erlauben“.

![Eine App möchte zugreifen](screenshots/pairing.png)

## Aktualisieren

Gibt es eine neue Version, zeigt die Seite der Brücke sie an. Klick auf „Installieren“, das dauert etwa eine Minute. WLAN und Kopplungen bleiben erhalten. Von selbst aktualisiert sich die Brücke nie.

![Eine neue Version ist da](screenshots/update.png)

Läuft die neue Version nicht richtig, kehrt die Brücke zur alten zurück.

Alle Versionen stehen unter [Releases](https://github.com/endorfin/chost-bridge/releases).

## Wenn etwas nicht geht

| Anzeige                | Was hilft                                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------------------------- |
| „CHOST nicht gefunden“ | Prüf, ob der CHOST an ist und seine Adresse in den Einstellungen stimmt.                             |
| „Kein Internet“        | Prüf deinen Router.                                                                                  |
| Seite nicht erreichbar | Findet die Brücke 30 Sekunden lang kein WLAN, öffnet sie wieder das Einrichtungs-WLAN aus Schritt 2. |

Ohne die Seite geht es auch mit dem [esptool](https://espressif.github.io/esptool-js/): [`chost-bridge-setup.bin`](https://github.com/endorfin/chost-bridge/releases/latest/download/chost-bridge-setup.bin) an Adresse `0x0` aufspielen. Das löscht WLAN und Kopplungen.

Andere Probleme melde bitte als [Issue](https://github.com/endorfin/chost-bridge/issues).
