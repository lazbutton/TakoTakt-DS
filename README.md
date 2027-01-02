# <img src="icon.gif" width="32" height="32" alt=""> TakoTakt DS

**A synthesizer, chord editor and step sequencer for the Nintendo DS, synced to a Mac over Wi-Fi with network MIDI (RTP-MIDI).**

![Platform: Nintendo DS](https://img.shields.io/badge/platform-Nintendo%20DS-c4161c)
![SDK: BlocksDS 2.0](https://img.shields.io/badge/SDK-BlocksDS%202.0-2b6cb0)
![Language: C11](https://img.shields.io/badge/language-C11-555)
![MIDI: RTP-MIDI](https://img.shields.io/badge/MIDI-RTP--MIDI-e9a23b)

<img src="docs/capture-lecture.jpg" width="256" align="right" alt="TakoTakt DS playing, Steps page (capture from the UI test)">

- **Synth**: 12 voices shared by 4 tracks, or 14 on a single instrument; a *Processeur* setting (Réglages › Lecture, saved per machine) trades them for CPU headroom (*Léger*: 8, or 10) or, on iPhone only, for 32 voices and finer oscillators (*Max*, the iPhone's default). Two alias-free oscillators in Mix, Sync, FM or Ring mode, plus sub-oscillator, drive (soft, hard or folding), lo-fi, a resonant filter (LP at 12 or 24 dB, BP, HP, notch), 3 envelopes (volume, filter, and pitch or FM index), each with a hold and a curve, 2 LFOs (free or synced to the tempo, eight shapes including a sidechain-like pump, fade-in, routed to pitch, filter, volume, and pulse width, FM or pan), glide, 1–4 voice unison and ping-pong delay. 159 presets in ten families (pads, basses, keys, stabs, leads, bells, voices, textures, percussion, sound effects), from a PWM pad, a wobble bass and an FM electric piano to a kalimba, a theremin, an accordion, a gong, a singing bowl and a cowbell. Presets are only settings: none adds to the audio code. On the Sound page, tapping the preset name opens a picker of eight presets per page (a held preset sounds while you hold it); L + ‹ › jumps from one family to the next. The last family, *Carte*, lists the sounds made in TakoTakt Lab (`.son` files in `takotakt/sons/` on the card): patches (hollow dot) load like any preset, samples (solid dot) play as they are (see below). Levels, pan and delay can be changed while playing without clicks.
- **Samples**: a track can play a sample made in [TakoTakt Lab](#takotakt-lab-the-sound-editor) instead of its two oscillators; its filter, envelopes, LFO and delay still apply. Samples are `.son` files in `takotakt/sons/` on the card. A project stores only their file names, so copy the files too when you move a project to another console. A project's samples can take up to 2,048 KB of memory in all. If one is missing, damaged or doesn't fit, the track plays its patch and the screen says so. Pick one like any other sound, in the *Carte* family of the sound browser: tap once to hear it, again (or A) to give it to the track; one that doesn't fit is refused with its weight and what is left. The Son page then shows *Sample* instead of *Osc*: its zones and loop length, semitones and fine tune (they transpose the whole sample), and whether notes start at its head or straight in the loop.
- **Sampler**: the rule is *iPhone first, the DS plays what it can*. On iPhone, a sample can be read as a **grain cloud** (*Grain* tab: size, density, position, speed, freeze, four random spreads, grain shape, window, intervals, reversed grains, up to 200 grains at once, a second sample mixed in, grains locked to the tempo and swing, loops that follow the tempo, a position per step), played by finger in Live along with *Gel* (freeze) and *Bégaiement* (stutter), and sent through a **granular delay**. *Réglages › Rendus* renders the whole set to a WAV file to share, or a few bars of a track back into the Lab. Everywhere, the DS included: samples played backwards, wavetables made in the Lab, **drums that play samples** with choke groups, and a sound browser with favourites, tags, search, rename, duplicate and delete. A DS that opens an iPhone project plays its clouds straight through and says so once. The *Le sampler* section of [`LISEZMOI.md`](LISEZMOI.md) (French) has the details.
- **Drums**: kick, snare and hi-hat, with 61, 51 and 54 sounds to pick from (drum machines, sub, techno, tek, hard, acoustic, hands, cymbals, percussion, effects). The first ones have their own code; the 151 others are recipes for one layered engine, `source/coeur/fabrique.h`. Among the first, sounds tuned on measured hardtek tracks: two kicks, *Tek* (a short pitch drop, then a saturated note with a harmonic grain, held at full level for the first quarter of its length) and *Zap* (a long pitch drop, from pure to saturated), a *Tek* snare (band-limited noise, gated) and a *Tek* hi-hat (band-limited noise, wide or narrow, with nothing below). They are rendered ahead of time in integer math and replayed without using any synth voice. They get a drum machine page (one drum at a time on the touch screen, all three on the top screen) and a sound page, also one drum at a time (pick one of its sounds, then tone, volume, delay send, mute).
- **Chords**: a progression of up to 16 chords with 21 qualities, inversions, voicings, keys and modes. It can also learn a chord played on a MIDI keyboard.
- **Sequencer**: 4 tracks (Chords, Bass, Arpeggio, Melody) that follow the progression, plus a drum track. Each track has 1 to 64 steps, shown in pages of 16; a new page starts as a copy of the pattern. Each step has velocity, length and probability. A drum step can hit one, two or three times, evenly spread over the step (two hits make 32nd notes, for rolls). Swing goes from 50 to 75 %.
- **Two modes, Compo and Live**, swapped with the R trigger. Compo is for writing the song. Live plays it as a set of up to 8 scenes (what plays, a cycle length in bars). Each scene loops until *Next*, and the next one starts on the downbeat of a bar, after 4 bars, or at the end of the cycle. Live also has pads to mute or solo tracks and drums, gestures to hold (break, snare roll, delay throw, an XY filter; on iPhone, a grain cloud under the finger, freeze and stutter), a mixer, and a dashboard on the top screen.
- **MIDI**: one channel per track to the Mac, internal or external clock. Messages are timestamped to the sample frame and sent 62 ms early, so Wi-Fi hiccups don't reach the Mac.
- **To the Mac**: *Réglages › Projet › Mac* sends the current project and its samples over Wi-Fi to TakoTakt Atelier, the Mac app (`mac/`), which opens it.
- **Ensemble**: several DSes play together, either over the DS's local wireless (no router) or through a Wi-Fi router, which also lets an emulator on a phone follow a real DS. One DS leads with its tempo, start/stop and chord progression, and up to 15 others follow it to the sample frame. Each DS keeps its own steps and sounds, and can play its own set in Live. The leader can also send its whole project to the followers, who open it, save it to their card or ignore it. Through a router, a DS (typically an emulator on a phone) can instead be a **mirror**: it replays everything the leader plays, at the same time, and shows the leader's screens.
- **Interface**: the top screen is a display (piano roll, chord strip, voices, levels; in Live, the set dashboard) and the bottom screen a control panel. In Compo, touch targets are at least 24 × 22 pixels, sub-pages included (Wi-Fi networks, the on-screen keyboard), and each page shows one settings panel at a time. Four accent colours to choose from.
- **Projects**: up to 500 named projects on the flashcart's SD card, each in a file named after it in snake_case (`mon_morceau.sds`). Older file versions still load.
- **Headphone out**: stereo, mono + click track (lets the [TakoTakt](#related) Mac app follow the tempo), or split (synth left, drums right).
- **iPhone (prototype)**: the same C code built natively for iPhone, with no emulator (`ios/`). The demo, the whole UI, the Mac session and the router ensemble all work, including mirroring a DS, and the app updates itself from this repository's GitHub releases. It holds both TakoTakt DS and TakoTakt Lab: swipe the top screen to go from one to the other, and a sound saved in the Lab is in TakoTakt DS right away. See [Run it on iPhone](#run-it-on-iphone-prototype).
- **TakoTakt Atelier on iPhone and iPad (prototype)**: the Atelier's engine compiled as a library, with its own touch interfaces in a web view (`mac/iphone/`, `make -C mac iphone`): one for the iPad, one for the iPhone, held upright (eight arms, one per track), which shows the song full screen when turned sideways. Same `.atelier` files as on the Mac. Both record a sample in time with the song (microphone, audio input, the whole mix or one track), play an external synth over MIDI, and run its sound back through a track's filters and effects (tested against simulated inputs and ports only). An installed app can update itself from the repository's `atelier-iphone-N` releases (long-press the app icon, *Update*); none has been published yet. Run in the simulator, and briefly on an iPhone 14 Pro, where the demo played and the load test held the Mac's sound quality.
- **First-generation iPad mini (iOS 9, prototype)**: the iPhone app's consoles under an Objective-C shell, built for armv7 without Xcode (`ipad/`): TakoTakt DS and TakoTakt Lab, a copy of the app's folder in iCloud Drive. The DS pixels are scaled by whole numbers, in landscape or portrait. See [Run it on a first iPad mini](#run-it-on-a-first-ipad-mini-ios-9).
- **Nintendo 3DS (prototype)**: the same C code again, as a native homebrew app (`3ds/`). See [Run it on a 3DS](#run-it-on-a-3ds-prototype).

The screens are in English, the code in French. The full user manual, with every control and measurement, is in [`LISEZMOI.md`](LISEZMOI.md).

<br clear="right">

## Quick start

### Requirements

| | |
|---|---|
| **Host** | macOS on Apple Silicon (tested). Linux should work for the ROM and the tests (untested). |
| **SDK** | [Wonderful Toolchain](https://wonderful.asie.pl/wiki/doku.php?id=getting_started) + [BlocksDS](https://blocksds.skylyrac.net/docs/setup/) 2.0 |
| **Emulator** | [melonDS](https://melonds.kuribo64.net/) |
| **Tests** | A host C compiler (`cc`, Clang or GCC) with AddressSanitizer |
| **Hardware** *(optional)* | DS, DS Lite or DSi, and a flashcart (e.g. R4) with a microSD card |

### 1. Install BlocksDS

Install the [Wonderful Toolchain](https://wonderful.asie.pl/wiki/doku.php?id=getting_started), then add BlocksDS:

```bash
export PATH=/opt/wonderful/bin:$PATH
wf-pacman -Syu wf-tools
wf-config repo enable blocksds
wf-pacman -Syu
wf-pacman -S blocksds-toolchain
```

The `Makefile` expects BlocksDS in `/opt/wonderful/thirdparty/blocksds/core`. To use another location, run `make BLOCKSDS=/path/to/core`.

### 2. Build and run

```bash
git clone https://github.com/lazbutton/TakoTakt-DS.git
cd TakoTakt-DS
make                           # → takotakt.nds
open -a melonDS takotakt.nds   # on Linux: melonDS takotakt.nds
```

The first boot loads a demo song. Press **START** to play it.

To save projects in melonDS, give it an SD card: Config › Emu settings › DLDI, tick "Enable DLDI (for homebrew)", pick an SD card image (created if missing) and, to see the files from your computer, "Sync SD to folder". Without a card the ROM shows "Pas de carte" (no card). Delta on iOS has no such setting, but its melonDS core reads a hidden `Cores/melonDS/melonDS.ini`: `sh outils/carte_delta.sh` writes that file and an empty SD image to copy next to it (steps in `LISEZMOI.md`, « Dans Delta (iPhone) »; not yet tried on a phone).

### 3. Run the tests

No DS is needed: everything below runs on the host, under ASan and UBSan.

```bash
make -C essais           # the core, the card, the apps
make -C pieuvre/essais   # the interface
```

| Program | What it checks |
|---|---|
| `essais/essais` | The core: synth, chords, sequencer, clock, RTP-MIDI against a fake Mac, the ensemble (a follower against a leader, two drifting clocks), the mirror (a leader and its mirror packet by packet, with lost packets, and in a model of an emulator), sending a project over a lossy link, project files, fuzzing. It also writes `essais/demo.wav` and `essais/batterie.wav` for listening. `./essais prereglages` (in `essais/`) runs no test: it writes one WAV per preset in `essais/prereglages/`, each playing the same short phrase. `./essais tekno` runs no test either: it writes four hardtek projects (`essais/tekno-1.sds` to `tekno-4.sds`, which can be copied to the card's `takotakt/projets/` folder) and eight bars of each as audio (`essais/tekno-1.wav` to `tekno-4.wav`). Each one copies four exact bars of a hardtek track with nothing made up: every sound and its place come from a survey of those bars (the level of 27 third-octave bands per eighth of a sixteenth note, the spectral lines of each sound, the track's average kick), compared with the same survey of the render. |
| `essais/carte` | `source/ds/stockage.c` as it runs on the DS, on a host folder (`essais/carte-essai/`, removed afterwards; `essais/hote/fat.h` stands in for libnds): files named after their project, same-name copies, renames, files copied from a computer, names that would escape the folder, Lab sounds (patches, samples, damaged files), and the upgrade of older cards (numbered files, settings with a project number). |
| `essais/samples_projet` | A project's samples (`source/ds/samples.c` and `stockage.c` as they run on the DS, on a host folder): a project loaded from the card plays bit for bit as if its samples were handed straight to the synth; missing, damaged, newer, patch-only or too heavy files leave the track on its patch; memory is counted, shared and given back; a waiting track goes silent within 20 ms without a click; then 400 random projects while playing. |
| `essais/colis` | Sending a project and its samples to TakoTakt Atelier (`source/coeur/colis.c`), against a receiver written in the test, over a link that drops, doubles and reorders packets (up to 30% lost): every byte arrives. Also nobody answering, a receiver that goes silent, a cancelled send, and 200,000 random packets. `./colis ds <port> <x.sds> <sounds folder> [loss %]` is a fake DS over real UDP, used by the Mac app's tests. |
| `essais/reglages`, `essais/reglages_32` | The sound settings added with project version 10, measured on the synth's output (with the DS's voices, then the iPhone's): no step of the drive or the noise jumps; a sound from an older project keeps its drive within 0.16 dB and its noise within 0.7; hold and curve of the three envelopes; every LFO shape, the 13 tempo divisions (never more than 3 thousandths of a cycle off the steps), start on the note, fade-in; the 24 dB filter, its resonance and the notch; subs, drives, lo-fi, noise snap, drift, locked phases; every value's text fits its cell. |
| `essais/fichier_son`, `essais/sample`, `essais/sample_32`, `essais/pile` | The `.son` file, the synth's sample reader (with the DS's voices, then with 32), and TakoTakt Lab's extended unison. |
| `essais/grain`, `essais/wav` | The grain engine, alone then inside the synth, checked against spectra and samples (a frozen sine stays a sine, a cloud at the sound's own speed gives it back, nothing is read outside the sample), and the granular delay. WAV files written and read back in blocks, damaged ones included. `make -C essais cout_grain` measures what 16 to 200 grains cost on this machine. |
| `pieuvre/essais/interface_32` | The UI test built like the iPhone app, for what only exists there (Grain tab, cloud gestures, renders). It runs after `interface`, whose mirror screens it reads back. |
| `pieuvre/essais/interface` | The whole UI on a fake DS (`essais/hote/` stands in for libnds): scripted walkthroughs, then thousands of random inputs. After every frame, the incremental redraw must match a full redraw. Every Compo page is also checked for touch targets under 24 × 22 pixels. Screens are saved to `pieuvre/essais/captures/interface/captures/`, failures as `ECHEC-*.png`. |
| `pieuvre/essais/duel` | Two whole consoles linked by the real ensemble protocol, in simulated time: a leader and its mirror, DS or iPhone, both ways; a leader and a follower. |
| `pieuvre/essais/interface_fin` | The UI test, drawn as the iPhone app draws it (`ios/TakoTaktDS/crayon.c`): on every full redraw, the fine image must equal the one built piece by piece, and must show nothing more and nothing less than the DS image. |
| `labo/essais/liste` | The Lab's UI test, built with the iPhone app's display list (`ios/TakoTaktDS/liste.c`, which only the Lab uses) in place of `dessin.c`. The app keeps what the UI asks the drawing layer for, zone by zone, to redraw it at the iPhone's resolution. After every frame, each screen's list, replayed in pixels on a blank image, must give back the screen, and the part published for the shell must be enough to do so. Its summary is printed after the UI test's ("0 écarts"). |
| `essais/trois_ds` | The 3DS version (`3ds/source/`) without libctru, on simulated hardware and time: the 5/4 scaling, then the whole app playing the demo with no dropouts, frame times within 1.1 ms (also after the HOME menu and after an 80 ms stall), with and without the DSP. |
| `essais/iphone` | The iPhone app (`ios/TakoTaktDS/*.c`) without its Swift shell. Input arrives as the shell sends it: a press shorter than a frame still counts, touches stay on screen, held keys repeat like libnds. Then the router ensemble over real UDP on the host: three consoles in three processes (leader, mirror, follower), at the *Normal* processor setting (three test-built consoles at *Max* would load the host enough to drop out). As on a real iPhone, the followers have slow outputs: Bluetooth headphones (250 ms) for the mirror, a locked screen for the follower. The leader sees both members and starts the demo. All three play with no dropouts, the followers play at least 80 % of the leader's notes, and the mirror shows the leader's tab bar. Their screens are saved to `essais/captures/iphone-*.png`. Then the app update state (`maj.c`), with the test acting as the Swift shell: every request and answer, including answers that arrive out of turn. Then the *Max* processor, built like the app (`-DNB_VOIX_MAX=32`): 32 voices, and a high FM note at *Normal* then *Max*, whose output spectrum must show 20 dB less aliasing with the harmonics at the same level. Finally a console on its thread, with audio pulled the way the iPhone pulls it: silent when stopped, playing after START, no dropouts, rendered at the rate it is pulled, the screens published, at the iPhone's resolution too (nothing before the shell gives it, everything on the first read, then only what changed), a session with a fake Mac (both OKs, a sync, MIDI packets), then a locked screen (more lead, 2,793-frame pulls, no dropout, the lead coming back down), and *Réglages › Écran* tapped with the stylus: check, then install, requested from the shell; *Réglages › Lecture* with the console at 32 voices during the demo (`essais/captures/iphone-lecture-maximum.png`). The consoles' cards are in `essais/iphone-essai/`, removed afterwards. |
| `essais/fabrique` | The 151 recipe-made drum sounds: each one sounds, peaks and dies out at extreme settings, its three knobs measurably work, none is too close to another. `./fabrique ecouter` writes them as WAV files |
| `essais/deux_jeux` | The iPhone app's two games in one program, linked the way the app links them: the Lab and its copy of the core are built with `LABO` and hidden symbols and merged into a single object (`ld -r`), and the rule fails if that object exports anything but `lab_…`. Switching games: TakoTakt DS stops playing and its console renders nothing while the Lab is on stage, and each game comes back as it was left, with no dropout, six quick switches in a row included. Shared sounds, end to end: the Lab saves a patch, a rendered sample and a microphone take (through the app's microphone layer, fed a synthetic voice); back in TakoTakt DS the sound picker, left open, lists them under *Carte*, and each one, touched twice, is given to the track and heard (same patch, same sample weight and zones). A cloud set in the Lab plays as a cloud, a four-take kit plays key by key and drives a drum, and bars rendered by TakoTakt DS come back through the Lab's IMPORT page. A sample re-rendered under the same name is the one the track plays on return; an open microphone closes when the Lab leaves the stage and reopens; the Lab's display list, replayed in pixels, gives back its screen. |

| `essais/ipad` | The iPad mini app (`ipad/`) without its shell: layout and fingers (`ipad/source/disposition.c`). Both layouts, landscape and portrait: screens scaled by a whole number, stacked, inside the iPad's screen; twelve buttons of at least 40 points that never overlap, each one found under its drawing and never far from it; no point of a screen holds a button. Then the fingers: holding L while touching the screen, a single stylus (it stays the stylus when dragged off the screen), a thumb sliding from one arm of the D-pad to the next, the iPad rotating under held fingers; the top screen swiped from one game to the other (where the screens are, where they settle); the Lab's two-finger pinch (its centre, its spread, its floor, its end); and 800,000 random gestures checked against a separately written model (`./ipad <seed>`). |

They must all end with **`0 échecs`** (0 failures). For a longer random run, pass a number of steps and a seed: `cd pieuvre/essais && ./interface 8000 7`.

## Build variants

| Command | Output | Purpose |
|---|---|---|
| `make` | `takotakt.nds` | The app (built in `pieuvre/`, where its interface is, and copied here, like every variant below) |
| `make BANC=1` | `takotakt-banc.nds` | Engine bench: CPU cost of each voice type and of the drums |
| `make MESURE=1` | `takotakt-mesure1.nds` | Demo on a single instrument, started at boot, to read the CPU load |
| `make MESURE=2` | `takotakt-mesure2.nds` | Same with the demo as-is |
| `make MESURE=3` | `takotakt-mesure3.nds` | The demo as-is with the sound off, as when a mirror plays it (*Son ici* off) |
| `make MESURE=5` | `takotakt-mesure5.nds` | Sends the card's current project to TakoTakt Atelier over melonDS's Wi-Fi (run it with `node mac/app/outils/recevoir.ts <card folder>`) |
| `make SAUTS=1` | `takotakt-sauts.nds` | Test ROM that opens the Lab by itself; `outils/sauts.sh` runs it back and forth with the Lab's in melonDS |
| `make RADIO=1` | `takotakt-radio.nds` | Experimental: Wi-Fi sleep also turns the radio off |
| `make COMPDB=1` | `compile_commands.json` | For clangd and other editor tooling |
| `make clean` | | Removes `pieuvre/build/` and the ROMs |

Each variant has its own folder in `pieuvre/build/`. When measuring by eye, keep melonDS **in the foreground**: macOS slows down hidden windows.

The bench and the `MESURE` ROMs also write their figures to the emulator's log. `outils/mesurer.sh takotakt-banc.nds` (macOS) runs one in a separate, muted melonDS with its own settings and SD card (`build/melonds/`; yours are left alone), prints the figures and closes it, in about ten seconds. The figures are in DS time, so the host's speed doesn't change them.

## Run it on a real DS

Copy `takotakt.nds` to the flashcart's SD card. Projects and settings go in `takotakt/` at the root of the card, sounds from TakoTakt Lab in `takotakt/sons/`, each project in `takotakt/projets/` under its own name in snake_case (« Mon morceau » in `mon_morceau.sds`, a copy with the same name in `mon_morceau_2.sds`). Numbered files from older versions (`0001.sds`) are renamed after their project on first launch.

Both ROMs are also published together in this repository's `roms-N` releases (`outils/publier_roms.sh`; `--essai` builds them into `build/publier-roms/` without publishing).

On macOS, use `cp -X` and `dot_clean` so that no `._` files end up on the card (replace `NO NAME` with your card's name):

```bash
cp -X takotakt.nds "/Volumes/NO NAME/Games/" && dot_clean -m "/Volumes/NO NAME" && diskutil eject "/Volumes/NO NAME"
```

### Switch between the two ROMs

TakoTakt DS and [TakoTakt Lab](#takotakt-lab-the-sound-editor) open each other, with no trip back to the flashcart menu. From TakoTakt DS: *Réglages › Écran*, **Ouvrir** at the bottom. From the Lab: SELECT, then **TAKOTAKT DS** at the top right. TakoTakt DS comes back with its project as you left it, saved or not (kept once in `takotakt/reprise.sds`); the Lab asks before dropping unsaved changes, then reopens on the same sound.

Keep both files under their own names (`takotakt.nds`, `takotakt-lab.nds`), side by side, at the root of the card or in one of its top-level folders. `source/ds/autre_jeu.c` does what a flashcart menu does: it reads the other ROM into memory, hands it the card's DLDI driver, restarts the ARM7 through libnds and jumps. Tested in melonDS only, not on a console yet.

### Controls

| Key | Action |
|---|---|
| START | Play / stop. In Live: play the selected scene; while playing, stop on the next downbeat (press again: stop now) |
| R | Switch between Compo and Live (also the R ⇅ button in the tab bar). Hold it to look at the other mode while held |
| L | Next tab of the current mode |
| L held + tap | The other gesture. Compo: mute or unmute a track or drum on the next downbeat. Live: mute a pad, a mixer strip or *Revert* right away instead of on the downbeat |
| SELECT | Next track. On a mirror, hold for a second: leave the mirror |
| D-pad | Move between controls; at the edge of a step page, go to the next page. In Live: ← replays the scene, → goes to the next one |
| A | Activate; hold A + D-pad to change a value (±1 / ±10, or one page for Length) |
| B | Clear the selected step; back. In Live, held: delay throw |
| X | Mute / unmute the track. In Live, held: snare roll |
| Y | Preview the sound. In Live, held: break (kick and bass cut, back on the downbeat) |

Everything can also be done with the stylus.

## TakoTakt Lab, the sound editor

<img src="docs/capture-labo.png" width="256" align="right" alt="TakoTakt Lab, the FILTER page (capture from the UI test)">

A second ROM (`labo/`) for making sounds, saved to the card for TakoTakt DS. Its screens are in English.

- **SOUND**: start from a factory sound, a saved one, a track of a TakoTakt DS project, a random roll, a take from the microphone (up to 8 s at 16 kHz on the DS, 60 s at 32 kHz on iPhone; trimmed and brought to full level), or a WAV file from `takotakt/import/`. Saved sounds can be starred, tagged, sorted and searched. *History* goes back to any past gesture.
- **SYNTH**: the settings of the TakoTakt DS synth (the 40 of its first pages; a sound from a project also keeps and plays the 28 others). A sound shaped here is saved as a **patch**, which TakoTakt DS plays and edits live.
- **Sampling types**: you say what you are about to record, and the microphone, the take's page, what START plays and what TakoTakt DS receives all follow. *Note*: one held note across the keyboard, its pitch and loop proposed. *Kit*: one hit per key from C1, each with its own tuning, level and choke group, a 16-step beat and velocity pads. *Loop*: recorded to a click, cut into slices that follow the tempo (or stretched, on iPhone, or sped up like tape), with its own order, jumps and stutter. *Wave*: 16 to 128 cycles cut from the take, played as an oscillator that is in tune on every key and that the envelope or the LFO can scan. *Pluck*: the take strikes (or keeps rubbing) a string tuned by the keys. *Tape*: the take as a tape, with its speed, spin-up, wow and age, dragged and flicked under the stylus. *Talk*: a few words, one syllable per note at the same speed on every key, the voice flattened to one pitch. *Cloud*: a cloud of grains whose place and grain size follow the stylus. *Pad*: part of the take stretched into a seamless 2, 4 or 8 s loop. The Lab listens to the take and suggests another type if it hears one; you can switch at any time without losing anything. The DS computes no grains: it plays a *Talk* as one flat note and a *Cloud* made on iPhone as a pad rendered into the file, and making a *Pad* takes an iPhone (playing one does not).
- **The sound map**: SELECT shows every page at once, one tap away (and, on the DS, the way back to TakoTakt DS); B goes back to where you came from.
- **The sampler pages**, behind the type's tab: slice a take at its hits (one key per slice), keep up to 16 takes in one sound (sorted by pitch, or as a kit). On iPhone only: pinch to zoom, play the take as a cloud of grains, stretch it, shift its pitch, fit it to a tempo, clean it. *Cloud*, in EXPORT, renders the grains as a plain sample the DS can play, and also makes pads, extreme stretches, wavetables and tuned voices out of a take.
- **PUSH**: six modules only the Lab computes: *Stack* (up to 7 voices a note), *Motion*, *Chorus*, *Space* (reverb), *Tone*, and *Grain* (iPhone only; the DS plays the sound dry). Turn one on and the sound is rendered as a multi-zone, looped **sample** instead.
- **PLAY** and **EXPORT**: phrases or a touch keyboard while you edit; then render, compare the sample with the live sound, name it and save it. The file keeps its recipe, so the Lab can open it again.

```bash
make -C labo                             # → labo/takotakt-lab.nds
open -a melonDS labo/takotakt-lab.nds
make -C labo/essais                      # its host tests: 0 failures expected
make -C labo CHARGE=1                    # → takotakt-lab-charge.nds, walks through every module and page
outils/mesurer.sh labo/takotakt-lab-charge.nds   # ...and prints their CPU load (close melonDS first)
```

The Lab is also in the iPhone app, next to TakoTakt DS (see [Run it on iPhone](#run-it-on-iphone-prototype)).

Use the same SD card (or synced folder) as TakoTakt DS: sounds go in `takotakt/sons/`. On a flashcart, copy `labo/takotakt-lab.nds` next to `takotakt.nds`, both built from the same version. Live, the Lab plays 15 voices at most, down to 9 with every PUSH module on; the rendered sample always has them all. Everything has been tested on the host, screens and audio; nothing has been heard or touched on a real console yet. In melonDS (every module on, a setting changed on every frame) no page makes the sound drop out; the screen slows down instead, to about 15 frames per second at worst. The manual is in `LISEZMOI.md` (« TakoTakt Lab »); how the code is organised is in [`labo/LISEZMOI.md`](labo/LISEZMOI.md).

<br clear="right">

## Run it on iPhone (prototype)

`ios/TakoTaktDS.xcodeproj` builds an iPhone app (iOS 17+) that runs the DS code itself rather than emulating a DS: `source/coeur/`, `source/ds/` and the line-drawn interface of `pieuvre/source/` (the same one as the DS ROM), with a new hardware layer (`plateforme.h`) in `ios/TakoTaktDS/`. The sound is computed exactly as on the DS, but the iPhone's audio output pulls the frames at the rate it plays them, so nothing drifts and nothing is dropped. (An emulator like Delta paces the DS at 60 frames per second instead of 59.83 while playing its audio at 32,768 Hz. Its buffer grows, then gets flushed: about ¼ s of music lost every two minutes, according to Delta's source.)

1. Open `ios/TakoTaktDS.xcodeproj` in Xcode.
2. In the TakoTaktDS target, *Signing & Capabilities*: pick your team; Xcode then creates the profile that grants iCloud. With a free Apple ID, or any team other than the one that owns `com.takotakt.ds`, change the bundle identifier and remove the iCloud capability on that page: the app works the same, minus its copy in iCloud Drive.
3. Select your iPhone and press Run. The first time, the iPhone asks to enable Developer Mode and to trust the developer.

With a free Apple ID the app has to be reinstalled every 7 days; with a paid developer account it runs for a year.

Once installed from the Mac, the app updates itself from GitHub, with no cable. On the iPhone only, the bottom of *SETUP › SCREEN* shows the app's version and a *SEARCH* button, which becomes *INSTALL* when a newer version is published (up to version 1264: *Réglages › Écran*, *Chercher*, *Installer*). iOS then asks whether to install it, downloads it and replaces the app, keeping its projects and settings. It only installs on the devices in the signing profile (the team's devices, in Developer Mode). A build made from Xcode is a "WORKING VERSION", so any published version counts as newer. To publish one, commit and push HEAD, then run the script with the 10-character ID of the Apple team that signs the app (Xcode › Settings › Accounts):

```bash
EQUIPE=XXXXXXXXXX outils/publier_iphone.sh
```

The version is HEAD's commit count, so it grows with `main`. The script builds a Release, packs it as an IPA next to an iOS install manifest, and publishes both in the `iphone-N` release of the repository named by `TakoDepot` in `ios/Info.plist`. `--essai` prepares everything in `build/publier/` without publishing. The repository is public, so anyone can download the IPA (but not install it) and read the team name and device identifiers from its embedded profile. The app carries iCloud entitlements, so signing needs a development profile for `com.takotakt.ds` that grants them and lists the iPhone; without it, signing fails ("doesn't include the iCloud capability"). Xcode creates that profile when you pick the team, and so does `xcodebuild` with `-allowProvisioningUpdates`.

The app's folder (projects, settings, sounds, renders) is copied to iCloud Drive when it changes, and a fresh install brings the most recent copy back before the games start. The rules are the iPad mini's (see **iCloud** below). Not yet checked on a real iPhone.

The app does not show the DS pixels scaled up: it draws both screens at the iPhone's exact resolution. Everything the interface draws goes through one pen (`pieuvre/source/trait/`), whose coordinates are in 1/64 of a point. Built with `CRAYON_FIN`, the pen draws everything twice (`trait/fin.h`): at 256 × 192, for the tests, and on an image that has the iPhone's own pixels (`crayon.c`, 1,179 × 884 per screen on an iPhone 14 Pro). Letters and small shapes, which are ready-made images on the DS, are really drawn there. Strokes follow the high-definition mockup (`pieuvre/maquette/dessins/toile-hd.js`): thinner when there are more pixels, curves smoothed, real corners kept. `EcranFin.swift` says how many pixels a screen takes, then shows the bands that changed, one pixel for one pixel. Without `CRAYON_FIN`, the DS ROM is the same to the byte. The Lab still goes through `liste.c`: it keeps what its UI asks the drawing layer for, zone by zone, and `Ecran.swift` redraws that list as vectors (Inter text, exact corners, what is lit glows). The two screens take the full width, one above the other with no hinge.

The app holds two games side by side, like two pages: TakoTakt DS and TakoTakt Lab. **Swipe the top screen** left for the Lab, right for TakoTakt DS: both screens follow the finger and, released past a quarter of the width (or flicked), make way for the other game. The top screen does nothing else under a finger, and the buttons stay put. Only one game runs at a time; the other waits exactly as it was left (TakoTakt DS's project and page, the Lab's current sound), and the app reopens on the game it was closed in. Leaving TakoTakt DS stops its playback and releases held notes, so the Mac is never left with a hanging note. Both games share the same card (the app's Documents folder): a sound saved in the Lab shows up under *Carte* in TakoTakt DS's sound picker as soon as you swipe back, even if the picker was left open, and a sample re-rendered under the same name is the one the track plays. The Lab's *Record* page uses the iPhone's microphone (iOS asks for permission the first time; the microphone is only open on that page, and closes when you swipe to TakoTakt DS).

The finger is the stylus on the bottom screen, and the DS buttons are drawn underneath (`Touches.swift`): dark glass, 44 points, lit while held (the accent colour in Compo, white in Live). Multi-touch works, so L can be held while tapping the screen. Projects go to the app's Documents folder (*Files › On My iPhone › TakoTakt DS › takotakt/projets/*), in the same `.sds` format as on the DS card.

The network is the iPhone's own Wi-Fi, connected as soon as the phone has a local address. iOS asks for local network permission the first time. The Mac session works as on the DS (ports 5004/5005). The ensemble works only through a router, as leader, follower or **mirror**: enter the DS's address under *Réglages › Ensemble* and tap *Miroir*. The phone then shows the DS's screens and plays what it plays; hold SELECT for a second to leave. When following (mirror or member), the phone sounds 50 ms after the DS plus its own output latency (a few ms on the speaker, 150–250 ms more with Bluetooth headphones), but it never drops a note. The leader sends each note 62 ms before it renders it, and a slow output would get it too late. The DS's local wireless mode doesn't exist on iPhone.

At the *Max* processor setting (Réglages › Lecture › Processeur, the iPhone's default), the phone has 32 voices instead of 12, and finer sound. Each voice's oscillators run at twice the DS rate (65 kHz), then come back to it through a 95-tap half-band filter. What FM, sync, ring, saw and square waves produce above 16 kHz no longer folds back into the audible band, and sines read a table 16 times finer. The filter, drive and gain stay the DS's own, so a sound keeps its colour. On a high FM note (C6), aliasing drops from −35 to −60 dB, with harmonics at the same level within 0.01 dB. Noise, twice as wide while computing, is raised 3 dB to come back at the same level. *Normal* and *Léger* compute exactly like the DS. At *Max*, sample tracks are also read through a windowed-sinc interpolator (32 taps around each output frame, more above the root note, where the kernel stretches to cut what would fold back) instead of the DS's straight line between two frames. Measured on the output spectrum (`cd essais && ./iphone sample`): the images of a 16 kHz sample drop from −23 to −82 dB, the fold-back of a sample played eight semitones above its root from −7 to −71 dB, and a 32 kHz sample at its root comes out bit for bit. A project also holds far more samples on the phone (64,000 KB instead of 2,048), so a project made there may not fit on a DS, which then reports its samples as too heavy and plays their patches.

In the app, the Lab runs on the phone's power too: all 32 voices live whatever is switched on (the DS keeps 15, down to 9), fine oscillators and fine sample reading both live and when rendering (so a rendered sample is still the sound you shaped, only cleaner), renders as fast as the phone can go (four 5-second zones at 32 kHz in under two seconds in the simulator, about twenty on a DS), new sounds rendered at 32 kHz, and samples up to everything EXPORT allows (eight 12-second stereo zones at 32 kHz: 12,568 K, where the DS stops at 1,024 K). Past 1,024 K the DS Lab would not render it, and past 2,048 K a DS project cannot load it. A microphone take there is 32 kHz and up to 60 seconds long. Still DS-sized: a sample is 32 kHz at most, 16 bits. To try it without a DS, `cd essais && make iphone && ./iphone chef 120` runs a silent leader on the Mac. Its address is 127.0.0.1 from the simulator, or the Mac's address from an iPhone.

How it works: `console.c` runs the loop of `source/main.c` on its own thread. It wakes every millisecond and draws a frame at the DS's 59.83 Hz. The tests' fake libnds (`essais/hote/nds.h`) becomes the real one here: keys and touches come from the Swift shell, and what the UI draws is handed to it in bands (`crayon.c`; the DS pixels are still drawn, for the tests). `son.c` keeps time in DS bus ticks from the iPhone's clock and fills a ring buffer that the iPhone's audio thread drains. It stays 31 ms ahead, like the DS stream. When the app goes to the background (screen locked), the lead goes up to 150 ms before iOS starts pulling audio in large chunks (85 ms). Back in front, it comes down again within a few seconds. AVAudioEngine resamples the 32,728.5 Hz stream to the output rate. Frame times come from the output: on each callback, the audio thread records which frame leaves and when. They are heard after the output latency, which is used for MIDI to the Mac and when the phone leads. When it follows, the ensemble counts frames the DS way instead (heard 31 ms after rendering, minus a 50 ms network margin), so no leader decision arrives too late. `reseau_iphone.c` reuses the UDP socket code of `source/ds/reseau.c` (Mac session, router ensemble, mirror, project sending), while the protocol itself stays in `source/coeur`, shared by both. `MiseAJour.swift` reads the repository's releases through the GitHub API and opens the manifest's `itms-services` link. A release link redirects to GitHub's storage, so iOS gets the final address. `maj.c` holds the update state between the UI, on the console thread, and the shell.

The Lab in the app: both games build the same core (`source/coeur`) with different options (the Lab adds `LABO`), and each has its own global state, so two copies in one program would clash. The Lab is therefore a separate static library (the `TakoTaktLab` target): `labo/source/` (minus `ds/` and `main.c`), the core and `images.c` built for it with hidden symbols and merged into a single object that exports nothing but what the shell calls (`lab_…` in `Pont.h`; a build step checks it). Its hardware layer is the app's: `console.c`, `son.c` and `liste.c` are compiled a second time for it (`ios/TakoTaktLab/`), with the loop of `labo/source/main.c`, its own audio ring and its own display list, so the Lab is redrawn at the iPhone's resolution like TakoTakt DS; `micro.c` is the iPhone microphone (`Micro.swift` asks for permission, `Son.swift` switches the audio session to play-and-record and hands over frames at 16,364.25 Hz). `jeux.c` switches games: the audio thread fades out its current callback and pulls the other game from the next one, then the game being left goes off stage and waits between two turns of its loop.

## Run it on a first iPad mini (iOS 9)

`ipad/` is an app for the first iPad mini (2012: A5, armv7, iOS 9.3.5 at most) and any iPad on iOS 9. It runs the iPhone app's consoles (`ios/TakoTaktDS/console.c`, `son.c`, `reseau_iphone.c`, `jeux.c`: the DS code itself) under another shell, written in Objective-C because Swift and the iPhone app need iOS 17. Like the iPhone app it holds **two games**, TakoTakt DS and TakoTakt Lab (the sound editor and its sampler). Projects are in the app's Documents folder (Finder file sharing), the Mac session and the router ensemble work as on the iPhone, and the processor setting defaults to *Max* (32 voices; lower it under *Réglages › Lecture* if the A5 can't keep up). There is no self-update.

The first iPad mini's screen is 1024 × 768: four DS screens wide and four high. So the app shows the DS pixels, scaled by a whole number, each one a crisp square, rather than the iPhone app's redrawn vectors. There are two layouts, picked by how you hold the iPad. **Landscape**: both screens stacked in the middle at 2× (512 × 768, the full height), buttons on each side under the thumbs (L and the D-pad on the left, R and X Y A B on the right, SELECT and START at the bottom). **Portrait** (flat on a table): the bottom screen at 3× across the full width (a DS touch target is 11 mm there), the top screen at 2× above it, buttons on either side of it. The first finger on the bottom screen is the stylus; the others hold buttons, and the D-pad reads the angle around its centre, so a thumb slides from one arm to the next. Turn off iOS's four- and five-finger gestures (Settings › General › Multitasking): they steal fingers from the app.

**Swipe the top screen** to go from one game to the other, as on the iPhone: left for the Lab, right for TakoTakt DS. Each screen slides inside its own frame, follows the finger and, released past a quarter of its width (or flicked), makes way for the other game. Only one game runs at a time, the other waits as it was left, and both share the same card, so a sound saved in the Lab shows up under *Carte* in TakoTakt DS. In the Lab, two fingers on the bottom screen pinch, and the *Record* page uses the iPad's microphone (iOS asks for permission the first time; sound pauses briefly when the microphone opens and closes).

What the games ask of the shell goes through iOS: its file picker to import a sound (rewritten as 16-bit WAV in `takotakt/import/`) and its share sheet for a file on the card. A sound sent to the iPad (AirDrop, *Open in…*) is imported the same way. Unlike the iPhone app, it takes one file at a time (iOS 9 has no multiple or folder selection) and no zip archives.

**iCloud**: the app's folder (projects, settings, sounds, renders) is copied to iCloud Drive when it changes, every thirty seconds and when the app goes to the background, into a folder of its own for each installation, so nothing overwrites what another installation wrote. On a fresh install with an empty card, the most recent folder from the others is brought back before the games start, without overwriting anything (*Passer* skips it). It is a backup and a way to resume, not one project open in two places. The container (`iCloud.com.takotakt.ds`) is the iPhone app's, so both devices' folders sit side by side. It needs an iCloud account with iCloud Drive on the iPad, and an app signed with iCloud (below); otherwise nothing happens, and iOS 9's file picker refuses the app (it says so).

Xcode no longer builds for armv7 or iOS 9, but its compiler and linker still can:

```sh
make -C ipad                                  # build/ipad/TakoTaktDS.app and .ipa (armv7, iOS 9)
EQUIPE=XXXXXXXXXX outils/ipad.sh --signer profile.mobileprovision
outils/ipad.sh --installer                    # iPad plugged in over USB, unlocked, trusting this Mac
```

Only iOS 9's libraries are missing, since today's SDK is arm64-only. The app links against stubs generated on the spot (`ipad/souches.py`) from the list of what it takes from iOS 9 (`ipad/souches.txt`, about 310 functions and classes, all present in iOS 9). Headers come from today's SDK, and the compiler rejects anything iOS 9 didn't have (`-Werror=unguarded-availability`). Nothing on the Mac checks that a symbol added to the list exists on the iPad, and a missing one keeps the app from launching. Everything is built in ARM mode (`-marm`) rather than Thumb, the compiler's default for armv7: today's linker no longer sets the Thumb bit on code addresses (the entry point, methods, callbacks), so iOS 9 ran Thumb code as ARM and the first build died with "Illegal instruction" at launch. The Makefile rejects an app that still contains Thumb code. The Lab is built as in the iPhone app: its code, the core and the images with `LABO` and hidden symbols, merged into one object (`ld -r`) that exports nothing but `lab_…` (the Makefile checks it), so the linker cannot mix up the two copies of the core. `make -C ipad simulateur` builds the same code for the iOS simulator (arm64).

Xcode can't install on iOS 9 either. Register the iPad's identifier in your Apple developer team (developer.apple.com, *Devices*) and create a development profile that includes it (*Profiles*: iOS App Development, this Mac's certificate, the iPad). For iCloud, make it a profile for the `com.takotakt.ds` App ID, with the iCloud capability and the `iCloud.com.takotakt.ds` container (*Identifiers*); a wildcard profile signs too, without iCloud. `--signer` adds the iCloud entitlements (`ipad/TakoTaktDS.entitlements`) when the profile grants them, and keeps the SHA-1 hashes iOS 9 reads; without a profile argument it picks the newest matching one in Xcode's folder (`IPAD=<identifier>` to require that device). `--installer` goes through the macOS library that still syncs old iPads (`outils/ipad_installer.c`), so there is nothing to install on the Mac. The signed IPA exposes the team name and the iPad's identifier. On a jailbroken iPad, the unsigned `build/ipad/TakoTaktDS.ipa` installs as it is. If the app doesn't launch, `outils/ipad.sh --journal 30` prints the iPad's system log for 30 seconds.

## Run it on a 3DS (prototype)

`3ds/` builds a native `takotakt.3dsx` for every 3DS and 2DS model: the DS code on a libctru hardware layer. With Docker running (it uses devkitPro's official image, a 519 MB download the first time):

```bash
outils/trois_ds.sh
```

Prebuilt files are in the repository's `3ds-N` releases (N is the commit count), published by `outils/publier_3ds.sh` after each push to `main`.

Copy `takotakt.3dsx` to `3ds/` on the SD card and start it from the Homebrew Launcher. Sound needs `3ds/dspfirm.cdc`, dumped once from your own console (Luma3DS's Rosalina menu, or the DSP1 app); without it the app runs silent and says so. Leave through the HOME menu.

The DS picture is scaled by 5/4 to 320 × 240, which fills the bottom screen. The circle pad acts as the D-pad, ZL/ZR as L/R. The 3DS's DSP runs at exactly the DS stream's rate (32,728.5 Hz), so nothing is resampled. A New 3DS defaults to the *Max* processor setting (32 voices), older models to *Normal*. The Mac session and the router ensemble (mirror included) work over the console's own Wi-Fi; the DS's local wireless mode doesn't. `outils/trois_ds.sh MESURE=1` builds `takotakt-mesure.3dsx`, which plays the demo at each processor setting and writes the CPU load to `takotakt/mesure.txt` on the card.

It has only run in the Azahar emulator so far, not on a real console.

## Connect to a Mac

The DS has no MIDI port. It speaks Apple Network MIDI (RTP-MIDI) over Wi-Fi, and the session shows up as a regular MIDI port in Logic, Ableton and other apps.

1. **Wi-Fi**: a DS or DS Lite only joins **open or WEP, 2.4 GHz, 802.11b** networks, so a small travel router dedicated to the DS and the Mac is the easiest setup, or an old Android phone (see [Use an Android phone as the router](#use-an-android-phone-as-the-router)). On the DS, go to *Réglages › MIDI › Réseaux* (Settings › MIDI › Networks).
2. **Mac**: in *Audio MIDI Setup › Window › Show MIDI Studio*, double-click **Network**. Create a session, enable it and set *Who may connect* to **Anyone**. Note its port (usually 5004) and the Mac's IP address.
3. **DS**: in *Réglages › MIDI*, enter the Mac's IP and port, then tap **Connecter au Mac**. The DS joins the session as "TakoTakt DS".

Choose who leads the tempo in *Réglages › Lecture › Horloge*: **Interne** (the DS sends the clock) or **Externe** (the DS follows the Mac).

## Play with several DSes

In *Réglages › Ensemble*, the **Par la box** switch picks the link:

- **Off**: the local wireless mode of DS multiplayer games. No router or Mac is needed. The radio can't do both modes at once, so there is no network MIDI to the Mac during the ensemble. A Mac app can still follow the leader through its headphone click track (*Son + clic*).
- **On**: UDP port 5008 over the Wi-Fi network (open or WEP, 2.4 GHz, as for the Mac). The Mac session keeps running. This is how an emulator (Delta on a phone, melonDS) can follow a real DS: the real DS leads, and the emulator joins by typing its IP address.

1. On the DS that leads, tap **Mener** (Lead). With the router, it shows its IP address.
2. On each other DS, tap **Rejoindre** (Join). Without the router, tap the leader in the list. With the router, first set the leader's address in the four fields.
3. Press **START** on any DS. Followers ask the leader, and the leader starts or stops everyone.

Followers take the leader's tempo, chords and key. Their own steps, sounds, drums and swing stay their own.

**Send a project.** On the leader, **Envoyer le projet** (Send the project) sends the current project, unsaved changes included, to every follower. Each follower's row shows its progress, then "projet reçu" (received). On a follower, the bottom of the Ensemble page shows the project's name with three buttons: **Ouvrir** (open it in place of the current project; tap twice), **Garder** (save it to the card under its own name, without opening it) and **Ignorer** (ignore). It waits there even after leaving the ensemble. Only the leader sends, since a follower's project holds the leader's chords, and mirrors don't receive it (their buttons do nothing). To give a project to another DS, the DS that has it leads, the other joins, then the leader sends and both leave.

The project goes in 14 chunks of 200 bytes, one packet every 4 ms. Over local wireless the chunks are data frames, kept apart from the leader's timing packets so they don't skew round-trip times; through the router they are UDP packets on port 5008. Each follower acknowledges every chunk with the set it holds. The leader resends what is missing every 200 ms, at least 4 packets per round (when only one or two chunks are missing, each goes several times), and gives up on a follower that has made no progress for 5 s. A CRC-32 checks the whole project (on a mismatch, every chunk is asked for again), then it is loaded like a file from the card. In the host tests it takes 0.1 s for two followers, and 1.4 s with 30 % of packets lost in both directions (1 s median, 2 s at worst over 10,000 random draws).

How it stays in time: every 20 ms the leader sends its send time, tempo, its latest decided clock pulse with the time it will be heard, its chords, and, for each follower, the round trip of their latest exchange (a packet and its reply). With the router, a reply also says which packet it answers and how long the follower held it, so the round trip only counts the network. Each follower works out the clock offset per exchange, like NTP: when the packet arrived, minus when it was sent, minus half that exchange's round trip. Each half second gives a point: the fastest three quarters of its exchanges, minus the highest and lowest quarter of their offsets, averaged (a single exchange, even the fastest, can be far off). An impossible exchange is left out: one whose packet waited at the follower without the round trip showing it (its arrival minus the whole round trip is later than the least delayed arrival). A line through the last sixteen points follows crystal drift; its slope is shrunk towards zero according to how noisy the points are (two crystals are assumed to differ by about 100 ppm), so it comes in as soon as the points span enough time, sooner when they are precise. The follower then pulls its next pulse towards the leader's, in its own audio frames. The leader runs 62 ms ahead, as with a MIDI session, so a start reaches followers before they have to play it. A stop, or a restart that silences what the leader had already decided, can't be announced ahead: if its packet were lost, followers would play on until the next one, 20 ms later. So the leader repeats a start or stop packet three times, 4 ms apart (a tempo change needs no repeat: the 62 ms lookahead covers it). In the host tests, two simulated DSes with clocks at +37 and −52 ppm stay within 144 µs of each other over local wireless, and within 327 µs over a router with delays of up to 28 ms, over four random draws; across 116 other seeds of the whole core test, none goes beyond 250 µs (local wireless) or 400 µs (router). Neither link has been checked between two real consoles yet, nor with Delta. In melonDS 1.1, a second instance finds a local-wireless leader but never completes association, and the BlocksDS `local_multiplayer` example gets stuck in the same place.

### Mirror

With **Par la box** on, the third button, **Miroir**, joins the leader as a mirror instead of a follower. A mirror makes no decisions of its own. It replays what the leader's synth plays: steps with the leader's own random draws (step chance, random arpeggio), scenes, solo, roll, notes played by hand, the XY filter, each track's sound, the drums and the whole project. Its screens follow the leader's page, selection, touches and messages. Its own buttons do nothing; holding **SELECT** for a second leaves the mirror and keeps the leader's project.

The leader decides 62 ms ahead, as for a follower. It sends each decision as soon as it is made, in batches of at most 10 ms, stamped with the time it will be heard. The mirror converts that time into its own audio frames, using the same clock offset as a follower, and plays the note on the nearest block. Things done on the spot (a note played by hand, the XY filter, a stop, a page change) are sent at once. Under the hood, the leader writes a byte-numbered stream for its mirrors: state as 64-byte chunks, each sent when it changes (the project, each track's patch as the synth plays it, the Live state, a 128-byte view of the screen), plus the decisions. Each packet carries everything the mirror hasn't acknowledged yet whenever that fits in one packet (almost always while playing), so a lost packet, or one overtaken by the next, is redone by the next one. Each mirror reply acknowledges how far it has received the stream, and the leader resends from there if that doesn't move in time and there is nothing new to send. A mirror that joins, or falls more than 16 KB behind, gets the whole state again. A delayed packet from an older jump is not replayed, and neither is a request for the whole state that was made before the latest jump but arrives after it (replies can overtake each other). In the host tests, every note of the leader reaches the mirror, with no extra ones, within 0.66 ms of the leader's timing (two clocks, 1–28 ms delays, 5 % loss each way); with 15 % loss each way, no note goes missing over 1,000 draws. The mirror's bottom screen matches the leader's pixel for pixel on five pages. On a real console it follows well and fast, but the first version sometimes dropped notes or steps while playing: a lost or overtaken packet made the mirror discard the following ones until the leader's resend timer fired, so notes could arrive more than 20 ms late and be skipped; a late packet from an older jump could send the mirror back in the stream, deaf for seconds; a stale request for the whole state forced an extra jump that dropped pending notes. With Delta (an iPhone emulator) as the mirror, brief dropouts remained, one instrument at a time and only on the phone: an emulator doesn't keep a console's time. It runs the console frame by frame, and when the phone computes a frame too late the emulated console pauses for a moment, so the leader's time jumps back on the mirror. Past 10 ms, the mirror used to forget the leader's time as if it had restarted, and played no notes for the 80 ms it took to relearn it. It now follows a jump back of up to 250 ms: its clock offset and its pending decisions move back together, a note made late by the jump plays at once if it is less than 50 ms late, and a real console never jumps like this. In the host tests, with a model of the emulator (60 frames per second, 30 missed frames of 12–18 ms), no note is lost or late. Both fixes have only been checked in the host tests so far, how Delta actually keeps time hasn't been measured, and the mirror's CPU cost on the leader hasn't been measured either.

**Son ici** (sound here). When only the phone is listened to, the leader's own sound is wasted. On a leader through a router, the **Son ici** switch (between *Envoyer* and *Quitter*) turns it off: while at least one mirror follows, the leader stops rendering audio (voices, echo, mix) and outputs silence; with no mirror left it plays again. The setting is saved in the settings file (on by default). The audio stream keeps running silent at the same rate, since the leader's clock, its 62 ms lookahead and the time it gives followers and mirrors depend on it. Notes, hits and the click still go through the synth, so the mirror gets exactly the same decisions, and voice envelopes keep advancing without rendering: released voices free up when they would have, and the on-screen voice count and drum lights stay the same. Output levels read zero; the *Son + clic* click keeps going on the right. In melonDS, the demo as-is takes 71–76 % CPU with sound (`MESURE=2`, sound 52–57 %) and 20–21 % without (`MESURE=3`, sound 3 %), with no dropouts. It doesn't give more voices: what you hear is the phone, running the same game. Not yet checked on a console with a real mirror.

## Use an Android phone as the router

An old Android phone can be the DS's and the iPhone's router: an open 2.4 GHz hotspot, with the devices on it shown on its screen. Once a leader plays, it also shows what is playing (the stage screen) and saves every jam as a MIDI file (the black box). Tried with a Logicom Aero (Android 14 Go, Unisoc SC9863A, 2.4 GHz only): a DS joins it and answers pings in 3–6 ms.

Set the hotspot once in the phone's settings: name **TakoTakt**, security **None**, automatic turn-off disabled, and the device's own MAC address (so the DS sees the same access point every time). Apps can't write these settings. Then build and install the app (`box/`, no Gradle: the Android SDK and a JDK 17):

```bash
outils/box.sh              # host tests, then build/box/box.apk
outils/box.sh --installer  # and install it on the phone over adb
outils/box.sh --jams       # copy the black box's jams to ~/Music/TakoTakt
outils/box.sh --chef 40    # no DS needed: a test leader on the phone for 40 s
outils/box.sh --miroir non # stop following the leader ("oui" turns it back on)
```

The build needs the Android SDK, its NDK and a JDK 17, but not Gradle.

`--installer` makes the app the phone's home screen and lets it turn the hotspot on through `TetheringManager`, a system API (`appops … WRITE_SETTINGS allow`, `settings put global hidden_api_policy 1`). It also exempts it from battery optimisation, keeps the screen on while plugged in, removes the lock screen, and turns off Bluetooth and background scans, which share the 2.4 GHz radio.

The screen shows the clock and battery, the network (on or off, how many devices), then one card each for the DS and the iPhone, even when they're missing (with how to connect them), then any other device. Each card shows the IP address in large type (the DS's is what you type on the iPhone), the median ping over the last 10 seconds, lost pings, and a one-minute graph. The bottom line says what to do next. It works in portrait and landscape. Tap the network to turn it back on, or long-press to open the hotspot settings. The app turns the hotspot back on by itself if it goes off: 3 s after the home screen appears at boot, then every 30 s at most.

Android 14 doesn't let apps read the ARP table, so the app looks for devices by pinging the subnet's addresses in turn: 12 per second, or 3 once a DS and an iPhone both answer. It then pings each device it finds itself, over an Android ICMP "ping" socket timed to 0.1 ms: the DS twice a second, the iPhone ten times a second while a DS answers, others once. `/system/bin/ping` is only used to read the reply TTL. The DS's IP stack (lwIP in DSWiFi) answers pings with a TTL of 255, while iOS, macOS and Android use 64. The iPhone is recognised over mDNS, by a unicast question to its port 5353: it gives its name and advertises iOS Wi-Fi sync (`_apple-mobdev2._tcp`), which a Mac doesn't. Where the ARP table is readable, a Nintendo MAC means a DS and a private MAC an iPhone. An iPhone that only gets one packet a second puts its radio to sleep between beacons and answers in 60–140 ms; after 3–4 s of several packets a second it stays awake and answers in 3.5–5 ms, like the DS. During an ensemble the leader's 20 ms packets keep it awake, but not before joining or after a pause, so the box pings it ten times a second while a DS answers (80 ms down to 4.4 ms on the Logicom), and once a second otherwise to save its battery. The DS marks its session and ensemble packets DSCP EF (`IP_TOS` 0xB8) and the iPhone app uses `NET_SERVICE_TYPE_VO`, so a WMM access point sends them through its voice queue (not yet checked on the console and the iPhone). `box/essais/EssaiAppareils.java` tests ARP and ping parsing, mDNS questions and answers (compression, truncated or looping answers), device classification and the screen's cards. Not yet checked: the app turning the hotspot back on after the phone reboots, an ensemble played through it, and hours of use.

**The box as a deaf mirror.** The box follows the leader like the iPhone's mirror, without playing any sound. Until a leader answers, it sends a hello to UDP port 5008 of every DS and iPhone on the network twice a second, and follows the first one that answers with a leader packet. Nothing needs setting on the DS: when it leads through the router, the box joins it and shows up among its members as "Box". The protocol is `source/coeur/ensemble.c` itself, built for Android with the NDK (`box/jni`). What it asks the sequencer and synth to play (`seq_miroir_jouer`, `seq_suivre`, `seq_appliquer`…) is replaced by `box/jni/spectateur.c`, which records it instead: each decision with the time it is heard here (the leader's time converted, as for a mirror), the project, the Live state and the leader's position. Its replies say it is deaf (bit 2 of their mirror byte), so a leader with *Son ici* off doesn't go silent for it (`ens_nb_miroirs_sonores`). A ROM from before that bit counts it as a mirror, so reflash the R4. Each extra member costs the leader one more packet every 20 ms and a copy of the mirror stream, which hasn't been measured on the DS.

**Visualizer.** While a leader is followed, the phone turns to landscape and shows a black-and-white visualizer (`Visualiseur.java`) that redraws on every display frame. Each element has its own figure:
- **Rhythm**: a clock of the bar with 16 positions and three rings (kick, snare, hi-hat). Each hit lights up at its position and fades over a bar, so the drum pattern is readable at a glance.
- **Harmony**: the 12 pitch classes on a circle. The held chord draws its polygon there, so a major, a minor and a seventh each have their own shape. The arpeggio runs inside as a constellation that spirals by octave.
- **Melody**: a pen that writes the contour over two bars.
- **Bass**: a heavy wave across the screen whose wavelength follows the pitch and which swells on each attack.

It runs at about 50 fps on the Logicom while the test leader runs on the same phone.

**Stage screen.** A tap on the visualizer shows the stage screen, which redraws 30 times a second and shows what is heard right now:
- the project, and the black box recording ("REC 3:21 · 412");
- the tempo, the bar and beat with four beat lights, and the Live scene with the one waiting;
- the current chord in large type, the next one, and the whole progression;
- one lane per track, lit on each note, with its held notes;
- three drum pads, lit on each hit.

In landscape it uses two columns. Tapping it shows the network view and back.

**Black box.** Every jam, from the leader's start to its stop, is saved without asking as `Music/TakoTakt/2026-12-21_21-35_jam_du_soir.mid`. It is a format 1 file at 480 PPQ, with the tempo and its changes, 4/4, then one track per TakoTakt track that played plus the drums (GM notes 36, 38, 42), on the project's MIDI channels. Notes are placed in musical time: each leader position (a sequencer pulse and the time it is heard) anchors the bar, so the file lands on the grid in a DAW. There were three traps. First, the sequencer sends its position after each pulse, with its count already advanced, so the position names the next pulse and the box subtracts one. Second, a drum hit is stamped with its exact frame inside the audio block, while notes and positions use the block start, so the black box moves hits to their block start (at most 1 ms earlier). Third, such a hit can then land 1 ns before its own pulse's anchor through rounding, so an anchor up to 0.5 ms after an event still counts. Jams shorter than 3 s aren't saved. With a real DS leading "Pluie voiture" at 120 BPM, the box followed it on its own, the stage screen showed the chords, tracks and drums in time, and the black box saved two jams (2,579 and 1,989 notes). Those first files were one pulse late, and later ones had 2–3 % of drum hits one division early, which led to the fixes above. Corrected, all five jams (up to 140 bars and 6,967 notes) have every note on the sixteenth-note grid. So does a run of the test leader, which now stamps decisions like the sequencer does. The leader also goes silent on the network for just over a second each time the DS stops. The cause isn't known yet.

The host tests are `EssaiAppareils.java` (devices), `EssaiJam.java` (decisions applied in time order, the MIDI file read back event by event, the black box from start to stop) and `essai_spectateur.c` (the box against a real `ensemble.c` leader whose clock is 7 s off: a note lands within 1 ms of its time).

## Project layout

```
source/
  main.c              Main loop: audio, network, screens
  coeur/              Core logic, no libnds: also builds on the host for tests
    synthe.c          Patches, presets, voices, unison, CPU safeguard
    rendu.itcm.arm.c  Audio rendering (ARM mode, in ITCM)
    sequenceur.c      Steps, swing, internal/external clock, timestamped MIDI queue,
                      Live set (scenes, solo, snare roll), mirror decisions
    accords.c         Chord qualities, voicings, scale degrees, chord recognition
    batterie.arm.c    Drum synthesis, rendered ahead of time
    fabrique*.h       The layered engine behind 151 of the drum sounds, and their recipes (also compiled by the Mac app)
    rtpmidi.c         Apple Network MIDI session, RTP-MIDI packets (RFC 6295)
    ensemble.c        Several DSes: leader and follower packets, clock offset, shared chords,
                      the mirror stream (state chunks, decisions, acknowledgements)
    envoi.c           Sending the leader's project: chunks, acknowledgements, resends, CRC
    colis.c           Sending a project and its samples to TakoTakt Atelier: the DS offers, the Mac asks for chunks
    projet.c          Project format (v9), demo and its set, loading of versions 1 to 8
    sample.h          A sample in memory, as a voice reads it
    fichier_son.c     The .son file from TakoTakt Lab (a patch or a sample)
    grain.c           The grain engine (iPhone build only): a cloud read from a sample or a ring buffer
    wav.c             WAV files, written and read in blocks
  ds/                 DS-specific code
    ui_ids.h          The interface's page, setting and button numbers, and the mirror's view of the screen
    rendu_projet.c    Offline render of the project to WAV (iPhone build only)
    dessin.c          The Lab's drawing: 16-bit, anti-aliased text, dirty regions
    images.c          Font and icons (generated: do not edit)
    reseau.c          Wi-Fi, UDP sockets, Wi-Fi sleep, the ensemble (local wireless, or UDP 5008)
    vers_atelier.c    Sending to TakoTakt Atelier (UDP 5009): Wi-Fi, files on the card, who to write to
    horloge_audio.c   Clock (TIMER1 + TIMER2), maxmod stream, CPU load
    autre_jeu.c       Opens the other ROM (the Lab, or TakoTakt DS): finds it on the card, loads it, hands over the console
    stockage.c        Projects (one file each, named after it), Lab sounds (listed and read) and settings on the SD card
    samples.c         The project's samples: read from the card, kept in memory, handed to the synth
    banc.c            Engine bench (make BANC=1)
essais/               Host tests: core (essais.c), SD card on a host folder (carte.c), a fake DS (faux_ds.c), the
                      iPhone app without its shell (iphone.c), its two games in one program (deux_jeux.c,
                      and deux_jeux_lab.c built into the Lab's side)
ipad/                 App for the first iPad mini (iOS 9, armv7), built without Xcode (prototype): both games
  Makefile            Builds and links for armv7 (make -C ipad) or the simulator; the Lab as one object, symbols hidden
  souches.txt         What the app takes from iOS 9; souches.py turns it into link stubs
  TakoTaktDS.entitlements  iCloud entitlements, signed in when the profile grants them
  source/
    disposition.c     The two layouts (landscape, portrait) and the fingers (stylus, buttons, swipe, pinch), no UIKit
    ecrans_ipad.c     The interface's screens in pixels (it contains ios/TakoTaktDS/pixels.c); lab/dessin_lab.c
                      is the Lab's drawing
    *.m               The shell: app (main.m), both games' screens (Coque.m), buttons (Touches.m), audio and
                      microphone (Sortie.m), import and share (Fichiers.m), iCloud Drive copy and restore (Nuage.m)
labo/                 TakoTakt Lab, the sound editor ROM: source/modele (sound, settings, history, card), source/moteur
                      (effects, motion, rendering to a sample), source/ui (pages and views), source/ds,
                      arm7 (microphone gain), essais (host tests), maquettes (mockup screenshots)
ios/                  iPhone app, no emulator (prototype)
  TakoTaktDS.xcodeproj  Xcode project: the shell and all the DS code except main.c, horloge_audio.c,
                      reseau.c, banc.c and dessin.c; the interface from pieuvre/source
  TakoTaktDS/
    console.c         The main.c loop on its own thread, keys and touch, screens, the card in Documents
    son.c             Clock in DS bus ticks, the audio ring buffer, CPU load
    reseau_iphone.c   The iPhone's Wi-Fi, the sockets of reseau.c: Mac session, router ensemble, mirror
    maj.c             App update state, between the UI and the shell
    coque.c           What the games ask of the shell (import, share)
    crayon.c          The interface drawn at the iPhone's resolution, handed to the shell in bands
    pixels.c          The same in DS pixels, for the iPad mini and the 3DS
    liste.c           The Lab's display list: what its UI draws, kept zone by zone and published for the
                      shell (it contains dessin.c)
    jeux.c            The app's two games: which one is on stage, gets the keys, the stylus and the audio thread
    *.swift           The shell: TakoTakt DS's screens (EcranFin.swift), the Lab's redrawn from their list
                      (Ecran.swift; Icones.swift is generated), the two games side by side and the swipe between them (Console.swift),
                      buttons (Touches.swift), AVAudioEngine (Son.swift), the Lab's microphone (Micro.swift),
                      files imported, shared or opened with the app, zips, the iCloud Drive copy
                      (Coque.swift), updates from GitHub (MiseAJour.swift)
  TakoTaktLab/        The Lab's library (the TakoTaktLab target: labo/source and the core built with LABO,
                      hidden symbols): console.c, son.c and liste.c of TakoTaktDS/ compiled for it
                      (console_lab.c, son_lab.c, liste_lab.c), micro.c (the iPhone microphone)
    AppIcon.icon      The app icon (Icon Composer document, generated by outils/icone.py)
3ds/                  Native 3DS version (prototype): console.c (main loop), son.c (DSP audio, frame times),
                      agrandir.c (5/4 scaling), materiel.c (all the libctru calls); network from reseau_iphone.c,
                      screens from pixels.c
mac/                  TakoTakt Atelier, the Mac app: TECHNOS.md (languages and tools, and why), PLAN.md (the
                      build plan, one card per session), CLAUDE.md (rules for sessions), iphone/ (its iPhone and
                      iPad app)
box/                  Android app for an old phone used as the router (hotspot, visualizer, stage screen, black box)
  src/…/              Box (home screen), Partage (hotspot), Sonde (search, TTL, mDNS), Pingueur (in-app
                      ICMP pings, keeps the iPhone awake), Appareils (devices), Vue (network and stage
                      screens), Visualiseur (black-and-white visualizer), Coeur (the C mirror from Java),
                      Miroir (finding and following the leader), Scene (decisions at their time and their
                      history), Jam (a jam and its MIDI file), BoiteNoire (saving jams)
  jni/                spectateur.c (ensemble.c as is, sequencer and synth calls recorded instead of
                      played), jni.c (the same for Java)
  essais/             Host tests (Java and C); chef_essai.c, a test leader to run without a DS
pupitre/              The Pupitre (prototype): a home-made MIDI controller, five push encoders and a small
                      greyscale OLED around an ESP32-S3, with an open Wi-Fi network for the DS. On a plain
                      charger it drives the sound of the DS over that network, as a network MIDI session
  v1/logiciel/        Its firmware: plain C core with host tests (essais/), USB MIDI and network card,
                      compiler.sh, flasher.sh; PROTOCOLE.md, what an app and the Pupitre say to each other
  v1/                 A playable mock-up in the browser (node construire.mjs), the build sheets at 1:1 scale
                      (gabarit.sh), the sources of their 3D page (modele/)
  ecrans-trait/       The 194 line drawings it shows; the Mac app and the DS have their own copies
outils/
  box.sh              Builds the box app without Gradle (--installer: onto the phone over adb;
                      --jams: jams to the Mac; --chef: a test leader on the phone)
  mesurer.sh          Runs a bench, MESURE or Lab CHARGE ROM in a separate melonDS and prints its figures
  trois_ds.sh         Builds the 3DS version in devkitPro's Docker image
  publier_3ds.sh      Publishes the 3DS version in a 3ds-N GitHub release
  publier_roms.sh     Publishes both DS ROMs (takotakt.nds, takotakt-lab.nds) in a roms-N GitHub release
  images.swift        Generates source/ds/images.c (font and icons) and ios/TakoTaktDS/Icones.swift (the same
                      icons as vector drawings, for the iPhone app)
  icone.py            Generates icon.gif, labo/icon.gif, 3ds/icone.png and ios/TakoTaktDS/AppIcon.icon
  carte_delta.sh      SD card files for Delta on iOS, written to build/delta/
  maquettes*.py       Mockups of the Lab (build/maquettes-labo/) and of the Mac version (build/maquettes-mac/)
pieuvre/              The interface (thin-line drawings, English) of the DS, the iPhone, the iPad mini and the 3DS, and
                      the DS ROM's build, which takes the rest of source/ in place
  source/             trait/ (the line renderer), dessins/ (one drawing per file), moments/, ui/ (one file per page)
  maquette/           The accepted mockup it is compared with, one reference image per state
  essais/             Host tests: against the mockup, the whole UI on a fake DS (interface.c, one interface_*.h per sampler feature), two
                      consoles mirroring each other (duel.c)
  outils/carte.sh     Backs up a flashcart's SD card, tries the ROM on the copy, installs it, or goes back
morceaux/             Songs transcribed into projects, to copy to takotakt/projets/ on the card
  sds.py              Writes a project file (.sds): the image of projet_t
  red_blue.py         "Rëd Blue" (MANARËM), transcribed from the recording: writes red_blue.sds
  see_you_soon.py     "See You Soon" (boisha), techno, with sounds of its own (not presets): writes see_you_soon.sds
  moon.py             "Moon (And It Went Like)" (Julia Minkin & Kid Francescoli), at half tempo: writes moon_and_it_went_like.sds
```

<details>
<summary><b>French → English glossary</b></summary>

| French | English | French | English |
|---|---|---|---|
| coeur | core | essais | tests |
| synthe | synth | outils | tools |
| rendu | rendering | banc | bench |
| sequenceur | sequencer | mesure | measurement, bar |
| accords | chords | échec | failure |
| batterie | drums | fût | drum (kick, snare, hat) |
| piste | track | pas | step |
| voix | voice | réglages | settings |
| horloge | clock | garde-fou | safeguard |
| reseau | network | stockage | storage |
| ensemble | several DSes playing together | chef / membre | leader / follower |
| miroir | mirror (a DS that replays the leader) | flot | stream |
| dessin | drawing | projet | project |
| trame | sample frame | maquettes | mockups |
| afficheur | display (top screen) | façade | control panel (bottom screen) |
| scène | scene (Live) | geste | gesture (Live) |
| suivante | next | mixage | mixer |
| coque | shell (the Swift side of the iPhone app) | anneau | ring buffer |
| pont | bridge (the C header Swift sees) | son | sound |
| box | router (also the Android phone used as one) | partage | hotspot (tethering) |
| sonde | probe | appareil | device |
| scène | stage (box) / scene (Live) | boîte noire | black box (jam recorder) |
| sourd | deaf (a mirror with no sound) | spectateur | spectator |
| nuage | cloud (of grains) | bégaiement | stutter |
| étouffement | choke group | rendu | render |

</details>

## How it works

- **CPU is the main limit.** One voice costs about 2.9 to 4.8 % of the ARM9 (a sample: 2.9 % in mono, 4.8 % in stereo), and the delay, mix and output 9 % as soon as anything plays (measured in melonDS with `make BANC=1`). Voice counts are set by `NB_VOIX`, `NB_VOIX_SOLO` and `NB_VOIX_LEGER` in [`commun.h`](source/coeur/commun.h); the iPhone build adds `-DNB_VOIX_MAX=32`, which also turns on its finer oscillators (`VOIX_EN_PLUS`; the DS ROM doesn't contain them). When free CPU time drops below 12 %, a safeguard takes voices away, never going below 4. Any change to the render code has to be measured before and after.
- **Audio runs in the main loop, never in an interrupt.** The maxmod stream is in manual mode. During long redraws it still gets refilled every ~2 ms, so changing pages never cuts the sound.
- **The render loops are specialized** for each oscillator mode, so there is no branching per sample. They use `SMULWB` (32 × 16 multiply) through inline assembly, because the compiler does not emit it on its own. `.arm.c` files build as ARM; `.itcm.` files go into ITCM. A voice is rendered by one function compiled twice (`rendre`): oscillator voices pay nothing for the sample reader. Keep function calls (such as a division) out of the hot loops: a call takes half of the loop's registers away. Voices and hot tables live in DTCM through the `RAPIDE` attribute (`commun.h`); the `Makefile` gives DTCM data 6 KB instead of 4.
- **Timers**: dswifi owns TIMER3 of the ARM9, so the app clock runs on TIMER1 + TIMER2.
- **The real sample rate is 32,728.5 Hz** (bus clock / 1024), not `FREQ_ECH` (32,768). Anything that counts time (tempo, MIDI clock, margins) uses `HORLOGE_BUS`, `TOPS_PAR_TRAME` and `TRAMES_MS` from [`commun.h`](source/coeur/commun.h). `FREQ_ECH` is only for the synthesis math.
- **The sequencer runs 62 ms ahead** when a session is open and the project sends MIDI (`AVANCE_MIDI` in [`sequenceur.c`](source/coeur/sequenceur.c)). Its decisions go through a queue, so the synth still plays each note on its exact frame and the screen shows the step being heard.
- **Network MIDI**: macOS closes a session after 60 s without clock sync (CK), and delivers each message at its timestamp. Incoming clock is played at Mac time plus a margin, learned while stopped and fixed during playback.
- **The UI redraws incrementally**, using dirty zones and signatures. The UI test compares every frame with a full redraw. All colours come from the `PAL` palette in [`dessin.h`](pieuvre/source/ui/dessin.h), which changes with the accent colour.

## Contributing

Before opening a pull request:

1. `make` builds with **no warnings**.
2. `make -C essais` ends with **0 failures**, and new logic comes with a new test.
3. For UI changes, `make -C pieuvre/essais` ends with 0 failures too: look at the screenshots in `pieuvre/essais/captures/`.
4. For changes to audio rendering, measure with `make BANC=1` before and after. For audio or drawing changes, measure the demo with `make MESURE=1` and `MESURE=2` (`outils/mesurer.sh` reads all three). The goal is under 80 % total load with no audio dropouts.
5. [`LISEZMOI.md`](LISEZMOI.md) is up to date.

Rules that are easy to break:

- **Never reorder patch parameters** (`P_…` in [`synthe.h`](source/coeur/synthe.h)): project files store them in that order. Add new ones at the end, bump `PROJET_VERSION`, read the old versions in `projet_relire` (see `depuis_v2`, `depuis_v5` and `depuis_v9`) and add a test.
- **No hard-coded colours**: use `PAL` from [`dessin.h`](pieuvre/source/ui/dessin.h).
- **Count time in real frames** (`HORLOGE_BUS`, `TOPS_PAR_TRAME`), never with `FREQ_ECH`.
- **Don't edit `source/ds/images.c` by hand.** Regenerate it with `swift outils/images.swift`, which needs macOS (CoreGraphics and CoreText).
- **Keep the `-marm` rule** in `pieuvre/Makefile`: the `make` 3.81 that ships with macOS would otherwise build `.arm.c` files as Thumb.
- **Write in French**: code, comments, UI and commit messages. Notes are written as letters, with MIDI 60 = C3.

### Not yet checked on hardware

The tests and melonDS cover a lot, but some things can only be checked on a real console: the sound itself, the feel of the touch screen, saving to the R4's SD card (it works in melonDS with a DLDI card), the real CPU load, and RTP-MIDI sessions longer than about a minute (melonDS's emulated Wi-Fi stops sending after ~50 s).

The iPad mini app installs on a real iPad mini (iOS 9.3.5) with its iCloud entitlements and launches into TakoTakt DS, with the UI on screen and the demo playing out loud; swiping the top screen brings up the Lab and back. Its iCloud Drive copy reaches a Mac on the same account (projects, settings and a take recorded in the Lab), so Apple's servers still serve iOS 9; on the very first launch iOS gave the app no account yet, and the copy went out on a later thirty-second pass. Not checked there yet: the restore on a fresh install and deletions following through; what the microphone records (a take exists but hasn't been listened to), the pinch, the file picker and share sheet; the A5's load with the Lab and at 32 voices (iOS logs a non-fatal resource report a minute after launch, not read yet); pitch and latency, touch, the network. It builds for the simulator but hasn't been run in it.

The iPhone app's two games have only been tried in the simulator and in the host test: on a real iPhone (14 Pro) a take could be recorded but nothing played afterwards: the playback engine had opened the input itself and would not restart once the phone was back to playback only. The microphone now has an engine of its own, and the playback engine is rebuilt if it fails to restart. In the simulator, with the microphone allowed, a take records, plays back, is kept and played by the phrase; the fix has not been checked on the phone yet, nor have levels, gains or Bluetooth headphones.

The iPhone app has only run in the simulator so far: demo playing with no dropouts at 1–3 % CPU, and mirroring a leader running on the Mac. Still unchecked: mirroring a real DS through a router, a real Mac session from the phone, the sound, latency and touch feel on a real iPhone, and playback with the phone locked. The in-app update has only been checked in the simulator, against this repository's real (still empty) list of releases. Installing a published release has since worked on an iPhone 14 Pro: a working copy found version 53 and iOS installed it from GitHub's storage. The *Max* processor setting hasn't run in the simulator (its audio service stopped answering that day, before any DS code ran) nor on a real iPhone yet: its CPU load at 32 voices and how the finer sound actually sounds are still to check, as is the DS's *Léger* setting in melonDS (it only removes voices).

Six recent changes also still need checking. The ensemble (several DSes), project sending included, has only been tested on the host and partly in melonDS: it needs two real consoles, and a console with Delta for the router link and the mirror. The second is the interface: its colours on the DS screens, the feel of the larger Compo touch targets with a stylus, and its drawing cost, which hasn't been measured yet, even in melonDS. The third is tempo stability over real Wi-Fi with the 62 ms lookahead. The fourth is the Live mode, which has only run in the host tests so far: the feel of its pads, how its gestures sound (the XY filter steps once per frame), and its drawing cost. The fifth is samples: loading them from a real card (how long it takes, and memory use with Wi-Fi under load), how the picker feels while each one loads, and how they sound. The sixth is the whole sampler: nobody has listened to it yet, and what 200 grains cost on an iPhone has not been measured. Reports from real hardware are very welcome.

## Related

TakoTakt DS is the companion of **TakoTakt**, a macOS app that can follow the DS clock through the click track on an audio input.

## Credits

- Built with [BlocksDS](https://codeberg.org/blocksds/sdk): libnds (zlib, with FatFs), maxmod (ISC) and DSWiFi (MIT, with lwIP under BSD).
- [Inter](https://rsms.me/inter/) font, under the SIL Open Font License 1.1 ([`outils/polices/Inter-LICENSE-OFL.txt`](outils/polices/Inter-LICENSE-OFL.txt)).
