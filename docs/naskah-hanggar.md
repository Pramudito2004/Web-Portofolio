# Naskah Website: Hanggar

Teks website ditulis dalam bahasa Inggris. Catatan untuk Pramudito ditulis dalam bahasa Indonesia dan diberi tanda `>`; catatan ini tidak ikut tampil di website.

Tanda **[CEK n]** berarti fakta itu perlu kamu pastikan. Daftarnya ada di bagian akhir.

---

## 0. Identitas dan navigasi

**Judul tab:** Muhammad Pramudito · Backend Developer & UAV Engineer

**Deskripsi untuk Google:** Backend developer and UAV engineer from Central Java. I build business systems with Laravel and SQL, and ground control software that talks to aircraft over MAVLink.

**Menu:** Aircraft · Control Desk · Logbook · Wall · Contact

**Tombol tetap:** Download CV

**Petunjuk pertama kali:** Scroll to walk through the hangar, or pick a station.

**Petunjuk di HP:** Swipe up to walk through, or tap a station.

---

## 1. Aircraft (pembuka)

**Nama:** Muhammad Pramudito

**Peran:** Backend Developer & UAV Engineer

**Kalimat utama:**
I've built the backend of an HR system used by more than 100 employees, and ground control software that sends commands to a quadplane in flight.

**Tombol:** See the projects · Download CV

### Panel pesawat

**Judul:** Quadplane Tiltrotor

**Teks:**
This is the aircraft my team flew. It takes off straight up like a drone, tilts its rotors forward, then cruises on its wings like a plane. I worked on the software side: flight controller parameters, the hover-to-cruise transition, and mission setup.

**Label pada bagian pesawat:**

| Bagian | Judul | Teks |
|---|---|---|
| Rotor depan | Tilting rotors | Point up for takeoff, forward for cruise. Drag the slider to see the transition. |
| Badan | Flight controller | A Pixhawk board running ArduPilot, configured through Mission Planner. [CEK 1] |
| Sayap | Wing | Carries the weight in cruise, so the motors can work less than they do in hover. |
| Antena | MAVLink | Telemetry comes down and commands go up. This link is where my backend work meets the aircraft. |

**Slider:** Hover ↔ Cruise

**Tombol:** Take it apart · Put it back

**Teknologi:** ArduPilot, Pixhawk, Mission Planner, MAVLink

---

## 2. Control Desk (tiga project unggulan)

**Judul:** Control Desk

**Pengantar:** Three systems I can walk you through in detail. Pick a screen.

### Monitor 1: AI Ground Control Station

**Ringkasan:** Fly a quadplane from a browser, by voice or by text.

**The problem**
During a flight, a pilot has to watch the aircraft and work the ground station at the same time. We wanted the pilot to ask for data or give a command without hunting through menus.

**How it works**
```
Browser  <- JSON over WebSocket ->  Python bridge in MAVProxy  <- MAVLink ->  ArduPilot quadplane
```
- The browser shows the map, flight display, and waypoints. It requests the aircraft's state ten times a second.
- A Python bridge runs inside MAVProxy and translates between the browser and the aircraft.
- Spoken commands such as arm, disarm, take off, and land are matched in the bridge and sent straight to the aircraft. They never wait for the AI.
- Everything else goes to an AI assistant that can answer questions about the flight.

**My part**
I led the programming team and wrote the first version of the WebSocket bridge and the web interface. [CEK 2]

**Built on**
MAVProxy and its open-source AI chat module. Our team added the WebSocket bridge, the web interface, and the direct voice commands.

**Where it was used:** KRTI 2025, Indonesia's national flying robot contest

**Teknologi:** Python, WebSocket, JavaScript, MAVLink, MAVProxy, OpenAI API

**Tautan:** View code

> Versi lama menulis "PX4". Kuganti, karena mode di kodenya (QLOITER, QLAND) adalah mode ArduPilot. Klaim "first" dari CV sengaja tidak kupakai, karena sulit dibuktikan kalau ditanya.

### Monitor 2: Akasha Planner

**Ringkasan:** A ground control station that fits on an Android device.

**The problem**
A laptop is awkward on a flying field. The team needed to monitor and command the aircraft from something they could hold.

**What it does**
- Shows live telemetry from the aircraft
- Arms, disarms, and changes flight modes
- Manages missions

**My part**
I led development and wrote the MAVLink layer that sends commands to the aircraft and reads its telemetry back.

**Result**
Registered as a copyrighted computer program in Indonesia (HAKI EC002024185112). It contributed to our 2nd place at KRTI 2024 Region 1.

**Teknologi:** Kotlin, Java, MAVLink, Android [CEK 3]

> Nomor EC adalah pencatatan ciptaan, jadi sebutannya "copyright", bukan "patent".

### Monitor 3: Human Resource Information System

**Ringkasan:** Daily HR work for more than 100 employees, in one system.

**The problem**
PT Indarchi Architect Team needed one place for personnel records, attendance, project management, and reporting.

**My part**
I was one of the backend developers in a 10-person intern team.
- Designed the database structure
- Built controllers and REST API endpoints
- Wrote the business rules, data validation, and role-based access
- Tuned queries so reporting pages stay fast
- Deployed the system with a teammate

**Result**
The system went live and is used by more than 100 employees.

**Teknologi:** Laravel, Inertia.js, MySQL, REST API

**Keterangan tautan:** Internal system. I'm happy to walk through the design on a call.

### Penutup meja

**Tautan:** All projects

---

## 3. Logbook (pengalaman dan keahlian)

**Judul:** Logbook

### Experience

**Software Engineer Intern, PT Indarchi Architect Team** · 2025 – 2026 [CEK 4]
Backend development for the company's HR system, from database design to deployment.

**Head of Programming and GCS Division, Bengawan Unmanned Vehicle Team** · 2024 – 2025
Led the division across four UAV teams. Set the technical direction and Git workflow, and worked with the electronics and airframe groups to test the flight control systems before each competition.

**Mobile Development Graduate, Bangkit Academy** · 2024
Four-month Android program led by Google, GoTo, and Traveloka. Our team of six built an AI mental health app and scored 89.4 out of 100.

### Education

**Bachelor of Computer Science, Universitas Sebelas Maret** · 2022 – 2026
GPA 3.63 / 4.00

### Toolbox

| Kelompok | Isi |
|---|---|
| Backend | Laravel, Node.js with Next.js, Python, REST API, MySQL, PostgreSQL |
| UAV | ArduPilot, MAVLink, MAVProxy, Mission Planner |
| Frontend and mobile | JavaScript, TypeScript, Vue.js, Inertia.js, Kotlin, Java |
| Tools | Git, Docker |

---

## 4. Wall (penghargaan dan foto)

**Judul:** The Wall

**Pengantar:** Competitions, research, and long nights getting the aircraft ready.

### Penghargaan

| Judul | Teks |
|---|---|
| 2nd Place, KRTI 2024 Region 1 | National flying robot contest, with Bengawan UV |
| Top 10 Finalist, Indonesia Aerospace Hackathon 2025 | |
| Registered Software Copyright | Akasha Planner, HAKI EC002024185112 |
| First-Author Publication, 2026 | Forecasting how players feel about Steam games, from 150,000 reviews of 15 titles. Journal of Embedded Systems, Security and Intelligent Systems (SINTA 2). [CEK 5] |

**Tautan publikasi:** View code and data

### Foto

| File | Keterangan |
|---|---|
| tf quadplane tiltrotor | Quadplane test flight, 2024 |
| testing at and voice command | Testing the antenna tracker and voice commands [CEK 6] |
| krti 2025 demos | Presenting to the judges, KRTI 2025 |
| krti 2024 demonstration | Aircraft inspection, KRTI 2024 |
| Mobile Ground Control Station Development | Building the mobile ground control station [CEK 6] |
| Indonesia Aerospace hackathon 2025 | Indonesia Aerospace Hackathon, 2025 |
| Exhibition – Team TD Booth | Team TD exhibition booth, 2024 |
| mengisi materi magang bengawan uv | Teaching new Bengawan UV interns, 2024 |

---

## 5. Runway (kontak)

**Judul:** Cleared for takeoff

**Teks:**
I'm open to backend and UAV software roles, freelance projects, and collaborations. Tell me what you're building.

**Tombol utama:** Email me (pramudito.work123@gmail.com)

**Tombol lain:** Download CV · LinkedIn · GitHub

**Setelah email disalin:** Email address copied

> Nomor HP sengaja tidak kutampilkan supaya tidak diambil bot spam. Nomornya tetap ada di CV.

---

## 6. Halaman /projects

**Judul:** All Projects

**Pengantar:** Everything I've built that's worth opening. The first four are the ones I can discuss in the most depth.

**Filter:** All · UAV · Backend & Web · Mobile · AI & Data

**Urutan:** AI Ground Control Station, Akasha Planner, HRIS, Quadplane Tiltrotor, lalu:

**Wernasari Batik** · Backend & Web
An online batik store built with one other developer. It covers the product catalog, cart, orders, and an admin dashboard.
Laravel, Vue.js, MySQL

> Jangan pasang tautannya sebelum sertifikat situsnya diperbarui.

**Steam Review Forecasting** · AI & Data
My published research. It scores the sentiment of 150,000 Steam reviews with BERT, then forecasts how players will feel four weeks ahead. The forecast error was 16% lower than a naive baseline.
Python, BERT, BERTopic

**SuiPulse** · Backend & Web
A digital inheritance vault on the Sui blockchain. If the owner stops checking in, the smart contract passes the assets to a registered heir.
Move, TypeScript, React

**BookIt** · Backend & Web
A team project for selling event tickets online, with Midtrans payments and QR tickets. I set up the project and worked on the ticket pages and customer dashboard. [CEK 7]
Next.js, PostgreSQL, Prisma

**HealLink** · Mobile
A journaling app that reads your entries and suggests ways to look after your mental health.
Kotlin, Retrofit, Room

**ChitChat** · Mobile
A real-time Android chat app with OTP login and image messages.
Kotlin, Firebase

**Teman Klinik** · AI & Data
A clinic web app that stores its knowledge as an ontology and answers queries from it.
Python, Flask, OWL/RDF

**Computer Vision Experiments** · AI & Data
Real-time object and color detection from a camera feed.
Python, OpenCV, YOLOv4

> Kusarankan menghapus PathSync (deskripsinya tidak menjelaskan gunanya) dan Flappy Bird (tidak mendukung posisimu).

---

## 7. Teks pendukung

| Situasi | Teks |
|---|---|
| 3D sedang dimuat | Opening the hangar… |
| Perangkat tidak mendukung 3D | You're seeing the lightweight version. All the content is here. |
| Tombol kualitas | Graphics: High · Low |
| Tombol tanpa animasi | Reduce motion |
| Halaman tidak ditemukan | This page isn't in the hangar. Back to the start |
| Keterangan model untuk pembaca layar | 3D model of a white and red quadplane with four rotors and an inverted V tail |

---

## Yang perlu dicek

1. **Board:** apakah benar Pixhawk? Kalau tahu tipenya (misalnya Pixhawk 6C), tulis di sini.
2. **Peranmu di AI GCS:** riwayat Git menunjukkan kamu yang pertama memasukkan jembatan WebSocket dan antarmuka web. Apakah kamu juga yang menulisnya?
3. **Akasha Planner:** CV menulis Kotlin dan Java, sedangkan website lama menulis Kotlin, Python, MAVSDK, Raspberry Pi, dan ROS. Mana yang benar?
4. **Magang Indarchi:** satu CV menulis 2025, satunya 2025 – 2026.
5. **Publikasi:** satu CV menulis "accepted", satunya "published". Kalau sudah terbit, kirim tautannya.
6. **Foto:** apakah alat di foto itu antenna tracker? Dan apakah Mobile GCS dibuat tahun 2023 (data lama) atau 2024?
7. **BookIt:** apakah penjelasan bagianmu sudah benar?

## Gambar yang dibutuhkan

| Prioritas | Gambar |
|---|---|
| Wajib | AI GCS: tampilan peta dan HUD, 1–3 gambar |
| Wajib | Akasha Planner: layar utama, 1–3 gambar |
| Wajib | HRIS: dashboard dengan data contoh, seizin perusahaan |
| Sangat membantu | Quadplane tim dari depan, atas, dan dekat rotor miring |
| Boleh menyusul | Wernasari Batik: halaman katalog |
