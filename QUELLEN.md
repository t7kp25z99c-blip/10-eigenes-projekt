# Datenquellen

Dieser Ordner ist absichtlich leer. Legt hier eure Testdaten ab und tragt jede Quelle in die Tabelle ein.

| Datei oder Ordner | Inhalt | Herkunft und Lizenz |
|---|---|---|
| [z. B. testfaelle/] | [Was ist drin?] | [Quelle, Link, Lizenz] |

## Regeln
- Nur öffentliche, offen lizenzierte oder selbst erfundene Daten. Niemals echte Patientendaten.
- Die Lizenz vor dem Herunterladen prüfen und hier notieren. CC BY verlangt die Namensnennung.
- Große Datensätze verlinken statt hochladen. Eine Auswahl von 10 bis 20 Fällen reicht für den Hackathon.

## Wo ihr suchen könnt
| Quelle | Was es dort gibt |
|---|---|
| [Zenodo](https://zenodo.org) | Forschungsdaten aller Fächer, Lizenz je Datensatz angegeben |
| [PhysioNet](https://physionet.org) | Medizinische Signal- und Klinikdaten, teils frei, teils nur mit Zugang |
| [Mendeley Data](https://data.mendeley.com) | Forschungsdaten, darunter viele medizinische Bilddatensätze |
| [Wikimedia Commons](https://commons.wikimedia.org) | Einzelbilder, Lizenz je Bild angegeben |
| Use Cases 04, 06, 07, 09 | GraSCCo: 62 synthetische deutsche Arztbriefe (CC BY 4.0) im Ordner `daten/grascco/` |

Prompt für die Suche:
```
Suche offene, frei lizenzierte Datensätze für folgendes Thema: [Thema]. Nenne je Quelle Inhalt, Größe, Lizenz und ob ein Konto nötig ist. Lade nichts herunter, bevor ich zustimme.
```

Eigene Testfälle zu erfinden geht oft am schnellsten:
```
Erfinde drei realistische, vollständig fiktive Testfälle für [Thema] im Format [Text / JSON / Tabelle] und lege sie in daten/ ab. Markiere in jeder Datei, dass der Fall erfunden und medizinisch nicht geprüft ist.
```
