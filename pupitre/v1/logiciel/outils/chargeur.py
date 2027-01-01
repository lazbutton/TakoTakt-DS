# Une carte sous CircuitPython (le premier programme d'essai) : lui demander de redémarrer dans son chargeur, celui de la puce, pour
# recevoir un autre logiciel sans toucher à ses boutons. python3 chargeur.py /dev/cu.usbmodem…
import os, sys, termios, time, tty
f = os.open(sys.argv[1], os.O_RDWR | os.O_NOCTTY)
tty.setraw(f, termios.TCSANOW)
for ligne in (b'\x03', b'\x03\r\n', b'import microcontroller as m\r\n', b'm.on_next_reset(m.RunMode.BOOTLOADER)\r\n', b'm.reset()\r\n'):
    try: os.write(f, ligne)
    except OSError: break
    time.sleep(0.4)
try: os.close(f)
except OSError: pass
