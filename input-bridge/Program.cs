using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

namespace SnxInputBridge;

/// <summary>
/// Keyboard/mouse input adapter for ScarletNX running Bayonetta Origins.
///
/// The mapping follows Storybook's default Bayonetta Origins layout:
///   Left stick: WASD          Right stick: IJKL
///   L: Q                      ZL: LShift or E
///   ZR: Mouse1 or O           R: Mouse2 or U
///   A: Space or Enter         B: Backspace or V
///   X: R or Mouse4            Y: F or Mouse5
///   Plus: Esc                 Minus: Tab
///   D-pad: arrows or 1/2/3/4
///
/// ScarletNX's native keyboard handler already understands WASD/IJKL/Q/arrows as
/// well as a few unrelated default keys. This bridge translates the remaining
/// Storybook keys and mouse buttons into keys that ScarletNX already maps to the
/// right virtual controller buttons. It only acts while the game's own window is
/// the foreground window and never modifies ScarletNX's files or process memory.
/// </summary>
internal static class Program
{
    private const int WhKeyboardLl = 13;
    private const int WhMouseLl = 14;
    private const int WmKeyDown = 0x0100;
    private const int WmKeyUp = 0x0101;
    private const int WmSysKeyDown = 0x0104;
    private const int WmSysKeyUp = 0x0105;
    private const int WmLButtonDown = 0x0201;
    private const int WmLButtonUp = 0x0202;
    private const int WmRButtonDown = 0x0204;
    private const int WmRButtonUp = 0x0205;
    private const int WmMButtonDown = 0x0207;
    private const int WmMButtonUp = 0x0208;
    private const int WmXButtonDown = 0x020B;
    private const int WmXButtonUp = 0x020C;
    private const uint LlkfInjected = 0x00000001;
    private const uint LlkfLowerIlInjected = 0x00000002;
    private const uint KeyEventExtended = 0x0001;
    private const uint KeyEventKeyUp = 0x0002;
    private static readonly UIntPtr BridgeTag = new(0x534E5849UL); // "SNXI"

    private const int VkBack = 0x08;
    private const int VkTab = 0x09;
    private const int VkReturn = 0x0D;
    private const int VkShift = 0x10;
    private const int VkControl = 0x11;
    private const int VkMenu = 0x12;
    private const int VkEscape = 0x1B;
    private const int VkSpace = 0x20;
    private const int VkLeft = 0x25;
    private const int VkUp = 0x26;
    private const int VkRight = 0x27;
    private const int VkDown = 0x28;
    private const int VkLShift = 0xA0;
    private const int VkLWin = 0x5B;
    private const int VkRWin = 0x5C;
    private const int VkF2 = 0x71;

    private delegate IntPtr HookProc(int nCode, IntPtr wParam, IntPtr lParam);

    [StructLayout(LayoutKind.Sequential)]
    private struct Point
    {
        public int X;
        public int Y;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct KbdLlHookStruct
    {
        public uint VkCode;
        public uint ScanCode;
        public uint Flags;
        public uint Time;
        public UIntPtr DwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MsLlHookStruct
    {
        public Point Pt;
        public uint MouseData;
        public uint Flags;
        public uint Time;
        public UIntPtr DwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct Msg
    {
        public IntPtr Hwnd;
        public uint Message;
        public UIntPtr WParam;
        public IntPtr LParam;
        public uint Time;
        public Point Pt;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct KeyboardInput
    {
        public ushort WVk;
        public ushort WScan;
        public uint DwFlags;
        public uint Time;
        public UIntPtr DwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MouseInput
    {
        public int Dx;
        public int Dy;
        public uint MouseData;
        public uint DwFlags;
        public uint Time;
        public UIntPtr DwExtraInfo;
    }

    [StructLayout(LayoutKind.Explicit)]
    private struct InputUnion
    {
        [FieldOffset(0)] public MouseInput Mi;
        [FieldOffset(0)] public KeyboardInput Ki;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct Input
    {
        public uint Type;
        public InputUnion U;
    }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SetWindowsHookEx(int idHook, HookProc lpfn, IntPtr hMod, uint threadId);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnhookWindowsHookEx(IntPtr hook);

    [DllImport("user32.dll")]
    private static extern IntPtr CallNextHookEx(IntPtr hook, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);

    [DllImport("user32.dll")]
    private static extern short GetAsyncKeyState(int vk);

    [DllImport("user32.dll")]
    private static extern uint MapVirtualKey(uint code, uint mapType);

    [DllImport("user32.dll")]
    private static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extraInfo);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint SendInput(uint inputCount, Input[] inputs, int inputSize);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr GetModuleHandle(string? moduleName);

    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentThreadId();

    [DllImport("user32.dll")]
    private static extern int GetMessage(out Msg msg, IntPtr hwnd, uint min, uint max);

    [DllImport("user32.dll")]
    private static extern bool TranslateMessage(ref Msg msg);

    [DllImport("user32.dll")]
    private static extern IntPtr DispatchMessage(ref Msg msg);

    [DllImport("user32.dll")]
    private static extern bool PostThreadMessage(uint threadId, uint message, UIntPtr wParam, IntPtr lParam);

    private static readonly object Sync = new();
    private static readonly bool[] PhysicalDown = new bool[256];
    private static readonly int[] TargetForPhysical = new int[256];
    private static readonly int[] VirtualHolds = new int[256];
    private static readonly int[] SelfDownPending = new int[256];
    private static readonly int[] SelfUpPending = new int[256];
    private static readonly int[] MouseTarget = new int[6];
    private static readonly bool[] MouseDown = new bool[6];

    private static HookProc? _keyboardProc;
    private static HookProc? _mouseProc;
    private static IntPtr _keyboardHook;
    private static IntPtr _mouseHook;
    private static string _targetProcess = "0100CF5010FEC000";
    private static uint _cachedForegroundPid;
    private static bool _cachedForegroundIsGame;
    private static bool _runtimeMenuOpen;
    private static bool _trace;
    private static StreamWriter? _log;
    private static DateTime _startedUtc;
    private static DateTime _lastSeenGameUtc;
    private static bool _seenGame;
    private static volatile bool _quitRequested;
    private static uint _mainThreadId;

    [STAThread]
    private static int Main(string[] args)
    {
        using var singleInstance = new Mutex(true, @"Local\ScarletNXInputBridge_v1", out bool first);
        if (!first) return 0;

        _startedUtc = DateTime.UtcNow;
        string? logPath = null;
        for (int i = 0; i < args.Length; i++)
        {
            if (args[i] == "--trace") _trace = true;
            else if (args[i] == "--log" && i + 1 < args.Length) logPath = args[++i];
            else if (args[i] == "--process" && i + 1 < args.Length) _targetProcess = args[++i];
        }

        if (!string.IsNullOrWhiteSpace(logPath))
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(logPath))!);
                _log = new StreamWriter(logPath, append: false, new UTF8Encoding(false)) { AutoFlush = true };
            }
            catch
            {
                _log = null;
            }
        }

        Log($"start pid={Environment.ProcessId} target={_targetProcess} trace={_trace}");

        _keyboardProc = KeyboardHook;
        _mouseProc = MouseHook;
        _mainThreadId = GetCurrentThreadId();
        IntPtr module = GetModuleHandle(null);
        _keyboardHook = SetWindowsHookEx(WhKeyboardLl, _keyboardProc, module, 0);
        _mouseHook = SetWindowsHookEx(WhMouseLl, _mouseProc, module, 0);
        if (_keyboardHook == IntPtr.Zero || _mouseHook == IntPtr.Zero)
        {
            Log($"hook install failed key={Marshal.GetLastWin32Error()} mouse={Marshal.GetLastWin32Error()}");
            return 1;
        }

        using var timer = new Timer(_ => Watchdog(), null, 250, 250);
        while (!_quitRequested && GetMessage(out Msg msg, IntPtr.Zero, 0, 0) > 0)
        {
            TranslateMessage(ref msg);
            DispatchMessage(ref msg);
        }

        ReleaseAll();
        UnhookWindowsHookEx(_keyboardHook);
        UnhookWindowsHookEx(_mouseHook);
        Log("exit");
        _log?.Dispose();
        GC.KeepAlive(timer);
        return 0;
    }

    private static IntPtr KeyboardHook(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode < 0) return CallNextHookEx(_keyboardHook, nCode, wParam, lParam);
        var k = Marshal.PtrToStructure<KbdLlHookStruct>(lParam);
        int msg = unchecked((int)wParam.ToInt64());
        bool down = msg is WmKeyDown or WmSysKeyDown;
        bool up = msg is WmKeyUp or WmSysKeyUp;
        if (!down && !up) return CallNextHookEx(_keyboardHook, nCode, wParam, lParam);

        // Never remap our own injected keys, or synthetic keys would loop forever.
        // Some Windows hook paths do not expose LLKHF_INJECTED/dwExtraInfo for
        // SendInput events as expected, so the exact pending down/up counts are
        // authoritative. Keys injected by another tool are treated as normal
        // user input; this also lets automated tests exercise the same path as
        // a physical keyboard.
        int incomingVk = (int)(k.VkCode & 0xFF);
        if (down && Interlocked.CompareExchange(ref SelfDownPending[incomingVk], 0, 0) > 0)
        {
            Interlocked.Decrement(ref SelfDownPending[incomingVk]);
            return CallNextHookEx(_keyboardHook, nCode, wParam, lParam);
        }
        if (up && Interlocked.CompareExchange(ref SelfUpPending[incomingVk], 0, 0) > 0)
        {
            Interlocked.Decrement(ref SelfUpPending[incomingVk]);
            return CallNextHookEx(_keyboardHook, nCode, wParam, lParam);
        }
        if ((k.Flags & (LlkfInjected | LlkfLowerIlInjected)) != 0 && k.DwExtraInfo == BridgeTag)
            return CallNextHookEx(_keyboardHook, nCode, wParam, lParam);

        if (!GameIsForeground())
        {
            ReleaseAll();
            return CallNextHookEx(_keyboardHook, nCode, wParam, lParam);
        }

        int vk = (int)(k.VkCode & 0xFF);
        lock (Sync)
        {
            // F2 opens/closes ScarletNX's own overlay menu. While it is open,
            // leave keys alone so normal Enter/Esc/arrow navigation still works.
            if (vk == VkF2)
            {
                if (down && !PhysicalDown[vk])
                {
                    PhysicalDown[vk] = true;
                    _runtimeMenuOpen = !_runtimeMenuOpen;
                    Trace($"F2 menu={_runtimeMenuOpen}");
                }
                else if (up)
                {
                    PhysicalDown[vk] = false;
                }
                return CallNextHookEx(_keyboardHook, nCode, wParam, lParam);
            }

            if (_runtimeMenuOpen)
            {
                if (up)
                {
                    if (PhysicalDown[vk]) ReleasePhysical(vk);
                    if (vk == VkEscape) _runtimeMenuOpen = false;
                }
                return CallNextHookEx(_keyboardHook, nCode, wParam, lParam);
            }

            if (HasModifier())
            {
                // Keep Ctrl/Alt/Win combinations for Windows and ScarletNX's
                // runtime hotkeys (for example Alt+Enter and Ctrl+Q).
                if (up && PhysicalDown[vk]) ReleasePhysical(vk);
                return CallNextHookEx(_keyboardHook, nCode, wParam, lParam);
            }

            if (up)
            {
                if (PhysicalDown[vk])
                {
                    ReleasePhysical(vk);
                    return (IntPtr)1;
                }
                return CallNextHookEx(_keyboardHook, nCode, wParam, lParam);
            }

            int target = MapPhysicalKey(vk);
            if (target < 0)
                return CallNextHookEx(_keyboardHook, nCode, wParam, lParam);

            if (PhysicalDown[vk])
                return (IntPtr)1; // swallow OS key-repeat; one hold is enough

            PhysicalDown[vk] = true;
            TargetForPhysical[vk] = target;
            if (target > 0)
            {
                AddTarget(target);
                Trace($"key {VkName(vk)} -> {VkName(target)}");
            }
            else
            {
                Trace($"key {VkName(vk)} consumed (unsupported STICK_L/R)");
            }
            return (IntPtr)1;
        }
    }

    private static IntPtr MouseHook(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode < 0) return CallNextHookEx(_mouseHook, nCode, wParam, lParam);
        int msg = unchecked((int)wParam.ToInt64());
        int button = msg switch
        {
            WmLButtonDown or WmLButtonUp => 1,
            WmRButtonDown or WmRButtonUp => 2,
            WmMButtonDown or WmMButtonUp => 3,
            WmXButtonDown or WmXButtonUp => XButtonNumber(lParam),
            _ => 0
        };
        if (button == 0) return CallNextHookEx(_mouseHook, nCode, wParam, lParam);

        bool down = msg is WmLButtonDown or WmRButtonDown or WmMButtonDown or WmXButtonDown;
        if (!GameIsForeground())
        {
            ReleaseAll();
            return CallNextHookEx(_mouseHook, nCode, wParam, lParam);
        }

        lock (Sync)
        {
            if (_runtimeMenuOpen)
                return CallNextHookEx(_mouseHook, nCode, wParam, lParam);

            if (down)
            {
                if (!MouseDown[button])
                {
                    MouseDown[button] = true;
                    int target = button switch
                    {
                        1 => '3', // Mouse1 -> ZR (attack)
                        2 => 'E', // Mouse2 -> R (elemental skill)
                        3 => 0,   // Mouse3 -> STICK_R: no ScarletNX key equivalent
                        4 => 'C', // Mouse4 -> X
                        5 => 'V', // Mouse5 -> Y
                        _ => 0
                    };
                    MouseTarget[button] = target;
                    if (target > 0)
                    {
                        AddTarget(target);
                        Trace($"mouse{button} down -> {VkName(target)}");
                    }
                    else
                    {
                        Trace($"mouse{button} down consumed (unsupported STICK_R)");
                    }
                }
            }
            else if (MouseDown[button])
            {
                MouseDown[button] = false;
                int target = MouseTarget[button];
                MouseTarget[button] = 0;
                if (target > 0)
                {
                    RemoveTarget(target);
                    Trace($"mouse{button} up -> {VkName(target)}");
                }
            }

            // Block physical mouse buttons from becoming touch input in the game.
            return (IntPtr)1;
        }
    }

    private static int MapPhysicalKey(int vk)
    {
        return vk switch
        {
            'R' => 'C',              // X button
            'F' => 'V',              // Y button
            'V' => 'Z',              // B / cancel
            'U' => 'E',              // R shoulder
            'E' or VkLShift => '1',  // ZL
            'O' => '3',              // ZR
            VkReturn => VkSpace,     // A / confirm
            VkBack => 'Z',           // B / cancel
            VkTab => VkBack,         // Minus
            VkEscape => VkReturn,    // Plus / pause
            '1' => VkLeft,           // D-pad left
            '2' => VkUp,             // D-pad up
            '3' => VkRight,          // D-pad right
            '4' => VkDown,           // D-pad down
            'C' => 0,                // Storybook L3: not expressible through native key map
            _ => -1                  // native ScarletNX mapping is already correct
        };
    }

    private static int XButtonNumber(IntPtr lParam)
    {
        var m = Marshal.PtrToStructure<MsLlHookStruct>(lParam);
        return ((m.MouseData >> 16) & 0xFFFF) == 2 ? 5 : 4;
    }

    private static bool HasModifier()
    {
        return (GetAsyncKeyState(VkControl) & 0x8000) != 0 ||
               (GetAsyncKeyState(VkMenu) & 0x8000) != 0 ||
               (GetAsyncKeyState(VkLWin) & 0x8000) != 0 ||
               (GetAsyncKeyState(VkRWin) & 0x8000) != 0;
    }

    private static bool GameIsForeground()
    {
        IntPtr fg = GetForegroundWindow();
        if (fg == IntPtr.Zero) return false;
        GetWindowThreadProcessId(fg, out uint pid);
        if (pid == 0) return false;
        if (pid == _cachedForegroundPid) return _cachedForegroundIsGame;

        bool isGame = false;
        try
        {
            using var p = Process.GetProcessById((int)pid);
            isGame = string.Equals(p.ProcessName, _targetProcess, StringComparison.OrdinalIgnoreCase);
        }
        catch
        {
            isGame = false;
        }

        if (_cachedForegroundIsGame && !isGame && _runtimeMenuOpen)
            _runtimeMenuOpen = false;
        _cachedForegroundPid = pid;
        _cachedForegroundIsGame = isGame;
        if (isGame)
        {
            _seenGame = true;
            _lastSeenGameUtc = DateTime.UtcNow;
        }
        return isGame;
    }

    private static void ReleasePhysical(int vk)
    {
        int target = TargetForPhysical[vk];
        PhysicalDown[vk] = false;
        TargetForPhysical[vk] = 0;
        if (target > 0)
        {
            RemoveTarget(target);
            Trace($"key {VkName(vk)} up");
        }
    }

    private static void ReleaseAll()
    {
        lock (Sync)
        {
            for (int vk = 0; vk < 256; vk++)
            {
                if (!PhysicalDown[vk] && TargetForPhysical[vk] == 0) continue;
                PhysicalDown[vk] = false;
                TargetForPhysical[vk] = 0;
            }
            for (int b = 1; b <= 5; b++)
            {
                MouseDown[b] = false;
                MouseTarget[b] = 0;
            }
            for (int vk = 0; vk < 256; vk++)
            {
                if (VirtualHolds[vk] <= 0) continue;
                VirtualHolds[vk] = 0;
                Inject(vk, up: true);
            }
        }
    }

    private static void AddTarget(int vk)
    {
        if (VirtualHolds[vk]++ == 0) Inject(vk, up: false);
    }

    private static void RemoveTarget(int vk)
    {
        if (VirtualHolds[vk] <= 0) return;
        if (--VirtualHolds[vk] == 0) Inject(vk, up: true);
    }

    private static void Inject(int vk, bool up)
    {
        byte scan = (byte)MapVirtualKey((uint)vk, 0);
        uint flags = up ? KeyEventKeyUp : 0u;
        if (vk is VkLeft or VkUp or VkRight or VkDown) flags |= KeyEventExtended;
        if (up) Interlocked.Increment(ref SelfUpPending[vk]);
        else Interlocked.Increment(ref SelfDownPending[vk]);
        Input input = new()
        {
            Type = 1, // INPUT_KEYBOARD
            U = new InputUnion
            {
                Ki = new KeyboardInput
                {
                    WVk = (ushort)vk,
                    WScan = scan,
                    DwFlags = flags,
                    Time = 0,
                    DwExtraInfo = BridgeTag
                }
            }
        };
        uint sent = SendInput(1, [input], Marshal.SizeOf<Input>());
        if (sent != 1)
        {
            if (up) Interlocked.Decrement(ref SelfUpPending[vk]);
            else Interlocked.Decrement(ref SelfDownPending[vk]);
            Log($"SendInput({VkName(vk)}, up={up}) failed win32={Marshal.GetLastWin32Error()}");
        }
    }

    private static void Watchdog()
    {
        if (_quitRequested) return;
        if (!GameIsForeground()) ReleaseAll();

        bool running = false;
        try
        {
            var ps = Process.GetProcessesByName(_targetProcess);
            running = ps.Length > 0;
            foreach (var p in ps) p.Dispose();
        }
        catch
        {
            // Transient process-list failures are ignored.
        }

        DateTime now = DateTime.UtcNow;
        if (running)
        {
            _seenGame = true;
            _lastSeenGameUtc = now;
            return;
        }
        if ((_seenGame && (now - _lastSeenGameUtc).TotalSeconds > 2.0) ||
            (!_seenGame && (now - _startedUtc).TotalSeconds > 30.0))
        {
            _quitRequested = true;
            Log("game process ended");
            // PostQuitMessage posts WM_QUIT to the calling thread only. This runs
            // on a timer thread, so send WM_QUIT to the hook/message-loop thread.
            PostThreadMessage(_mainThreadId, 0x0012, UIntPtr.Zero, IntPtr.Zero);
        }
    }

    private static string VkName(int vk)
    {
        if (vk >= '0' && vk <= '9') return ((char)vk).ToString();
        if (vk >= 'A' && vk <= 'Z') return ((char)vk).ToString();
        return vk switch
        {
            VkReturn => "Enter",
            VkSpace => "Space",
            VkBack => "Backspace",
            VkTab => "Tab",
            VkEscape => "Esc",
            VkLeft => "Left",
            VkUp => "Up",
            VkRight => "Right",
            VkDown => "Down",
            VkLShift => "LShift",
            _ => $"0x{vk:X2}"
        };
    }

    private static void Log(string line)
    {
        try
        {
            _log?.WriteLine($"{DateTime.Now:yyyy-MM-dd HH:mm:ss.fff} {line}");
        }
        catch
        {
            // Logging is diagnostic only and must never interfere with input.
        }
    }

    private static void Trace(string line)
    {
        if (_trace) Log(line);
    }
}
