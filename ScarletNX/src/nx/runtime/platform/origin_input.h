/* SPDX-License-Identifier: GPL-3.0-or-later
   Copyright 2026 the ScarletNX contributors */
/* Scarlet Origins custom input profile.

   This is an original implementation of the binding model used by the
   project's Storybook reference: 25 keyboard/mouse actions with two physical
   inputs each, and 16 logical controller buttons mapped from physical gamepad
   controls. The profile is enabled only when SCARLET_ORIGINS_INPUT names its
   file, so ordinary ScarletNX runs keep the upstream keyboard and gamepad
   mappings. */
#ifndef SNX_ORIGIN_INPUT_H
#define SNX_ORIGIN_INPUT_H
#include <stdint.h>

/* Lazy-loads the profile named by SCARLET_ORIGINS_INPUT. 1 when active. */
int origin_input_enabled(void);
/* Forgets every physical input currently held; the profile stays loaded. */
void origin_input_reset(void);
/* SDL scancode and release/press for the keyboard hook. */
void origin_input_key(int sdl_scancode, int down);
/* SDL mouse button number (1 left, 2 middle, 3 right, 4/5 side) and state. */
void origin_input_mouse_sdl(int sdl_button, int down);
/* The Storybook button order: 1..5 are left, right, middle, back, forward. */
void origin_input_mouse_button(int storybook_button, int down);
/* HidNpadButton bits 0..15, plus ScarletNX's stick-direction bits 40..47. */
uint64_t origin_input_buttons(void);
/* Whether the slow-walk action is held. */
int origin_input_walk(void);
/* Raw SDL standard gamepad controls -> remapped Pro Controller button bits.
   Physical controls use ScarletNX's SNX_PAD_CONTROLS order. */
uint64_t origin_input_pad_remap(unsigned physical_controls);
/* Direct profile load for tests and diagnostics. 0 on success. */
int origin_input_load_file(const char *path);
/* Storybook-style vibration multiplier: 0..200, 100 when no profile is active. */
unsigned origin_input_rumble_percent(void);

#endif
