# Hardware spec sheets (hardware module)
*For projects that run on the owner's own machines (local AI, desktop apps). Hosted-only projects never need this.*

Every machine the project runs on (not Claude's cloud session) gets a spec sheet in `docs/hardware/`, made by running this on that machine (only Node needed; Windows, macOS or Linux):
```bash
node kit/hardware-test.js "<machine name>"
```
It records processor, cores, instruction sets (AVX, AVX2, AVX-512, ARM), memory, each graphics card with its video memory, disks and the system version. It never saves serial numbers, user names, network names, or IP and MAC addresses, and lists plainly what it could not read. Run it again after any hardware change, then push the sheet or paste it to Claude.

**Before picking AI models, model sizes or heavy settings, plan from these sheets.** A machine with no sheet gets one first. Remember the owner usually reaches a friend's machine by remote terminal: ask once whether they are at it before planning a step that needs it. `node kit/check.js` makes sure each sheet's machine-readable copy still reads.
