// Hardware test: writes a spec sheet for the machine it runs on to docs/hardware/<name>.md.
// Run it once on every machine this project runs on, and again after any hardware change:
//     node kit/hardware-test.js "Aaron's rig"
//     node kit/hardware-test.js --print          (show the sheet, save nothing)
// Needs only Node, on Windows, macOS or Linux: it asks the system's own tools and says plainly
// what it could not read. It never saves serial numbers, user names, the computer's network name,
// or IP or MAC addresses. You choose the machine's name.
// 📘 Spec sheet: the list of what a machine has (processor, memory, graphics card, disks).
// Claude plans from these sheets before picking AI models, model sizes or heavy settings (kit/guides/hardware.md).
'use strict';
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const GB = 1024 ** 3;
const MB = 1024 ** 2;
const unread = []; // what could not be read, listed in the sheet so nobody mistakes "unknown" for "no"

// Run a command. found=false means it is not installed; out is null when it failed.
function exec(cmd, args, timeout = 30000) {
  try {
    const r = spawnSync(cmd, args, { encoding: 'utf8', timeout, windowsHide: true, maxBuffer: 64 * MB });
    const found = !(r.error && r.error.code === 'ENOENT');
    return { found, out: r.status === 0 && r.stdout ? r.stdout : null };
  } catch (e) { return { found: false, out: null }; }
}
const run = (cmd, args, t) => exec(cmd, args, t).out;
const read = f => { try { return fs.readFileSync(f, 'utf8').trim(); } catch (e) { return null; } };
const json = t => { try { return JSON.parse(t); } catch (e) { return null; } };
const list = x => (x == null ? [] : Array.isArray(x) ? x : [x]);
const num = x => { const t = String(x == null ? '' : x).trim(); if (t.startsWith('-')) return null; const n = Number(t.replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 ? n : null; };
const clean = s => (s == null ? null : String(s).replace(/\s+/g, ' ').trim() || null);
// Manufacturers sometimes leave placeholder text where a name should be.
const real = s => (s && !/to be filled|system (product|manufacturer)|default string|not specified|^o\.?e\.?m\.?$|^none$/i.test(s) ? s : null);
// Sizes such as "8 GB" or "1536 MB" (macOS reports) into bytes.
function sizeText(s) {
  const m = String(s || '').match(/([\d.]+)\s*(TB|GB|MB)/i);
  return m ? Math.round(parseFloat(m[1]) * { TB: 1024 ** 4, GB, MB }[m[2].toUpperCase()]) : null;
}

// --- Instruction sets: [Linux /proc/cpuinfo word, macOS sysctl word or key, Windows feature number]
// 📘 Instruction sets are extra abilities a processor has. Many AI runtimes need AVX2 (x86) or
// NEON and dot product (ARM) to run at full speed, and AVX-512 speeds some of them up further.
const X86 = {
  'SSE4.2': ['sse4_2', 'SSE4.2', 38], AVX: ['avx', 'AVX1.0', 39], AVX2: ['avx2', 'AVX2', 40],
  FMA: ['fma', 'FMA', null], F16C: ['f16c', 'F16C', null], 'AVX-512F': ['avx512f', 'AVX512F', 41],
  'AVX-512 VNNI': ['avx512_vnni', 'AVX512VNNI', null], 'AVX-512 BF16': ['avx512_bf16', null, null],
  'AVX-VNNI': ['avx_vnni', null, null], AMX: ['amx_tile', null, null],
};
const ARM = {
  NEON: ['asimd', 'hw.optional.AdvSIMD', null], 'Dot product': ['asimddp', 'hw.optional.arm.FEAT_DotProd', 43],
  I8MM: ['i8mm', 'hw.optional.arm.FEAT_I8MM', null], BF16: ['bf16', 'hw.optional.arm.FEAT_BF16', null],
  SVE: ['sve', null, null], SVE2: ['sve2', null, null], SME: ['sme', 'hw.optional.arm.FEAT_SME', null],
};
const isArm = () => /arm/i.test(os.arch());

// --- Windows: one PowerShell call gathers everything (it is slow to start, so only once).
// Only named, non-identifying fields are selected; serial numbers and the computer name never are.
function windowsInfo() {
  const ps = `$ErrorActionPreference='SilentlyContinue'; $o=@{}
$o.cpu=@(Get-CimInstance Win32_Processor | Select-Object Name,NumberOfCores,NumberOfLogicalProcessors,MaxClockSpeed)
$o.gpu=@(Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion)
$o.gpureg=@(Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*' | Select-Object DriverDesc,@{n='mem';e={$_.'HardwareInformation.qwMemorySize'}})
$o.vol=@(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | Select-Object DeviceID,Size,FreeSpace,FileSystem)
$o.pd=@(Get-PhysicalDisk | Select-Object FriendlyName,@{n='Media';e={[string]$_.MediaType}},@{n='Bus';e={[string]$_.BusType}},Size)
$o.os=Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version
$o.cs=Get-CimInstance Win32_ComputerSystem | Select-Object Manufacturer,Model
$o.mem=@(Get-CimInstance Win32_PhysicalMemory | Select-Object SMBIOSMemoryType,Speed,ConfiguredClockSpeed)
try { Add-Type -Namespace HW -Name K -MemberDefinition '[DllImport("kernel32.dll")] public static extern bool IsProcessorFeaturePresent(uint f);'
  $o.pf=@{}; foreach ($f in 36..45) { $o.pf["$f"]=[HW.K]::IsProcessorFeaturePresent($f) } } catch {}
$o | ConvertTo-Json -Depth 4 -Compress`;
  const encoded = Buffer.from(ps, 'utf16le').toString('base64');
  for (const shell of ['powershell', 'pwsh']) {
    const out = run(shell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], 90000);
    const data = json(out);
    if (data) return data;
  }
  unread.push('Windows details (PowerShell did not answer), so only the basics Node knows are shown');
  return {};
}

// --- macOS: one system_profiler call for graphics, storage, memory and the Mac model.
function macInfo() {
  const sp = json(run('system_profiler', ['-json', 'SPDisplaysDataType', 'SPStorageDataType', 'SPMemoryDataType', 'SPHardwareDataType'], 90000)) || {};
  const sysctl = k => clean(run('sysctl', ['-n', k], 5000));
  return { sp, sysctl };
}

function nvidiaGpus() {
  for (const exe of ['nvidia-smi', '/usr/lib/wsl/lib/nvidia-smi']) {
    const probe = exec(exe, ['--query-gpu=name', '--format=csv,noheader']);
    if (!probe.found) continue;
    if (!probe.out) { unread.push('NVIDIA card details (nvidia-smi is installed but did not answer; the driver may need a restart or reinstall)'); return []; }
    let out = run(exe, ['--query-gpu=name,memory.total,driver_version,compute_cap', '--format=csv,noheader,nounits']);
    const withCap = !!out;
    if (!out) out = run(exe, ['--query-gpu=name,memory.total,driver_version', '--format=csv,noheader,nounits']) || '';
    const cuda = ((run(exe, []) || '').match(/CUDA Version:\s*([\d.]+)/) || [])[1] || null;
    return out.trim().split('\n').filter(Boolean).map(line => {
      const p = line.split(',').map(s => s.trim());
      return { name: p[0], vendor: 'NVIDIA', vramBytes: num(p[1]) ? num(p[1]) * MB : null, integrated: false,
        driver: p[2] || null, cuda, computeCapability: withCap && /^\d/.test(p[3] || '') ? p[3] : null };
    });
  }
  return [];
}

const INTEGRATED = /UHD|Iris|HD Graphics|Radeon\(TM\) Graphics|Radeon Graphics$|Vega \d+ Graphics|Adreno|Arc\(TM\) Graphics$/i;

function collect() {
  const platform = process.platform;
  const d = { cpu: {}, ram: {}, gpus: [], disks: [], volumes: [], os: {}, environment: [] };
  const flags = {};
  const table = isArm() ? ARM : X86;

  // --- Things Node knows on every system.
  const cpus = os.cpus();
  d.cpu.model = clean(cpus[0] && cpus[0].model);
  d.cpu.threads = cpus.length || null;
  d.ram.totalBytes = os.totalmem();
  d.os.arch = os.arch();
  if (platform !== 'win32' && platform !== 'darwin') d.os.kernel = os.release();

  if (platform === 'win32') {
    const w = windowsInfo();
    const cpu = list(w.cpu);
    if (cpu.length) {
      d.cpu.model = clean(cpu[0].Name) || d.cpu.model;
      d.cpu.sockets = cpu.length;
      d.cpu.cores = cpu.reduce((s, c) => s + (num(c.NumberOfCores) || 0), 0) || null;
      d.cpu.threads = cpu.reduce((s, c) => s + (num(c.NumberOfLogicalProcessors) || 0), 0) || d.cpu.threads;
      d.cpu.maxMHz = num(cpu[0].MaxClockSpeed);
    }
    for (const [name, [, , pf]] of Object.entries(table)) {
      if (pf != null && w.pf && w.pf[String(pf)] !== undefined) flags[name] = !!w.pf[String(pf)];
      else if (isArm() && name === 'NEON') flags[name] = true; // every 64-bit ARM processor has it
    }
    if (!w.pf) unread.push('Instruction sets (Windows did not allow the check)');
    else if (!isArm()) unread.push('Some instruction sets (Windows reports only SSE4.2, AVX, AVX2 and AVX-512F)');
    const mem = list(w.mem);
    const memType = { 20: 'DDR', 21: 'DDR2', 24: 'DDR3', 26: 'DDR4', 29: 'LPDDR3', 30: 'LPDDR4', 34: 'DDR5', 35: 'LPDDR5' };
    if (mem.length) {
      d.ram.type = memType[mem[0].SMBIOSMemoryType] || null;
      d.ram.speedMTs = num(mem[0].ConfiguredClockSpeed) || num(mem[0].Speed);
      d.ram.sticks = mem.length;
    }
    const nv = nvidiaGpus();
    d.gpus.push(...nv);
    const reg = list(w.gpureg);
    for (const g of list(w.gpu)) {
      const name = clean(g.Name);
      if (!name || /^Microsoft (Basic|Remote)/i.test(name) || (nv.length && /NVIDIA/i.test(name))) continue;
      const r = reg.find(x => clean(x.DriverDesc) === name && num(x.mem));
      const vram = r ? num(r.mem) : num(g.AdapterRAM);
      if (!r && vram) unread.push(`Exact video memory of ${name} (Windows caps its older figure at 4 GB)`);
      d.gpus.push({ name, vendor: /AMD|Radeon/i.test(name) ? 'AMD' : /Intel/i.test(name) ? 'Intel' : /NVIDIA/i.test(name) ? 'NVIDIA' : null,
        vramBytes: vram, integrated: INTEGRATED.test(name), driver: clean(g.DriverVersion) });
    }
    const media = { 3: 'HDD', 4: 'SSD', 5: 'SCM' };
    const bus = { 3: 'ATA', 7: 'USB', 8: 'RAID', 10: 'SAS', 11: 'SATA', 12: 'SD card', 17: 'NVMe' };
    for (const p of list(w.pd)) {
      d.disks.push({ model: clean(p.FriendlyName), sizeBytes: num(p.Size),
        kind: media[p.Media] || (/^(HDD|SSD|SCM)$/.test(p.Media) ? p.Media : null),
        bus: bus[p.Bus] || (p.Bus && !/^\d+$/.test(p.Bus) && p.Bus !== 'Unknown' ? p.Bus : null) });
    }
    for (const v of list(w.vol)) {
      d.volumes.push({ mount: v.DeviceID, fs: v.FileSystem || null, sizeBytes: num(v.Size), freeBytes: Number(v.FreeSpace) || 0 });
    }
    const caption = clean(w.os && w.os.Caption);
    const ver = clean(w.os && w.os.Version) || os.release();
    // Windows 11 still calls itself 10 in some places; build 22000 and later is 11.
    const build = +(String(ver).split('.')[2] || 0);
    d.os.name = caption ? caption.replace(/^Microsoft\s+/, '') : (build >= 22000 ? 'Windows 11' : os.version());
    if (build >= 22000) d.os.name = d.os.name.replace(/Windows 10/, 'Windows 11');
    d.os.version = ver;
    const cs = w.cs || {};
    d.computer = [real(clean(cs.Manufacturer)), real(clean(cs.Model))].filter(Boolean).join(' ') || null;
    if (/virtual|vmware|virtualbox|kvm|qemu|hyper-v/i.test(d.computer || '')) d.environment.push('virtual machine');
  } else if (platform === 'darwin') {
    const { sp, sysctl } = macInfo();
    d.cpu.model = sysctl('machdep.cpu.brand_string') || d.cpu.model;
    d.cpu.cores = num(sysctl('hw.physicalcpu'));
    d.cpu.threads = num(sysctl('hw.logicalcpu')) || d.cpu.threads;
    d.cpu.sockets = num(sysctl('hw.packages'));
    const perf = num(sysctl('hw.perflevel0.physicalcpu'));
    const eff = num(sysctl('hw.perflevel1.physicalcpu'));
    if (perf && eff) d.cpu.split = `${perf} performance + ${eff} efficiency`;
    if (isArm()) {
      // No Apple chip has the sets without a key here (SVE, SVE2), so those read as lacking.
      for (const [name, [, key]] of Object.entries(table)) flags[name] = key ? sysctl(key) === '1' : false;
    } else {
      const words = ((sysctl('machdep.cpu.features') || '') + ' ' + (sysctl('machdep.cpu.leaf7_features') || '')).toUpperCase().split(/\s+/);
      // Sets without a word here (AMX, AVX-VNNI, AVX-512 BF16) came after the last Intel Mac.
      for (const [name, [, word]] of Object.entries(table)) flags[name] = word ? words.includes(word.toUpperCase()) : false;
      if (sysctl('sysctl.proc_translated') === '1') d.environment.push('Rosetta (Intel copy of Node on an Apple chip; run an Apple-chip Node for the true processor details)');
    }
    if (sysctl('kern.hv_vmm_present') === '1') d.environment.push('virtual machine');
    const hw = list(sp.SPHardwareDataType)[0] || {};
    d.computer = clean([hw.machine_name, hw.machine_model].filter(Boolean).join(' ')) || null;
    const memItem = list(sp.SPMemoryDataType)[0] || {};
    const dimm = list(memItem._items)[0] || memItem;
    d.ram.type = clean(dimm.dimm_type) && !/empty/i.test(dimm.dimm_type) ? clean(dimm.dimm_type) : null;
    d.ram.speedMTs = num(dimm.dimm_speed);
    for (const g of list(sp.SPDisplaysDataType)) {
      const apple = /apple/i.test(String(g.sppci_vendor || g.sppci_model));
      d.gpus.push({ name: clean(g.sppci_model), vendor: apple ? 'Apple' : clean(String(g.sppci_vendor || g.spdisplays_vendor || '').replace(/^sppci_vendor_/, '')),
        vramBytes: apple ? null : sizeText(g.spdisplays_vram || g.spdisplays_vram_shared), integrated: apple || !!g.spdisplays_vram_shared,
        gpuCores: num(g.sppci_cores), metal: clean(String(g.spdisplays_mtlgpufamilysupport || '').replace(/^spdisplays_/, '')) });
    }
    const seen = new Set();
    for (const v of list(sp.SPStorageDataType)) {
      const pd = v.physical_drive || {};
      if (pd.device_name && !seen.has(pd.device_name)) {
        seen.add(pd.device_name);
        d.disks.push({ model: clean(pd.device_name), sizeBytes: null, kind: /ssd/i.test(pd.medium_type) ? 'SSD' : /rotational|hdd/i.test(pd.medium_type) ? 'HDD' : null,
          bus: clean(pd.protocol), internal: pd.is_internal_disk === 'yes' });
      }
      d.volumes.push({ mount: v.mount_point || v._name, fs: clean(v.file_system), sizeBytes: num(v.size_in_bytes), freeBytes: Number(v.free_space_in_bytes) || 0 });
    }
    d.os.name = 'macOS ' + (clean(run('sw_vers', ['-productVersion'])) || '');
    d.os.version = clean(run('sw_vers', ['-buildVersion']));
  } else {
    // --- Linux (and other Unix-like systems): mostly plain files under /proc and /sys.
    const info = read('/proc/cpuinfo') || '';
    const field = (text, key) => (text.match(new RegExp('^' + key + '\\s*:\\s*(.+)$', 'mi')) || [])[1];
    const lscpu = run('lscpu', []) || '';
    d.cpu.model = clean(field(info, 'model name') || field(lscpu, 'Model name')) || d.cpu.model;
    const perSocket = num(field(lscpu, 'Core\\(s\\) per socket'));
    const sockets = num(field(lscpu, 'Socket\\(s\\)'));
    if (perSocket && sockets) { d.cpu.cores = perSocket * sockets; d.cpu.sockets = sockets; } else {
      // Fallback: count the distinct (socket, core) pairs listed in /proc/cpuinfo.
      const pairs = new Set(info.split(/\n\s*\n/).map(b => (field(b, 'physical id') || '0') + ':' + field(b, 'core id')).filter(p => !p.endsWith('undefined')));
      d.cpu.cores = pairs.size || null;
      d.cpu.sockets = new Set(info.split(/\n\s*\n/).map(b => field(b, 'physical id')).filter(Boolean)).size || null;
    }
    d.cpu.maxMHz = num(field(lscpu, 'CPU max MHz'));
    const words = ((field(info, 'flags') || field(info, 'Features') || '')).toLowerCase().split(/\s+/);
    if (words.length > 1) for (const [name, [word]] of Object.entries(table)) flags[name] = words.includes(word);
    else unread.push('Instruction sets (/proc/cpuinfo lists none)');
    if (words.includes('hypervisor')) d.environment.push('virtual machine');
    const version = read('/proc/version') || '';
    if (/microsoft/i.test(version)) d.environment.push('WSL (Linux inside Windows: only NVIDIA cards are visible here)');
    const cg = read('/proc/1/cgroup') || '';
    if (fs.existsSync('/.dockerenv') || fs.existsSync('/run/.containerenv') || /docker|kubepods|containerd|lxc/.test(cg)) d.environment.push('container');
    // Limits a container may put on top of the machine (cgroup v2, then v1).
    const cpuMax = (read('/sys/fs/cgroup/cpu.max') || '').split(' ');
    const [qa, qb] = cpuMax[0] && cpuMax[0] !== 'max' ? [cpuMax[0], cpuMax[1]] : [read('/sys/fs/cgroup/cpu/cpu.cfs_quota_us'), read('/sys/fs/cgroup/cpu/cpu.cfs_period_us')];
    const quota = num(qa) && num(qb) ? num(qa) / num(qb) : null;
    if (quota && quota < (d.cpu.threads || Infinity)) d.cpu.usableHere = Math.round(quota * 10) / 10;
    const memMax = num(read('/sys/fs/cgroup/memory.max')) || num(read('/sys/fs/cgroup/memory/memory.limit_in_bytes'));
    if (memMax && memMax < d.ram.totalBytes) d.ram.usableHereBytes = memMax;
    d.computer = [real(clean(read('/sys/class/dmi/id/sys_vendor'))), real(clean(read('/sys/class/dmi/id/product_name')))].filter(Boolean).join(' ') || null;
    unread.push('Memory type and speed (Linux shows them only to an administrator)');

    const nv = nvidiaGpus();
    d.gpus.push(...nv);
    // Other cards (AMD, Intel) through the kernel's own list.
    const drm = '/sys/class/drm';
    const vendors = { '0x10de': 'NVIDIA', '0x1002': 'AMD', '0x8086': 'Intel' };
    const lspciOk = exec('lspci', ['-mm', '-s', '00:00.0']).found;
    for (const card of fs.existsSync(drm) ? fs.readdirSync(drm).filter(n => /^card\d+$/.test(n)) : []) {
      const dev = path.join(drm, card, 'device');
      const vendor = vendors[read(path.join(dev, 'vendor'))] || null;
      if (vendor === 'NVIDIA' && nv.length) continue;
      let name = null;
      if (lspciOk) {
        let slot = '';
        try { slot = path.basename(fs.realpathSync(dev)); } catch (e) {}
        const q = slot ? (run('lspci', ['-mm', '-s', slot]) || '').match(/"[^"]*"/g) || [] : [];
        name = q[2] ? clean((q[1] || '').replace(/"/g, '').replace(/ Corporation|, Inc\.| \[AMD\/ATI\]/g, '') + ' ' + q[2].replace(/"/g, '')) : null;
      }
      const vram = num(read(path.join(dev, 'mem_info_vram_total')));
      d.gpus.push({ name: name || (vendor ? vendor + ' graphics' : 'Graphics card'), vendor, vramBytes: vram,
        integrated: vendor === 'Intel' && !vram ? true : (vram && vram < 2 * GB ? true : false) });
    }
    if (!lspciOk && d.gpus.length > nv.length) unread.push('Exact names of non-NVIDIA cards (install pciutils for them)');

    // Physical disks from /sys/block; their size is counted in 512-byte sectors.
    for (const b of fs.existsSync('/sys/block') ? fs.readdirSync('/sys/block') : []) {
      if (/^(loop|ram|zram|sr|fd|dm-|md|nbd)/.test(b)) continue;
      const base = path.join('/sys/block', b);
      const size = num(read(path.join(base, 'size')));
      if (!size || size * 512 < GB) continue; // skip tiny helper disks
      let where = '';
      try { where = fs.realpathSync(base); } catch (e) {}
      d.disks.push({ model: clean(read(path.join(base, 'device', 'model'))) || b, sizeBytes: size * 512,
        kind: b.startsWith('vd') ? null : read(path.join(base, 'queue', 'rotational')) === '1' ? 'HDD' : 'SSD',
        bus: b.startsWith('nvme') ? 'NVMe' : /\/usb\d/.test(where) ? 'USB' : b.startsWith('mmc') ? 'SD/eMMC' : b.startsWith('vd') ? 'virtual' : 'SATA/SAS' });
    }
    // Filesystems in use, with free space.
    const realFs = /^(ext[234]|xfs|btrfs|zfs|f2fs|ntfs3?|fuseblk|vfat|exfat|apfs|hfsplus|bcachefs|jfs|reiserfs|9p|drvfs)$/;
    const seen = new Set();
    for (const line of (read('/proc/mounts') || '').split('\n')) {
      const [dev, rawMount, type] = line.split(' ');
      if (!type) continue;
      const mount = rawMount.replace(/\\040/g, ' ');
      if (!(realFs.test(type) || (type === 'overlay' && mount === '/'))) continue;
      if (/^\/(proc|sys|dev|run|snap|boot|var\/lib\/(docker|containers))(\/|$)/.test(mount) || seen.has(dev)) continue;
      seen.add(dev);
      const room = space(mount);
      if (room.sizeBytes && room.sizeBytes >= GB) d.volumes.push({ mount, fs: type, ...room });
    }
    const rel = read('/etc/os-release') || '';
    d.os.name = clean((rel.match(/^PRETTY_NAME="?([^"\n]+)"?/m) || [])[1]) || 'Linux';
    d.os.version = clean((rel.match(/^VERSION_ID="?([^"\n]+)"?/m) || [])[1]);
  }

  d.cpu.instructionSets = flags;
  for (const name of Object.keys(table)) if (!(name in flags) && !unread.some(u => /^Instruction sets|^Some instruction/.test(u))) unread.push('Instruction set ' + name);
  if (!d.gpus.length) d.gpuNote = 'No graphics card found' + (d.environment.length ? ' (normal inside a ' + d.environment.join(', ') + ')' : '');
  if (!d.cpu.cores) unread.push('Number of physical cores');
  return d;
}

// Free space for one folder (Node 18.15 and later), falling back to `df` elsewhere.
function space(dir) {
  try {
    const s = fs.statfsSync(dir);
    return { sizeBytes: s.blocks * s.bsize, freeBytes: s.bavail * s.bsize };
  } catch (e) {
    const row = (run('df', ['-kP', dir]) || '').trim().split('\n')[1];
    const p = row ? row.split(/\s+/) : [];
    return { sizeBytes: num(p[1]) ? num(p[1]) * 1024 : null, freeBytes: num(p[3]) ? num(p[3]) * 1024 : 0 };
  }
}

// Last guard: remove this computer's user name, network name and anything shaped like a MAC address
// from every value, in case a system tool slipped one in (for example in a folder path).
function scrub(value) {
  let user = '';
  try { user = os.userInfo().username; } catch (e) {}
  const host = os.hostname().split('.')[0];
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rules = [[/\b([0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi, '<hidden>']];
  if (user.length >= 2) rules.push([new RegExp('(?<![\\w])' + esc(user) + '(?![\\w])', 'gi'), '<user>']);
  if (host.length >= 3) rules.push([new RegExp('(?<![\\w])' + esc(host) + '(?![\\w])', 'gi'), '<this computer>']);
  const walk = v => (typeof v === 'string' ? rules.reduce((s, [re, to]) => s.replace(re, to), v)
    : Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v);
  return walk(value);
}

const gb = b => (b ? (b >= 1024 * GB ? (b / 1024 / GB).toFixed(1) + ' TB' : (b / GB).toFixed(b < 10 * GB ? 1 : 0) + ' GB') : '?');

function render(name, d, date) {
  const yes = o => Object.entries(o).filter(([, v]) => v).map(([k]) => k);
  const no = o => Object.entries(o).filter(([, v]) => !v).map(([k]) => k);
  const c = d.cpu;
  const rows = [
    ['Computer', d.computer],
    ['System', [d.os.name, d.os.version && !String(d.os.name).includes(d.os.version) ? d.os.version : null].filter(Boolean).join(' ') + ` (${d.os.arch}${d.os.kernel ? ', kernel ' + d.os.kernel : ''})`],
    ['Runs in', d.environment.length ? d.environment.join('; ') : null],
    ['Processor', [c.model, [c.cores && c.cores + ' cores', c.threads && c.threads + ' threads', c.sockets > 1 && c.sockets + ' sockets', c.split, c.maxMHz && (c.maxMHz / 1000).toFixed(1) + ' GHz max'].filter(Boolean).join(', ')].filter(Boolean).join(': ')
      + (c.usableHere ? ` (this container may use ${c.usableHere})` : '')],
    ['Instruction sets', Object.keys(c.instructionSets).length ? 'Has: ' + (yes(c.instructionSets).join(', ') || 'none of those checked') + (no(c.instructionSets).length ? '. Lacks: ' + no(c.instructionSets).join(', ') : '') : null],
    ['Memory (RAM)', gb(d.ram.totalBytes) + [d.ram.type, d.ram.speedMTs && d.ram.speedMTs + ' MT/s', d.ram.sticks && d.ram.sticks + ' sticks'].filter(Boolean).map(s => ', ' + s).join('')
      + (d.ram.usableHereBytes ? ` (this container may use ${gb(d.ram.usableHereBytes)})` : '')],
  ];
  if (!d.gpus.length) rows.push(['Graphics', d.gpuNote]);
  d.gpus.forEach((g, i) => rows.push(['Graphics' + (d.gpus.length > 1 ? ' ' + (i + 1) : ''), [g.name,
    g.vendor === 'Apple' ? 'shares the system memory (unified memory)' : g.vramBytes ? gb(g.vramBytes) + ' video memory' + (g.integrated ? ' (built in, shares system memory)' : '') : g.integrated ? 'built in, shares system memory' : 'video memory unknown',
    g.gpuCores && g.gpuCores + ' GPU cores', g.driver && 'driver ' + g.driver, g.cuda && 'CUDA ' + g.cuda, g.computeCapability && 'compute capability ' + g.computeCapability, g.metal && g.metal.replace(/metal/i, 'Metal ')].filter(Boolean).join(', ')]));
  d.disks.forEach((k, i) => rows.push(['Disk' + (d.disks.length > 1 ? ' ' + (i + 1) : ''), [k.model, k.sizeBytes && gb(k.sizeBytes), k.kind, k.bus].filter(Boolean).join(', ')]));
  d.volumes.forEach(v => rows.push(['Free space ' + v.mount, `${gb(v.freeBytes)} free of ${gb(v.sizeBytes)}` + (v.fs ? ` (${v.fs})` : '')]));
  const cell = s => String(s).replace(/\|/g, '\\|');
  return [
    `# Hardware spec sheet: ${name}`,
    `*Made by \`node kit/hardware-test.js\` on ${date}. Run it again on this machine after any hardware change. It holds no serial numbers, user names or network addresses. Free space is as of that day.*`,
    '',
    '| Part | Details |',
    '| :-- | :-- |',
    ...rows.filter(([, v]) => v).map(([k, v]) => `| ${cell(k)} | ${cell(v)} |`),
    '',
    '## Could not be read',
    ...(unread.length ? [...new Set(unread)].map(u => '- ' + u) : ['- Nothing: every part above was read from the system.']),
    '',
    '## Machine-readable copy',
    '```json',
    JSON.stringify({ schema: 1, name, date, ...d, unread: [...new Set(unread)] }, null, 2),
    '```',
    '',
  ].join('\n');
}

async function askName() {
  if (!process.stdin.isTTY) return null;
  const rl = require('readline').createInterface({ input: process.stdin, output: process.stdout });
  const answer = await new Promise(r => rl.question('Name this machine (for example "Aaron\'s rig" or "Dan\'s laptop"): ', r));
  rl.close();
  return clean(answer);
}

async function main() {
  const args = process.argv.slice(2);
  const printOnly = args.includes('--print');
  let name = clean(args.filter(a => !a.startsWith('--')).join(' ')) || (printOnly ? 'this machine' : await askName());
  if (!name) {
    console.log('Give the machine a name, for example:\n    node kit/hardware-test.js "Aaron\'s rig"\n(or add --print to only show the sheet)');
    process.exit(1);
  }
  const slug = name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'machine';
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  console.log('Reading this machine\'s hardware (up to a minute on Windows and macOS)...');
  const sheet = render(name, scrub(collect()), date);
  console.log('\n' + sheet);
  if (printOnly) return;
  const dir = path.join(__dirname, '..', 'docs', 'hardware');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, slug + '.md');
  const existed = fs.existsSync(file);
  fs.writeFileSync(file, sheet);
  console.log(`${existed ? 'Updated' : 'Saved'} docs/hardware/${slug}.md.`);
  console.log('Next: push it on a branch (or ask Claude to), or paste the sheet above to Claude in a session on this project.');
}

if (require.main === module) main().catch(e => { console.log('Hardware test stopped: ' + e.message); process.exit(1); });
module.exports = { collect, render, scrub };
