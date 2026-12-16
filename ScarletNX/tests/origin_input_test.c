/* SPDX-License-Identifier: GPL-3.0-or-later
   Copyright 2026 the ScarletNX contributors */
/* Standalone tests for the Storybook-derived Origins custom input profile. */
#include "nx/runtime/platform/origin_input.h"
#include <SDL3/SDL_scancode.h>
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static void release_all(void) {
    for (int key = 0; key < SDL_SCANCODE_COUNT; ++key) origin_input_key(key, 0);
    for (int button = 1; button <= 5; ++button) origin_input_mouse_button(button, 0);
}

int main(void) {
    char path[512];
    snprintf(path, sizeof path, "%s\\scarlet-origins-input-test.ini", getenv("TEMP") ? getenv("TEMP") : ".");
    FILE *f = fopen(path, "wb");
    assert(f);
    fputs("[keyboard]\n"
          "A=Space,Enter\n"
          "B=Backspace,KeyV\n"
          "X=KeyR,Mouse4\n"
          "Y=KeyF,Mouse5\n"
          "STICK_L=KeyC\n"
          "STICK_R=Mouse3,KeyH\n"
          "L=KeyQ\n"
          "R=Mouse2,KeyU\n"
          "ZL=ShiftLeft,KeyE\n"
          "ZR=Mouse1,KeyO\n"
          "PLUS=Escape\n"
          "MINUS=Tab\n"
          "LEFT=ArrowLeft,Digit1\n"
          "UP=ArrowUp,Digit2\n"
          "RIGHT=ArrowRight,Digit3\n"
          "DOWN=ArrowDown,Digit4\n"
          "LSTICK_LEFT=KeyA\n"
          "LSTICK_UP=KeyW\n"
          "LSTICK_RIGHT=KeyD\n"
          "LSTICK_DOWN=KeyS\n"
          "RSTICK_LEFT=KeyJ\n"
          "RSTICK_UP=KeyI\n"
          "RSTICK_RIGHT=KeyL\n"
          "RSTICK_DOWN=KeyK\n"
          "WALK=ControlLeft\n"
          "\n[controller]\n"
          "A=east\nB=south\nX=north\nY=west\n"
          "STICK_L=ls\nSTICK_R=rs\nL=lb\nR=rb\n"
          "ZL=lt\nZR=rt\nPLUS=start\nMINUS=back\n"
          "LEFT=left\nUP=up\nRIGHT=right\nDOWN=down\n",
          f);
    fclose(f);

    _putenv_s("SCARLET_ORIGINS_INPUT", "");
    assert(!origin_input_enabled());
    assert(origin_input_load_file(path) == 0);
    origin_input_reset();

    origin_input_key(SDL_SCANCODE_W, 1);
    assert(origin_input_buttons() == (1ull << 41));
    origin_input_key(SDL_SCANCODE_A, 1);
    assert(origin_input_buttons() == ((1ull << 41) | (1ull << 40)));
    origin_input_key(SDL_SCANCODE_LCTRL, 1);
    assert(origin_input_walk());
    release_all();
    assert(!origin_input_buttons() && !origin_input_walk());

    origin_input_key(SDL_SCANCODE_SPACE, 1);
    assert(origin_input_buttons() == (1ull << 0));
    origin_input_key(SDL_SCANCODE_RETURN, 1);
    assert(origin_input_buttons() == (1ull << 0));
    release_all();
    origin_input_key(SDL_SCANCODE_BACKSPACE, 1);
    assert(origin_input_buttons() == (1ull << 1));
    release_all();

    origin_input_key(SDL_SCANCODE_C, 1);
    assert(origin_input_buttons() == (1ull << 4));
    release_all();
    origin_input_mouse_sdl(2, 1); /* SDL middle is Storybook MOUSE3 */
    assert(origin_input_buttons() == (1ull << 5));
    origin_input_mouse_sdl(2, 0);
    origin_input_key(SDL_SCANCODE_H, 1);
    assert(origin_input_buttons() == (1ull << 5));
    release_all();
    origin_input_mouse_sdl(1, 1); /* LMB -> ZR */
    assert(origin_input_buttons() == (1ull << 9));
    origin_input_mouse_sdl(1, 0);
    origin_input_mouse_sdl(3, 1); /* RMB -> R */
    assert(origin_input_buttons() == (1ull << 7));
    release_all();
    origin_input_mouse_sdl(4, 1);
    assert(origin_input_buttons() == (1ull << 2)); /* X */
    release_all();
    origin_input_mouse_sdl(5, 1);
    assert(origin_input_buttons() == (1ull << 3)); /* Y */
    release_all();

    assert(origin_input_pad_remap(1u << 1) == (1ull << 0)); /* east -> A */
    assert(origin_input_pad_remap(1u << 0) == (1ull << 1)); /* south -> B */
    assert(origin_input_pad_remap(1u << 3) == (1ull << 2)); /* north -> X */
    assert(origin_input_pad_remap(1u << 6) == (1ull << 8)); /* LT -> ZL */
    assert(origin_input_pad_remap(1u << 9) == (1ull << 5)); /* RS -> R3 */

    /* Custom rebinding, conflict-free table and an explicit unbind. */
    f = fopen(path, "wb");
    assert(f);
    fputs("[keyboard]\n"
          "A=KeyP\n"
          "X=KeyR\n"
          "L=KeyZ,Mouse4\n"
          "ZL=\n"
          "WALK=KeyG\n"
          "UP=Digit2\n"
          "LSTICK_UP=ArrowUp\n"
          "[controller]\n"
          "A=east\nB=south\nX=west\nY=rs\n"
          "STICK_L=ls\nSTICK_R=none\n"
          "L=north\n"
          "R=rb\nZL=lt\nZR=rt\nPLUS=start\nMINUS=back\n"
          "LEFT=left\nUP=up\nRIGHT=right\nDOWN=down\n",
          f);
    fclose(f);
    assert(origin_input_load_file(path) == 0);
    origin_input_reset();
    origin_input_key(SDL_SCANCODE_SPACE, 1);
    assert(!origin_input_buttons()); /* the default A was replaced */
    release_all();
    origin_input_key(SDL_SCANCODE_P, 1);
    assert(origin_input_buttons() == (1ull << 0));
    release_all();
    origin_input_key(SDL_SCANCODE_Z, 1);
    assert(origin_input_buttons() == (1ull << 6));
    release_all();
    origin_input_mouse_sdl(4, 1);
    assert(origin_input_buttons() == (1ull << 6));
    release_all();
    origin_input_key(SDL_SCANCODE_LSHIFT, 1);
    assert(!origin_input_buttons()); /* ZL was explicitly unbound */
    release_all();
    origin_input_key(SDL_SCANCODE_UP, 1);
    assert(origin_input_buttons() == (1ull << 41));
    release_all();
    origin_input_key(SDL_SCANCODE_G, 1);
    assert(origin_input_walk());
    release_all();
    assert(origin_input_pad_remap(1u << 4) == 0); /* LB no longer L */
    assert(origin_input_pad_remap(1u << 3) == (1ull << 6)); /* north now L */
    assert(origin_input_pad_remap(1u << 9) == (1ull << 3)); /* RS is Y; R3 is unbound */

    remove(path);
    puts("origin_input_test: all checks passed");
    return 0;
}
