# CHOST-Brücke

Mit der CHOST-Brücke läuft die CHOST-Zeitnahme in jedem Browser, auch in Safari auf iPhone und iPad.

Ohne sie erreicht eine Webseite den CHOST nur in Chrome und Edge. Die Brücke ist ein kleiner ESP32-S3 in deinem WLAN, der den CHOST mit der Seite verbindet.

![Die Seite der Brücke](screenshot.png)

> Die Brücke ist noch im Test. Im [Carrera Hybrid Racing Club](https://carrera-hybrid-racing-club.de) ist sie noch nicht für alle Mitglieder freigeschaltet.

## Was du brauchst

- einen ESP32-S3 mit mindestens 4 MB Speicher
- ein USB-Kabel, das auch Daten überträgt
- einen Computer mit Chrome oder Edge, nur zum Aufspielen
- den CHOST im selben WLAN (2,4 GHz)

## Einrichten

### 1. Firmware aufspielen

1. Lade [`chost-bridge-setup.bin`](https://github.com/endorfin/chost-bridge/releases/latest/download/chost-bridge-setup.bin) herunter.
2. Schließ den ESP32-S3 per USB an und öffne das [esptool im Browser](https://espressif.github.io/esptool-js/).
3. Klick auf „Connect“, wähl die Datei mit der Adresse `0x0` und klick auf „Program“.

Das löscht alles, was vorher auf dem Gerät war.

### 2. Mit dem WLAN verbinden

1. Starte den ESP neu und klick im esptool unter „Console“ auf „Start“. Dort steht eine Zeile mit `SETUP:`, darin der Name des Einrichtungs-WLANs (`CHOST-Bruecke-…`) und sein Kennwort.
2. Verbinde dich mit diesem WLAN und öffne <http://192.168.4.1>.
3. Trag dein WLAN, das Kennwort und die Adresse des CHOST ein und klick auf „Speichern und neu starten“.

### 3. Koppeln

1. Öffne die Seite der Brücke. Ihre Adresse zeigt dein Router unter `chost-bridge`.
2. Kopier dort die „Adresse für die Zeitnahme“ und trag sie in der App ein.
3. Drück in der App und auf der Seite der Brücke auf „Koppeln“.
4. Zeigen beide denselben Code, klick auf „Code stimmt, erlauben“.

## Aktualisieren

Gibt es eine neue Version, zeigt die Seite der Brücke sie an. Klick auf „Installieren“, das dauert etwa eine Minute. WLAN und Kopplungen bleiben erhalten. Von selbst aktualisiert sich die Brücke nie.

Läuft die neue Version nicht richtig, kehrt die Brücke zur alten zurück.

Alle Versionen stehen unter [Releases](https://github.com/endorfin/chost-bridge/releases).

## Wenn etwas nicht geht

| Anzeige | Was hilft |
| --- | --- |
| „CHOST nicht gefunden“ | Prüf, ob der CHOST an ist und seine Adresse in den Einstellungen stimmt. |
| „Kein Internet“ | Prüf deinen Router. |
| Seite nicht erreichbar | Findet die Brücke 30 Sekunden lang kein WLAN, öffnet sie wieder das Einrichtungs-WLAN aus Schritt 2. |

Andere Probleme melde bitte als [Issue](https://github.com/endorfin/chost-bridge/issues).
