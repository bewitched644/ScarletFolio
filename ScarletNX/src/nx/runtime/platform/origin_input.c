/* SPDX-License-Identifier: GPL-3.0-or-later
   Copyright 2026 the ScarletNX contributors */
#include "origin_input.h"
#include <SDL3/SDL_scancode.h>
#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define ORIGIN_KEY_ACTIONS 25
#define ORIGIN_PAD_ACTIONS 16
#define ORIGIN_PAD_CONTROLS 16
#define TOKEN_MOUSE_BASE 0x4000
#define TOKEN_NONE 0

/* The action order is Storybook's KB_N order: Pro buttons A..Down, the eight
   stick directions (left, up, right, down for each stick), then WALK. */
static const char *const K_ACTIONS[ORIGIN_KEY_ACTIONS] = {
    "A", "B", "X", "Y", "STICK_L", "STICK_R", "L", "R", "ZL", "ZR", "PLUS", "MINUS", "LEFT", "UP", "RIGHT", "DOWN",
    "LSTICK_LEFT", "LSTICK_UP", "LSTICK_RIGHT", "LSTICK_DOWN",
    "RSTICK_LEFT", "RSTICK_UP", "RSTICK_RIGHT", "RSTICK_DOWN", "WALK"};
static const char *const PAD_ACTIONS[ORIGIN_PAD_ACTIONS] = {
    "A", "B", "X", "Y", "STICK_L", "STICK_R", "L", "R", "ZL", "ZR", "PLUS", "MINUS", "LEFT", "UP", "RIGHT", "DOWN"};
/* SDL's standard gamepad controls, in ScarletNX's SNX_PAD_CONTROLS order. */
static const char *const PAD_CONTROLS[ORIGIN_PAD_CONTROLS] = {
    "south", "east", "west", "north", "lb", "rb", "lt", "rt",
    "ls", "rs", "back", "start", "up", "down", "left", "right"};
/* The console's positional layout, from a raw SDL control to a Pro button:
   right is A, bottom B, top X, left Y; shoulders, triggers and system buttons
   keep their places. */
static const int DEFAULT_PAD_CONTROL[ORIGIN_PAD_ACTIONS] = {1, 0, 3, 2, 8, 9, 4, 5, 6, 7, 11, 10, 14, 12, 15, 13};

/* Tokens are DOM KeyboardEvent.code names, so the launcher can save a captured
   physical key without translating layouts. SDL scancodes are physical too. */
typedef struct {
    const char *name;
    int scancode;
} KeyToken;
static const KeyToken KEY_TOKENS[] = {
    {"KeyA", SDL_SCANCODE_A},         {"KeyB", SDL_SCANCODE_B},         {"KeyC", SDL_SCANCODE_C},
    {"KeyD", SDL_SCANCODE_D},         {"KeyE", SDL_SCANCODE_E},         {"KeyF", SDL_SCANCODE_F},
    {"KeyG", SDL_SCANCODE_G},         {"KeyH", SDL_SCANCODE_H},         {"KeyI", SDL_SCANCODE_I},
    {"KeyJ", SDL_SCANCODE_J},         {"KeyK", SDL_SCANCODE_K},         {"KeyL", SDL_SCANCODE_L},
    {"KeyM", SDL_SCANCODE_M},         {"KeyN", SDL_SCANCODE_N},         {"KeyO", SDL_SCANCODE_O},
    {"KeyP", SDL_SCANCODE_P},         {"KeyQ", SDL_SCANCODE_Q},         {"KeyR", SDL_SCANCODE_R},
    {"KeyS", SDL_SCANCODE_S},         {"KeyT", SDL_SCANCODE_T},         {"KeyU", SDL_SCANCODE_U},
    {"KeyV", SDL_SCANCODE_V},         {"KeyW", SDL_SCANCODE_W},         {"KeyX", SDL_SCANCODE_X},
    {"KeyY", SDL_SCANCODE_Y},         {"KeyZ", SDL_SCANCODE_Z},
    {"Digit0", SDL_SCANCODE_0},       {"Digit1", SDL_SCANCODE_1},       {"Digit2", SDL_SCANCODE_2},
    {"Digit3", SDL_SCANCODE_3},       {"Digit4", SDL_SCANCODE_4},       {"Digit5", SDL_SCANCODE_5},
    {"Digit6", SDL_SCANCODE_6},       {"Digit7", SDL_SCANCODE_7},       {"Digit8", SDL_SCANCODE_8},
    {"Digit9", SDL_SCANCODE_9},
    {"F1", SDL_SCANCODE_F1},          {"F2", SDL_SCANCODE_F2},          {"F3", SDL_SCANCODE_F3},
    {"F4", SDL_SCANCODE_F4},          {"F5", SDL_SCANCODE_F5},          {"F6", SDL_SCANCODE_F6},
    {"F7", SDL_SCANCODE_F7},          {"F8", SDL_SCANCODE_F8},          {"F9", SDL_SCANCODE_F9},
    {"F10", SDL_SCANCODE_F10},        {"F11", SDL_SCANCODE_F11},        {"F12", SDL_SCANCODE_F12},
    {"ArrowLeft", SDL_SCANCODE_LEFT}, {"ArrowUp", SDL_SCANCODE_UP},     {"ArrowRight", SDL_SCANCODE_RIGHT},
    {"ArrowDown", SDL_SCANCODE_DOWN}, {"Enter", SDL_SCANCODE_RETURN},   {"Escape", SDL_SCANCODE_ESCAPE},
    {"Backspace", SDL_SCANCODE_BACKSPACE}, {"Tab", SDL_SCANCODE_TAB},   {"Space", SDL_SCANCODE_SPACE},
    {"CapsLock", SDL_SCANCODE_CAPSLOCK}, {"Insert", SDL_SCANCODE_INSERT}, {"Delete", SDL_SCANCODE_DELETE},
    {"Home", SDL_SCANCODE_HOME},      {"End", SDL_SCANCODE_END},        {"PageUp", SDL_SCANCODE_PAGEUP},
    {"PageDown", SDL_SCANCODE_PAGEDOWN},
    {"ShiftLeft", SDL_SCANCODE_LSHIFT}, {"ShiftRight", SDL_SCANCODE_RSHIFT},
    {"ControlLeft", SDL_SCANCODE_LCTRL}, {"ControlRight", SDL_SCANCODE_RCTRL},
    {"AltLeft", SDL_SCANCODE_LALT},   {"AltRight", SDL_SCANCODE_RALT},
    {"Backquote", SDL_SCANCODE_GRAVE}, {"Minus", SDL_SCANCODE_MINUS},  {"Equal", SDL_SCANCODE_EQUALS},
    {"BracketLeft", SDL_SCANCODE_LEFTBRACKET}, {"BracketRight", SDL_SCANCODE_RIGHTBRACKET},
    {"Backslash", SDL_SCANCODE_BACKSLASH}, {"Semicolon", SDL_SCANCODE_SEMICOLON},
    {"Quote", SDL_SCANCODE_APOSTROPHE}, {"Comma", SDL_SCANCODE_COMMA}, {"Period", SDL_SCANCODE_PERIOD},
    {"Slash", SDL_SCANCODE_SLASH},
    {"Numpad0", SDL_SCANCODE_KP_0},   {"Numpad1", SDL_SCANCODE_KP_1},   {"Numpad2", SDL_SCANCODE_KP_2},
    {"Numpad3", SDL_SCANCODE_KP_3},   {"Numpad4", SDL_SCANCODE_KP_4},   {"Numpad5", SDL_SCANCODE_KP_5},
    {"Numpad6", SDL_SCANCODE_KP_6},   {"Numpad7", SDL_SCANCODE_KP_7},   {"Numpad8", SDL_SCANCODE_KP_8},
    {"Numpad9", SDL_SCANCODE_KP_9},   {"NumpadAdd", SDL_SCANCODE_KP_PLUS},
    {"NumpadSubtract", SDL_SCANCODE_KP_MINUS}, {"NumpadMultiply", SDL_SCANCODE_KP_MULTIPLY},
    {"NumpadDivide", SDL_SCANCODE_KP_DIVIDE}, {"NumpadDecimal", SDL_SCANCODE_KP_PERIOD},
    {"NumpadEnter", SDL_SCANCODE_KP_ENTER}};

typedef struct {
    int active;
    int loaded;
    int bindings[ORIGIN_KEY_ACTIONS][2];
    int pad_control[ORIGIN_PAD_ACTIONS];
    unsigned char key_down[SDL_SCANCODE_COUNT];
    unsigned char mouse_down[6];
    uint64_t buttons;
    int walk;
    unsigned rumble_percent;
} OriginInput;
static OriginInput g_origin_input;

static int ascii_case_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (tolower((unsigned char)*a) != tolower((unsigned char)*b)) return 0;
        ++a;
        ++b;
    }
    return *a == *b;
}
static char *trim(char *s) {
    while (isspace((unsigned char)*s)) ++s;
    char *end = s + strlen(s);
    while (end > s && isspace((unsigned char)end[-1])) --end;
    *end = 0;
    return s;
}
static int token_of(const char *name) {
    if (!name || !name[0] || ascii_case_eq(name, "none")) return TOKEN_NONE;
    for (size_t i = 0; i < sizeof KEY_TOKENS / sizeof KEY_TOKENS[0]; ++i)
        if (ascii_case_eq(name, KEY_TOKENS[i].name)) return KEY_TOKENS[i].scancode + 1;
    for (int button = 1; button <= 5; ++button) {
        char mouse[8];
        snprintf(mouse, sizeof mouse, "Mouse%d", button);
        if (ascii_case_eq(name, mouse)) return TOKEN_MOUSE_BASE + button;
    }
    return -1;
}
static int pad_control_of(const char *name) {
    if (!name[0] || ascii_case_eq(name, "none")) return -1;
    for (int i = 0; i < ORIGIN_PAD_CONTROLS; ++i)
        if (ascii_case_eq(name, PAD_CONTROLS[i])) return i;
    return -2;
}
static int action_of(const char *const *names, int count, const char *key) {
    for (int i = 0; i < count; ++i)
        if (ascii_case_eq(key, names[i])) return i;
    return -1;
}
static void load_defaults(void) {
    static const int defaults[ORIGIN_KEY_ACTIONS][2] = {
        {SDL_SCANCODE_SPACE + 1, SDL_SCANCODE_RETURN + 1},
        {SDL_SCANCODE_BACKSPACE + 1, SDL_SCANCODE_V + 1},
        {SDL_SCANCODE_R + 1, TOKEN_MOUSE_BASE + 4},
        {SDL_SCANCODE_F + 1, TOKEN_MOUSE_BASE + 5},
        {SDL_SCANCODE_C + 1, 0},
        {TOKEN_MOUSE_BASE + 3, SDL_SCANCODE_H + 1},
        {SDL_SCANCODE_Q + 1, 0},
        {TOKEN_MOUSE_BASE + 2, SDL_SCANCODE_U + 1},
        {SDL_SCANCODE_LSHIFT + 1, SDL_SCANCODE_E + 1},
        {TOKEN_MOUSE_BASE + 1, SDL_SCANCODE_O + 1},
        {SDL_SCANCODE_ESCAPE + 1, 0},
        {SDL_SCANCODE_TAB + 1, 0},
        {SDL_SCANCODE_LEFT + 1, SDL_SCANCODE_1 + 1},
        {SDL_SCANCODE_UP + 1, SDL_SCANCODE_2 + 1},
        {SDL_SCANCODE_RIGHT + 1, SDL_SCANCODE_3 + 1},
        {SDL_SCANCODE_DOWN + 1, SDL_SCANCODE_4 + 1},
        {SDL_SCANCODE_A + 1, 0},
        {SDL_SCANCODE_W + 1, 0},
        {SDL_SCANCODE_D + 1, 0},
        {SDL_SCANCODE_S + 1, 0},
        {SDL_SCANCODE_J + 1, 0},
        {SDL_SCANCODE_I + 1, 0},
        {SDL_SCANCODE_L + 1, 0},
        {SDL_SCANCODE_K + 1, 0},
        {SDL_SCANCODE_LCTRL + 1, 0}};
    memcpy(g_origin_input.bindings, defaults, sizeof defaults);
    memcpy(g_origin_input.pad_control, DEFAULT_PAD_CONTROL, sizeof DEFAULT_PAD_CONTROL);
    g_origin_input.rumble_percent = 200;
}
static void recompute(void) {
    uint64_t buttons = 0;
    int walk = 0;
    for (int action = 0; action < ORIGIN_KEY_ACTIONS; ++action) {
        int held = 0;
        for (int slot = 0; slot < 2 && !held; ++slot) {
            int token = g_origin_input.bindings[action][slot];
            if (token > 0 && token <= SDL_SCANCODE_COUNT)
                held = g_origin_input.key_down[token - 1];
            else if (token > TOKEN_MOUSE_BASE && token <= TOKEN_MOUSE_BASE + 5)
                held = g_origin_input.mouse_down[token - TOKEN_MOUSE_BASE];
        }
        if (!held) continue;
        if (action < 16) buttons |= 1ull << action;
        else if (action < 24) buttons |= 1ull << (40 + action - 16);
        else walk = 1;
    }
    g_origin_input.buttons = buttons;
    g_origin_input.walk = walk;
}
int origin_input_load_file(const char *path) {
    load_defaults();
    memset(g_origin_input.key_down, 0, sizeof g_origin_input.key_down);
    memset(g_origin_input.mouse_down, 0, sizeof g_origin_input.mouse_down);
    recompute();
    int section = 0, keyboard_count = 0, controller_count = 0;
    FILE *f = path && path[0] ? fopen(path, "rb") : NULL;
    if (f) {
        char line[512];
        int first = 1;
        while (fgets(line, sizeof line, f)) {
            char *s = line;
            if (first && (unsigned char)s[0] == 0xEF && (unsigned char)s[1] == 0xBB && (unsigned char)s[2] == 0xBF) s += 3;
            first = 0;
            s = trim(s);
            if (!s[0] || s[0] == '#' || s[0] == ';') continue;
            if (s[0] == '[') {
                char *end = strchr(s, ']');
                if (end) *end = 0;
                section = ascii_case_eq(s + 1, "keyboard")       ? 1
                          : ascii_case_eq(s + 1, "controller") ? 2
                          : ascii_case_eq(s + 1, "rumble")     ? 3
                                                               : 0;
                continue;
            }
            char *eq = strchr(s, '=');
            if (!eq) continue;
            *eq = 0;
            char *key = trim(s), *value = trim(eq + 1);
            if (section == 1) {
                int action = action_of(K_ACTIONS, ORIGIN_KEY_ACTIONS, key);
                if (action < 0) continue;
                char *comma = strchr(value, ',');
                if (comma) *comma = 0;
                int a = token_of(trim(value));
                int b = comma ? token_of(trim(comma + 1)) : TOKEN_NONE;
                if (a < 0 || b < 0) {
                    fprintf(stderr, "origins input: %s: ignoring unknown key binding for %s\n", path, K_ACTIONS[action]);
                    continue;
                }
                g_origin_input.bindings[action][0] = a;
                g_origin_input.bindings[action][1] = b;
                ++keyboard_count;
            } else if (section == 2) {
                int action = action_of(PAD_ACTIONS, ORIGIN_PAD_ACTIONS, key);
                if (action < 0) continue;
                int control = pad_control_of(value);
                if (control < -1) {
                    fprintf(stderr, "origins input: %s: ignoring unknown controller control for %s\n", path, key);
                    continue;
                }
                g_origin_input.pad_control[action] = control;
                ++controller_count;
            } else if (section == 3 && ascii_case_eq(key, "strength")) {
                char *end = NULL;
                long percent = strtol(value, &end, 10);
                if (end != value && !*end && percent >= 0 && percent <= 200)
                    g_origin_input.rumble_percent = (unsigned)percent;
            }
        }
        fclose(f);
        fprintf(stderr, "origins input: loaded %s (keyboard=%d controller=%d rumble=%u%%)\n", path, keyboard_count,
                controller_count, g_origin_input.rumble_percent);
    } else {
        fprintf(stderr, "origins input: cannot read %s; using Storybook defaults\n", path && path[0] ? path : "(no path)");
    }
    g_origin_input.loaded = 1;
    recompute();
    return f ? 0 : -1;
}
int origin_input_enabled(void) {
    if (g_origin_input.loaded) return g_origin_input.active;
    const char *path = getenv("SCARLET_ORIGINS_INPUT");
    g_origin_input.active = path && path[0];
    if (g_origin_input.active) origin_input_load_file(path);
    else g_origin_input.loaded = 1;
    return g_origin_input.active;
}
void origin_input_reset(void) {
    memset(g_origin_input.key_down, 0, sizeof g_origin_input.key_down);
    memset(g_origin_input.mouse_down, 0, sizeof g_origin_input.mouse_down);
    recompute();
}
void origin_input_key(int sdl_scancode, int down) {
    if (sdl_scancode < 0 || sdl_scancode >= SDL_SCANCODE_COUNT) return;
    g_origin_input.key_down[sdl_scancode] = down != 0;
    recompute();
}
void origin_input_mouse_button(int storybook_button, int down) {
    if (storybook_button < 1 || storybook_button > 5) return;
    g_origin_input.mouse_down[storybook_button] = down != 0;
    recompute();
}
void origin_input_mouse_sdl(int sdl_button, int down) {
    static const int storybook[6] = {0, 1, 3, 2, 4, 5};
    if (sdl_button > 0 && sdl_button < 6) origin_input_mouse_button(storybook[sdl_button], down);
}
uint64_t origin_input_buttons(void) { return g_origin_input.buttons; }
int origin_input_walk(void) { return g_origin_input.walk; }
unsigned origin_input_rumble_percent(void) { return origin_input_enabled() ? g_origin_input.rumble_percent : 100; }
uint64_t origin_input_pad_remap(unsigned physical_controls) {
    uint64_t buttons = 0;
    for (int action = 0; action < ORIGIN_PAD_ACTIONS; ++action) {
        int control = g_origin_input.pad_control[action];
        if (control >= 0 && control < ORIGIN_PAD_CONTROLS && (physical_controls & (1u << control)))
            buttons |= 1ull << action;
    }
    return buttons;
}
